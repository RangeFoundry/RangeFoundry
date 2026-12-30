/** The state of one photo: open it, search it, correct its marks and its scale. Nothing here touches the saved file. */

import {
  foundNothing,
  isCorrected,
  isGuess,
  type MarkEdit,
  type Marking,
  markReducer,
  noMarks,
  onGroup,
  type PhotoScale,
  type StraightPicture,
} from '@rangefoundry/photo-marks'
import { type Cartridge, findById, loadCartridges, type TargetFace } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import type { Group } from '@rangefoundry/session-model'
import type { Point } from '@rangefoundry/shot-groups'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { fallbackHole, isAnother, isNear, type ReferenceCartridge } from '@rangefoundry/target-recognition'
import { type Dispatch, useEffect, useReducer, useRef, useState } from 'react'
import { type Detector, startDetector } from './detector.ts'
import { faceByBullet } from './face-doubt.ts'
import {
  type Detection,
  type DetectRequest,
  type ModelState,
  type OpenedPhoto,
  PhotoError,
  type RoundPatch,
  type ScaleChoice,
} from './protocol.ts'
import { beginSearch, endSearches, keepSearch, searchedBefore } from './searched.ts'
import type { Said } from './stated.ts'
import type { Cut } from './use-sheet.ts'

export type ShotsOn = (photo: OpenedPhoto) => Extract<MarkEdit, { do: 'reset' }>['shots']

export interface PhotoState {
  photo: (OpenedPhoto & { src: string }) | undefined
  /** `scaling` is a search with a scale set by hand. */
  busy: 'opening' | 'searching' | 'scaling' | undefined
  model: ModelState
  error: string | undefined
  /** The last search ran without the bullet diameter, because the cartridge list did not load. */
  noCartridges: boolean
  found: Detection | undefined
  scale: PhotoScale | undefined
  marking: Marking
  edit: Dispatch<MarkEdit>
  /** The user corrected the marks or set the scale, which leaving the photo loses. */
  corrected: boolean
  /** The scale is being set by hand. */
  byHand: boolean
  setByHand: (on: boolean) => void
  /** The scale is a guess the user has not accepted. */
  isGuess: boolean
  acceptScale: () => void
  hole: number | undefined
  /** Types a size for the group's cartridge, or takes that for `cartridgeId` back; without one its bullet counts. */
  setHole: (m: number | undefined, cartridgeId?: string) => void
  /** The shots on the target, once the user gave their number. */
  shots: number | undefined
  /** What the sessions say of that number. */
  suggestedShots: number | undefined
  /** Fills the marks of the search up at once. */
  setShots: (n: number | undefined) => void
  /** Opens a photo in place of the one before, with nothing of its marks and scale; one that does not open leaves that one. `shotsOn`: the group's shots as they lie on it, to be measured again. */
  open: (file: File, shotsOn?: ShotsOn) => Promise<void>
  /** Searches the photo again, with another scale when given; `aim` (px) is the point of aim set with it, and with `stay` no mark is lost that the new scale does not find. */
  search: (scale?: ScaleChoice, aim?: Point, stay?: boolean) => Promise<void>
  /** Searches a photo that is not open, for `group`, and keeps what that gives for when it opens. */
  searchAhead: (file: File, load: () => Promise<Said>, group: Group) => Promise<void>
  /** Searches again after the group's face changed: a face picked for the scale before no longer counts. */
  searchAnew: () => Promise<void>
  /** The round patches on the open photo, once it is searched. */
  patches: () => Promise<readonly RoundPatch[]>
  /** The photo to keep with `group`, straightened by the scale its shots are placed with, or of a sheet with several the part around its point; undefined when that fails. */
  straighten: (group: Group, cut?: Cut) => Promise<StraightPicture | undefined>
}

/** The group's cartridge as an object that may lie on the photo; its case length has to be known. */
const referenceOf = (c: Cartridge | undefined): ReferenceCartridge[] =>
  c?.caseLength
    ? [
        {
          id: c.id,
          name: c.name,
          caseLengthMm: c.caseLength.value,
          cartridgeLengthMm: c.overallLength?.value,
          bulletDiameterMm: c.bulletDiameter?.value,
        },
      ]
    : []

/** The group's cartridge; `failed` when it has one but the list did not load. */
async function cartridgeOf({ cartridgeId }: Group): Promise<{ cartridge?: Cartridge | undefined; failed: boolean }> {
  if (cartridgeId === undefined) return { failed: false }
  try {
    return { cartridge: findById(await loadCartridges(), cartridgeId), failed: false }
  } catch (e) {
    console.error(e)
    return { failed: true }
  }
}

/** The bullet diameter of `c`, m. */
export const bulletOf = (c: Cartridge | undefined): number | undefined =>
  c?.bulletDiameter?.value ? c.bulletDiameter.value / 1000 : undefined

/** The ids of the cartridges with a bullet of about `diameter` (m), the nearest first. */
export function cartridgesOf(cartridges: readonly Cartridge[], diameter: number): string[] {
  const off = (c: Cartridge) => Math.abs((bulletOf(c) ?? 0) - diameter)
  return cartridges
    .filter((c) => isNear(bulletOf(c) ?? 0, diameter))
    .toSorted((a, b) => off(a) - off(b))
    .map((c) => c.id)
}

/** The ids of the cartridges whose bullet can have made holes of about `diameter` (m), which look smaller than it in paper: those of about that size, then the wider ones; each with those in `first` in that order, then the nearest. */
export function likelyCartridges(
  cartridges: readonly Cartridge[],
  diameter: number,
  first: readonly string[],
): string[] {
  const near = cartridgesOf(cartridges, diameter)
  const wider = cartridges
    .filter((c) => {
      const bullet = bulletOf(c) ?? 0
      return bullet > diameter && !isNear(bullet, diameter) && !isAnother(bullet, diameter)
    })
    .toSorted((a, b) => (bulletOf(a) ?? 0) - (bulletOf(b) ?? 0))
    .map((c) => c.id)
  return [near, wider].flatMap((ids) => [...new Set([...first.filter((id) => ids.includes(id)), ...ids])])
}

/** Holes a bullet makes, m: other sizes are typing errors, which no search takes. */
export const holeSizes = [0.002, 0.02] as const
export const isHoleSize = (m: number): boolean => m >= holeSizes[0] && m <= holeSizes[1]

const searchable = (m: number | undefined) => (m !== undefined && isHoleSize(m) ? m : undefined)

/**
 * The search to run, once the faces and cartridges have loaded: a photo can come before them. `failed`: the bullet
 * diameter is missing because the cartridge list did not load.
 */
async function requestFor(
  load: () => Promise<Said>,
  group: Group,
  scale: ScaleChoice | undefined,
  typedHole: number | undefined,
): Promise<{ request: DetectRequest; bullet: number | undefined; failed: boolean; shots: number | undefined }> {
  const [{ stated, shots, bullet, ...said }, { cartridge, failed }] = await Promise.all([load(), cartridgeOf(group)])
  const holeDiameter = searchable(typedHole ?? bulletOf(cartridge))
  return {
    request: {
      ...said,
      scale: scale ?? { by: 'search', stated },
      cartridges: referenceOf(cartridge),
      ...(cartridge?.kind === 'shot' && { wide: said.faces.map((f) => f.id) }),
      holeDiameter,
    },
    bullet: holeDiameter ?? bullet,
    failed: failed && typedHole === undefined,
    shots,
  }
}

/** What a search gives; where the `bullet`, m, fits only another face that looks the same as the one it guessed, what it gives with that one. */
async function detected(detector: Detector, request: DetectRequest, bullet: number | undefined): Promise<Detection> {
  const first = await detector.detect(request)
  const other = request.scale.by === 'search' ? faceByBullet(first, request.faces, bullet) : undefined
  if (!other) return first
  const second = await detector.detect({ ...request, prefer: [other.id, ...request.prefer] })
  return second.scale?.face?.id === other.id ? second : first
}

/** The diameter a mark placed by hand is drawn with, px. */
export const holePx = (scale: PhotoScale | undefined, hole: number | undefined, photo: OpenedPhoto): number =>
  scale ? (hole ?? fallbackHole) * scale.pxPerM : photo.width / 40

/** The photo worker, running while the screen is open, and what searches other photos meanwhile. */
function useDetector() {
  const detector = useRef<Detector>(undefined)
  const isOpen = useRef(false)
  /** One for each photo that is not open: the open one does not wait for it, and its memory goes with it. */
  const ahead = useRef<Detector>(undefined)
  const [model, setModel] = useState<ModelState>({ loading: true })
  useEffect(() => {
    detector.current = startDetector(setModel)
    isOpen.current = true
    return () => {
      isOpen.current = false
      detector.current?.close()
      // not for the next screen, which would wait for this search
      ahead.current?.close(true)
      endSearches()
    }
  }, [])
  const searchAhead: PhotoState['searchAhead'] = async (file, load, group) => {
    const { request, bullet } = await requestFor(load, group, undefined, undefined)
    if (!isOpen.current || searchedBefore(file, request)) return
    const own = startDetector(() => undefined)
    ahead.current = own
    const end = beginSearch(file)
    try {
      await own.open(file)
      keepSearch(file, request, await detected(own, request, bullet))
    } finally {
      own.close(true)
      ahead.current = undefined
      end()
    }
  }
  return { detector, isOpen, ofWorker: { model, searchAhead } }
}

function textOf(e: unknown, t: Translate): string {
  if (e instanceof PhotoError) return t.message(e.text)
  return e instanceof Error ? e.message : String(e)
}

/** The opened photo with a URL to show it by, freed with the photo, and its file. */
function useOpenedPhoto() {
  const opened = useRef<File>(undefined)
  const [photo, setPhoto] = useState<PhotoState['photo']>()
  const src = photo?.src
  useEffect(() => () => (src === undefined ? undefined : URL.revokeObjectURL(src)), [src])
  const show = (next: OpenedPhoto, file: File) => {
    opened.current = file
    setPhoto({ ...next, src: URL.createObjectURL(next.picture) })
  }
  return { photo, show, opened }
}

/** The number of shots on the target as the user gave it, and what the sessions said at the last search, to suggest. */
function useShots({ misses = 0 }: Group) {
  const [suggestedShots, suggest] = useState<number>()
  // another photo of the group keeps it: the shots on the target are the same
  const [shots, setShots] = useState<number>()
  // for a search that ends after a change of it
  const now = useRef(shots)
  const set = (n: number | undefined) => {
    now.current = n
    setShots(n)
  }
  /** How many of them can have left a hole. */
  const onPaper = () => (now.current === undefined ? undefined : Math.max(0, now.current - misses))
  return { shots, set, onPaper, suggestedShots, suggest }
}

/** A guess the user has said yes to is like one the photo shows clearly. */
const accepted = ({ misfit: _, face, ...scale }: PhotoScale): PhotoScale => ({
  ...scale,
  source: face ? 'detected' : 'object',
  ...(face && { face: { ...face, approximate: false } }),
})

/** The scale as found, or as the user has accepted it; a new search of the photo may measure it a little otherwise. */
function useAccepted(found: PhotoScale | undefined, group: Group) {
  const [yes, setYes] = useState<string>()
  const guess = [found?.face?.id, found?.object, found?.misfit].join(' ')
  // the yes sets the face of the group: Undo of that takes the yes back
  const holds = yes === guess && (!found?.face || group.faceId !== undefined)
  return {
    scale: found && isGuess(found) && holds ? accepted(found) : found,
    acceptScale: () => setYes(guess),
    forget: () => setYes(undefined),
  }
}

/** What was found on the photo or set by the user, which goes with it except for the number of shots. */
function useFindings(group: Group) {
  const [noCartridges, setNoCartridges] = useState(false)
  const [found, setFound] = useState<Detection>()
  const [foundScale, setScale] = useState<PhotoScale>()
  const [choice, setChoice] = useState<ScaleChoice>()
  const [marking, edit] = useReducer(markReducer, noMarks)
  const [byHand, setByHand] = useState(false)
  const { scale, acceptScale, forget: forgetYes } = useAccepted(foundScale, group)
  const count = useShots(group)
  const forget = (shots?: ReturnType<ShotsOn>) => {
    edit({ do: 'reset', shots })
    setFound(undefined)
    setScale(undefined)
    setChoice(undefined)
    setByHand(false)
    setNoCartridges(false)
    forgetYes()
  }
  return {
    noCartridges,
    setNoCartridges,
    found,
    setFound,
    scale,
    setScale,
    choice,
    setChoice,
    marking,
    edit,
    setByHand,
    ofScale: { byHand, setByHand, acceptScale, isGuess: scale !== undefined && isGuess(scale) },
    count,
    shotCount: {
      shots: count.shots,
      suggestedShots: count.suggestedShots,
      setShots: (shots: number | undefined) => {
        count.set(shots)
        if (found) edit({ do: 'fill', shots: count.onPaper(), missed: found.missed })
      },
    },
    forget,
  }
}

/** The open photo as it lies on the target of `group`; none when that fails, as the shots are added without it. */
async function straightenOn(
  detector: Detector | undefined,
  group: Group,
  scale: PhotoScale | undefined,
  { aim, area }: { aim?: Point | undefined } & Partial<Omit<Cut, 'aim'>>,
): Promise<StraightPicture | undefined> {
  const toTarget = scale && onGroup(scale, group, aim)
  try {
    return toTarget && (await detector?.straighten({ toTarget, pxPerM: scale.pxPerM, area }))
  } catch (e) {
    console.error(e)
    return undefined
  }
}

const isNewFace = (next: ScaleChoice | undefined, now: ScaleChoice | undefined) => next?.by === 'face' && next !== now

/** What is on `file`, the open photo; for one that `isNew` what the same search gave before, but the user's own "Search again" searches. */
async function searchOpen(
  detector: Detector | undefined,
  file: File | undefined,
  { request, bullet }: { request: DetectRequest; bullet: number | undefined },
  isNew: boolean,
): Promise<Detection | undefined> {
  if (!file) return undefined
  const before = isNew && searchedBefore(file, request)
  if (before) return before
  const end = beginSearch(file)
  try {
    const found = detector && (await detected(detector, request, bullet))
    if (found) keepSearch(file, request, found)
    return found
  } finally {
    end()
  }
}

/** `aim` (px) was set with the scale; `isNew`: the photo has just opened; `stay`: no mark is lost. */
interface HowToSearch {
  aim?: Point | undefined
  isNew?: boolean
  stay?: boolean | undefined
}

/** The size of the holes as the user typed it, by cartridge: Undo of another cartridge brings the size typed for the one before back. */
function useTypedHole({ cartridgeId: ownId = '' }: Group) {
  const [typed, setTyped] = useState<Readonly<Record<string, number | undefined>>>({})
  const setHole: PhotoState['setHole'] = (m, cartridgeId = ownId) => setTyped((all) => ({ ...all, [cartridgeId]: m }))
  return { typedHole: typed[ownId], setHole }
}

interface Around {
  cartridge: Cartridge | undefined
  /** Gets a face the user picked for the scale that the photo gives no size for. */
  onUnmeasured: (face: TargetFace) => void
}

/** `load` gives the catalogue's faces and what the sessions say of the one on the photo. */
export function usePhoto(load: () => Promise<Said>, group: Group, { cartridge, onUnmeasured }: Around): PhotoState {
  const t = useText()
  const { detector, isOpen, ofWorker } = useDetector()
  /** Counts the searches: only the newest one changes the screen. */
  const searches = useRef(0)
  const { photo, show, opened } = useOpenedPhoto()
  const [busy, setBusy] = useState<PhotoState['busy']>()
  const [error, setError] = useState<string>()
  const findings = useFindings(group)
  const { noCartridges, setNoCartridges, found, setFound, scale, setScale, choice, setChoice } = findings
  const { marking, edit, setByHand, count } = findings
  const { typedHole, setHole } = useTypedHole(group)

  const searchWith = async (byUser: ScaleChoice | undefined, how: HowToSearch = {}) => {
    const run = ++searches.current
    setBusy(byUser ? 'scaling' : 'searching')
    setError(undefined)
    try {
      const { failed, shots, ...asked } = await requestFor(load, group, byUser, typedHole)
      const result = await searchOpen(detector.current, opened.current, asked, how.isNew ?? false)
      // a worker that still loads its model answers after the photo was closed
      if (!result || !isOpen.current || run !== searches.current) return
      setNoCartridges(failed)
      if (!result.scale) {
        if (byUser?.by === 'face') onUnmeasured(byUser.face)
        return setError(t('photo.faceMisfit'))
      }
      setChoice(byUser)
      setFound(result)
      setScale(result.scale)
      const nothing = foundNothing(result.scale)
      // a search that ends while the user sets the scale leaves them there
      setByHand((on) => nothing || (on && !byUser))
      count.suggest(shots)
      const stay = how.stay || isNewFace(byUser, choice)
      edit({ do: 'found', ...result, shots: count.onPaper(), aim: how.aim, stay })
    } catch (e) {
      if (run !== searches.current) return
      setError(t('photo.searchFailed', { error: textOf(e, t) }))
      setByHand(true)
    } finally {
      if (run === searches.current) setBusy(undefined)
    }
  }

  const search: PhotoState['search'] = (next, aim, stay) => searchWith(next ?? choice, { aim, stay })

  const open = async (file: File, shotsOn?: ShotsOn) => {
    // a search still running is of the photo before: its result is not wanted
    searches.current += 1
    const interrupted = busy !== undefined
    setBusy('opening')
    setError(undefined)
    try {
      const next = await detector.current?.open(file)
      if (!next) return
      show(next, file)
      findings.forget(shotsOn?.(next))
      await searchWith(undefined, { isNew: true })
    } catch (e) {
      // the photo before stays, and gets the search it was in
      if (interrupted) await search()
      setError(textOf(e, t))
      setBusy(undefined)
    }
  }

  return {
    photo,
    busy,
    ...ofWorker,
    error,
    noCartridges,
    found,
    scale,
    marking,
    edit,
    corrected: choice !== undefined || isCorrected(marking),
    ...findings.ofScale,
    hole: typedHole ?? bulletOf(cartridge),
    setHole,
    ...findings.shotCount,
    open,
    search,
    searchAnew: () => searchWith(choice?.by === 'face' ? undefined : choice),
    patches: async () => (await detector.current?.patches()) ?? [],
    straighten: (on, cut) => straightenOn(detector.current, on, scale, cut ?? { aim: marking.aim }),
  }
}
