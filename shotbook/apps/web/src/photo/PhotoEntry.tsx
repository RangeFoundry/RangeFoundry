/** Shot entry from a photo: take or pick one, check and correct the marks, then save them to the group. */
import { Box, Button, Group, Stack, Text } from '@mantine/core'
import { isStep } from '@rangefoundry/photo-marks'
import type { Offer } from '@rangefoundry/photo-sharing'
import { type Cartridge, findById, type TargetFace } from '@rangefoundry/range-catalog'
import { type TargetPhoto, useText } from '@rangefoundry/range-ui'
import type { Point, Session, Setup, Group as ShotGroup } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { fallbackHole } from '@rangefoundry/target-recognition'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react'
import { openBeside, useGroupFor, useOpenBeside } from '../batch.ts'
import { useBook } from '../book.tsx'
import { useFavourites } from '../CartridgePicker.tsx'
import { regionOf, useCartridges, useTargetFaces } from '../catalog.ts'
import type { AtSave } from '../FewerShots.tsx'
import { useLeaving } from '../leaving.ts'
import { PhotoDrop } from '../PhotoDrop.tsx'
import { type Seen, saidCartridge, targetBefore } from '../photo-suggestions.ts'
import { offersSharing } from '../share/index.ts'
import { dropSharedPhoto, sharedPhoto } from '../shared-photo.ts'
import { AnchorLink, Question } from '../ui.tsx'
import { batchNow, groupOf, type Start, setBatch, type Unsaved, useBatch } from '../unsaved.ts'
import { type SavedShots, type SavedSoFar, type Saving, useSaving } from './AddShots.tsx'
import { CheckPhoto, type CheckPhotoProps } from './CheckPhoto.tsx'
import { ChoosePhoto, type OnPhoto, Status } from './ChoosePhoto.tsx'
import { silentFor } from './detector.ts'
import { useFacePick } from './Faces.tsx'
import { hasRoom, savesData } from './files.ts'
import { sureSize } from './HoleSize.tsx'
import { type BullsNote, bullsOn, hasDiscipline, usedBulls } from './PerBull.tsx'
import type { SheetKind, SheetProps } from './SheetKind.tsx'
import { loadSaid } from './stated.ts'
import { bulletOf, type PhotoState, type ShotsOn, usePhoto } from './use-photo.ts'
import { modelMb } from './Veil.tsx'

export interface PhotoEntryProps {
  session: Session
  group: ShotGroup
  onCartridge: (id: string | undefined) => void
  /** The user picked another cartridge, as the holes on the photo do not look like the group's. */
  onOtherCartridge: (cartridge: Cartridge) => void
  /** Opens at once. */
  start: Start
  /** That is the kept photo of the group, which lies there on the target, to measure its shots again by another face: until they are saved, the group keeps them and its face. */
  again?: Omit<TargetPhoto, 'src'> | undefined
  /** The session and the group are in no file yet; `isChanged` once the user set something for them. */
  unsaved?: Pick<Unsaved, 'isChanged' | 'at' | 'day' | 'isExample'> | undefined
  /** What is suggested for the group. */
  suggested: Setup
  /** Another photo was opened than the first. */
  onOther: OnPhoto
  /** Goes on to the next of several photos without this one, or to the one the user wants. */
  onSkip: () => void
  /** The group has a photo already, which this one replaces. */
  hasOld?: boolean
  onMarks: CheckPhotoProps['onMarks']
  /** Opens the setup of the group. */
  onSetup: () => void
  asked: CheckPhotoProps['asked']
  onAsked: CheckPhotoProps['onAsked']
  /** The marks take a step of Undo. */
  onStep: () => void
  /** What the photo shows, to suggest for the group; undefined until it is searched, and once it is gone. */
  onSeen: (seen: Seen | undefined) => void
  /** `ends`: the user leaves, also the photos that were to come. */
  onConfirm: (added: SavedShots, offer?: Offer, ends?: boolean) => void
  /** The user says yes to the face the photo looks like. */
  onSameFace: (faceId: string) => void
  /** The user says the group was shot on another face. */
  onFace: (face: TargetFace) => void
  onDistance: (m: number | undefined) => void
  /** Sets what holds for all groups of a sheet. */
  onChange: SheetProps['onChange']
  onHead: SheetProps['onHead']
  /** The user confirmed several groups on one sheet. */
  onSheet: SheetProps['onSheet']
  /** Leaves the photo; nothing is saved. */
  onClose: () => void
}

/** Take or pick a photo, and what happens to it. */
function PickPhoto(props: {
  p: PhotoState
  face: TargetFace | undefined
  camera: boolean
  rest: ReactNode
  /** None without a photo to check after this one. */
  onSkip: (() => void) | undefined
  onPhoto: OnPhoto
  onLeave: () => void
}): ReactElement {
  const { p, face, camera, rest, onSkip, onPhoto, onLeave } = props
  const t = useText()
  return (
    <Stack className="photo-pick" gap="sm" mb="lg">
      <ChoosePhoto face={face} disabled={p.busy !== undefined} camera={camera} onPhoto={onPhoto} />
      <Status p={p} />
      {rest && <Text>{rest}</Text>}
      <Text>{t('photo.intro')}</Text>
      <Text className="link-line">
        <AnchorLink to="/guide/$guide" params={{ guide: 'photo' }}>
          {t('photo.howTo')}
        </AnchorLink>
      </Text>
      <Text size="sm" c="dimmed">
        {t('photo.privacy', { mb: modelMb(t) })} {offersSharing && t('share.only')}
      </Text>
      <Group gap="xs">
        {onSkip && <Button onClick={onSkip}>{t('photo.batch.skip')}</Button>}
        <Button variant="default" onClick={onLeave}>
          {t('cancel')}
        </Button>
      </Group>
    </Stack>
  )
}

/** The photo, searched for what the sessions say, and again when the group's face changes, as its scale and the scores go by one face, or its cartridge, as the holes have its size. */
function usePhotoOf(
  {
    session,
    group,
    again,
    unsaved,
    onSameFace,
  }: Pick<PhotoEntryProps, 'session' | 'group' | 'again' | 'unsaved' | 'onSameFace'>,
  cartridge: Cartridge | undefined,
  /** The user has begun to sort the marks of a sheet: a new search would count them anew. */
  isSheet: boolean,
): { p: PhotoState; saved: SavedSoFar | undefined } {
  const { file } = useBook()
  const { language } = useText()
  const { favourites } = useFavourites('face')
  /** The group's face and cartridge at the first and at the last search. */
  const [first, setFirst] = useState<{ faceId: string | undefined; cartridgeId: string | undefined }>()
  const last = useRef<typeof first>(undefined)
  const faceChanged = first !== undefined && first.faceId !== group.faceId
  const load = () => {
    last.current = { faceId: group.faceId, cartridgeId: group.cartridgeId }
    if (!first) setFirst(last.current)
    return loadSaid({
      group,
      own: file.faces,
      before: targetBefore(session, group)?.faceId,
      cartridgeId: saidCartridge(session, group, file),
      favourites,
      chosen: faceChanged || again !== undefined,
      region: regionOf(language),
      language,
    })
  }
  /** Makes it the group's where that has none, without a new search: the photo was searched for it already. */
  const take = (faceId: string | undefined) => {
    if (faceId === undefined || group.faceId !== undefined) return
    if (last.current) last.current.faceId = faceId
    onSameFace(faceId)
  }
  const own = usePhoto(load, group, { cartridge, onUnmeasured: (face) => take(face.id) })
  const p: PhotoState = {
    ...own,
    acceptScale: () => {
      own.acceptScale()
      take(own.scale?.face?.id)
    },
  }
  useEffect(() => {
    if (!p.photo || !last.current || isSheet) return
    const { faceId, cartridgeId } = last.current
    // holes that speak clearly for a size have it whatever the cartridge
    if (faceId !== group.faceId) void p.searchAnew()
    else if (cartridgeId !== group.cartridgeId && !p.found?.sizeClear) void p.search()
  })
  if (unsaved) return { p, saved: unsaved.isExample ? undefined : 'photo.nothingSaved' }
  if (first && first.cartridgeId !== group.cartridgeId) return { p, saved: 'photo.noShotSaved' }
  return { p, saved: faceChanged && !again ? 'photo.onlyFaceSaved' : 'photo.nothingSaved' }
}

/** Searches the other photos chosen with this one, one at a time, while the user checks it: not before what holds for all of them is said, nor with little memory or a data saver on. */
function useAhead({ session, unsaved }: Pick<PhotoEntryProps, 'session' | 'unsaved'>, p: PhotoState): void {
  const { file } = useBook()
  const { language } = useText()
  const { favourites } = useFavourites('face')
  const groupFor = useGroupFor()
  const batch = useBatch()
  /** Those that do not open, or were searched without the hole model. */
  const tried = useRef(new WeakSet<File>())
  const [at, day] = [unsaved?.at, unsaved?.day]
  const shown = p.scale?.face?.id
  const searchAll = useEffectEvent(async (setup: Setup | undefined, goesOn: () => boolean) => {
    if (!batch || !setup || at === undefined || day === undefined) return
    for (const i of openBeside(batch, at)) {
      if (!goesOn()) return
      const own = groupFor({ ...batch, setup }, i, { session, day, at })
      const group = own && groupOf(own)
      if (!group || !(own.start instanceof File) || tried.current.has(own.start)) continue
      // as it will be once this one is saved
      const last = own.session.date === session.date ? (session.groups.at(-1)?.faceId ?? shown) : undefined
      const load = () =>
        loadSaid({
          group,
          own: file.faces,
          before: last ?? targetBefore(own.session, group)?.faceId,
          cartridgeId: saidCartridge(own.session, group, file),
          favourites,
          chosen: false,
          region: regionOf(language),
          language,
        })
      try {
        // one after the other: each is in memory while it is searched
        await p.searchAhead(own.start, load, group)
      } catch (e) {
        // it is told of when the photo opens
        console.error(e)
        tried.current.add(own.start)
      }
    }
  })
  // once the open one is searched, or did not open
  const isDone = p.busy === undefined && (p.photo !== undefined || p.error !== undefined)
  const isFree = batch?.isAsked === true && isDone && hasRoom() && !savesData()
  /** The searches one after the other, also where they begin anew. */
  const last = useRef(Promise.resolve())
  const said = batch?.setup
  useEffect(() => {
    let goesOn = isFree
    if (isFree) last.current = last.current.then(() => searchAll(said, () => goesOn))
    return () => {
      goesOn = false
    }
  }, [isFree, said])
}

/** Tells `onSeen` what the photo shows, once its first search has ended. */
function useSeen(p: PhotoState, onSeen: PhotoEntryProps['onSeen']): void {
  const isSearched = p.found !== undefined || (p.photo !== undefined && p.busy === undefined)
  const faceId = p.scale?.face?.id
  const alternatives = p.scale?.alternatives
  const bullet = sureSize(p)
  useEffect(() => {
    onSeen(isSearched ? { faceId, others: alternatives?.map((f) => f.id), bullet } : undefined)
    return () => onSeen(undefined)
  }, [onSeen, isSearched, faceId, alternatives, bullet])
}

/** The shots and the point of aim of `group` on its kept photo. */
const shotsOn =
  ({ shots, aim }: ShotGroup, kept: NonNullable<PhotoEntryProps['again']>, hole = fallbackHole): ShotsOn =>
  ({ width, height }) => {
    const at = ({ x, y }: Point) => ({
      x: ((x - kept.left) / kept.width) * width,
      y: ((kept.top - y) / kept.height) * height,
    })
    return {
      marks: shots.map((shot, i) => ({
        id: `m${i + 1}`,
        ...at(shot),
        d: ((shot.holeDiameter ?? hole) / kept.width) * width,
        look: 'hand',
        shot,
      })),
      aim: at(aim),
    }
  }

/** Opens the photo the screen starts with; whether that is over, or there is none. */
function useStart({ start, group, again }: PhotoEntryProps, p: PhotoState, cartridge: Cartridge | undefined): boolean {
  const navigate = useNavigate()
  const [isOver, setIsOver] = useState(start === 'camera')
  const openShared = async () => {
    const photo = await sharedPhoto()
    if (photo) await dropSharedPhoto()
    const opening = photo && p.open(new File([photo], 'shared', { type: photo.type }))
    // the next photo, also after a reload, is not a shared one
    void navigate({ to: '.', search: {}, replace: true, resetScroll: false, ignoreBlocker: true })
    await opening
  }
  const openStart = useEffectEvent(() => {
    if (start === 'camera') return
    const opening =
      start === 'shared' ? openShared() : p.open(start, again && shotsOn(group, again, bulletOf(cartridge)))
    opening.catch((e: unknown) => console.error(e)).finally(() => setIsOver(true))
  })
  useEffect(() => openStart(), [])
  return isOver
}

type ToSave = Omit<Parameters<typeof useSaving>[0], 'p' | 'onAdding' | 'onCancel' | 'onConfirm'> &
  Pick<PhotoEntryProps, 'onConfirm'>

/** Saves the shots, and lets the user leave meanwhile. */
function useSavingOnTheWay(p: PhotoState, toSave: ToSave, onCancel: () => void) {
  const adding = useRef<Promise<void>>(undefined)
  /** Where the user was going when they chose to save. */
  const next = useRef<() => void>(undefined)
  /** The user is on the way out: no further photo opens. */
  const ends = useRef(false)
  const saving = useSaving({
    ...toSave,
    onConfirm: (added, offer) => toSave.onConfirm(added, offer, ends.current),
    p,
    onAdding: (work) => {
      adding.current = work
      void work.then(() => next.current?.())
    },
    onCancel: () => {
      next.current = undefined
      ends.current = false
      onCancel()
    },
  })
  return {
    saving,
    isAdding: () => adding.current !== undefined,
    /** A way out while the shots are saved goes on by itself, and in place of the one before. */
    wayOut: () => {
      if (adding.current) {
        next.current = undefined
        ends.current = true
      }
      return adding.current
    },
    stays: () => {
      ends.current = false
    },
    saveAnd: (goOn: (() => void) | undefined, isEnd: boolean) => {
      next.current = goOn
      ends.current = isEnd
      // the question before did not show the values
      saving.ask(true)
    },
  }
}

/** Goes to another of several photos once the user wants that; whether to ask before, as with it goes what the user did here. */
function useWanted(isLoss: boolean, isAdding: boolean, onSkip: () => void): boolean {
  const isWanted = useBatch()?.next !== undefined && !isAdding
  const goThere = useEffectEvent(onSkip)
  const goes = isWanted && !isLoss
  useEffect(() => {
    if (goes) goThere()
  }, [goes])
  return isWanted && isLoss
}

/** Whether the photos to come are left too: not for another of them, nor where the photo of a saved group only closes. */
const endsAll = (leaving: string | undefined, own: PhotoEntryProps['unsaved'], goOn: (() => void) | undefined) =>
  goOn !== undefined || (own !== undefined && leaving !== 'skip')

/** Whether to ask before the photo is left: something is open that goes with it, or the `n` photos to come. Never for the example. */
const asksFirst = (p: PhotoState, own: PhotoEntryProps['unsaved'], n: number): boolean =>
  // else the photo did not open: nothing is left to ask about
  !own?.isExample && (p.photo !== undefined || p.busy === 'opening' || own?.isChanged === true || n > 0)

/** Leaves the photo, after a question when one is open: save its shots, discard them, or go on with it. Other ways off the screen ask too, and go on once the shots are saved. */
function useLeave(
  p: PhotoState,
  toSave: ToSave,
  { group, unsaved: own, onClose, onSkip }: Pick<PhotoEntryProps, 'group' | 'unsaved' | 'onClose' | 'onSkip'>,
  isSheet: boolean,
): { leave: () => void; keep: () => void; skip: () => void; saving: Saving; question: ReactElement } {
  const t = useText()
  const [chosen, setLeaving] = useState<'skip' | 'leave' | 'saves'>()
  const stayHere = () => {
    setLeaving(undefined)
    forgetNext()
  }
  const { saving: shots, isAdding, wayOut, stays, saveAnd } = useSavingOnTheWay(p, toSave, stayHere)
  const isLoss = p.corrected || own?.isChanged === true
  const asks = useWanted(isLoss, shots.adding, onSkip)
  // the save may have a question of its own
  const leaving = chosen === 'saves' ? undefined : (chosen ?? (asks ? 'skip' : undefined))
  const n = useOpenBeside(own, group.id)
  const open = asksFirst(p, own, n)
  if (chosen && !open) setLeaving(undefined)
  const { leave: goOn, waits, stay } = useLeaving(open, () => open, wayOut)
  const close = () => {
    stay()
    stayHere()
  }
  return {
    leave: () => (open ? setLeaving('leave') : onClose()),
    // who keeps the old shots has said what becomes of these: only corrections are asked about
    keep: () => (p.corrected ? setLeaving('leave') : onClose()),
    skip: () => {
      // its shots are on their way
      if (isAdding()) return
      if (isLoss) setLeaving('skip')
      else onSkip()
    },
    saving: shots,
    question: (
      <>
        <LeaveQuestion
          opened={leaving !== undefined || goOn !== undefined}
          rest={endsAll(leaving, own, goOn) && restText(n, t)}
          n={shots.ready ? shots.n : 0}
          {...{ action: shots.action, warning: shots.warning, own, isSheet }}
          corrected={p.corrected}
          onSave={() => {
            stay()
            setLeaving('saves')
            saveAnd(goOn, leaving !== 'skip')
          }}
          onDiscard={() => {
            const go = goOn ?? (leaving === 'skip' ? onSkip : onClose)
            // the user was told that the photos to come are not kept
            if (endsAll(leaving, own, goOn)) setBatch(undefined)
            go()
            close()
          }}
          onClose={close}
        />
        <WaitingNote
          opened={waits}
          onClose={() => {
            stays()
            stay()
          }}
        />
        {shots.question}
      </>
    ),
  }
}

/** Says what the way out waits for. */
function WaitingNote({ opened, onClose }: { opened: boolean; onClose: () => void }): ReactElement {
  const t = useText()
  return (
    <Question
      opened={opened}
      onClose={onClose}
      title={t('photo.waiting.title')}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={<Text>{t('photo.waiting', { seconds: silentFor })}</Text>}
    >
      <Button variant="default" onClick={onClose}>
        {t('photo.waiting.stay')}
      </Button>
    </Question>
  )
}

/** Asks what becomes of `n` shots not saved yet, before the photo is left; with none, whether to leave it. */
function LeaveQuestion(props: {
  opened: boolean
  n: number
  action: string
  warning: string | undefined
  /** The user's corrections go too. */
  corrected: boolean
  /** The photo was split into several groups, which only its own button saves. */
  isSheet: boolean
  /** The group itself, where it is in no file: it goes too. */
  own: PhotoEntryProps['unsaved']
  /** What becomes of the photos that were to come. */
  rest: ReactNode
  onSave: () => void
  onDiscard: () => void
  onClose: () => void
}): ReactElement {
  const { opened, action, warning, corrected, isSheet, own, rest, onSave, onDiscard, onClose } = props
  const t = useText()
  // the words stay while the question closes
  const [n, setN] = useState(props.n)
  if (opened && n !== props.n) setN(props.n)
  let title = t('photo.discard.title')
  let text: ReactNode = t(corrected ? 'photo.discard' : 'photo.discardOpen')
  if (n > 0) {
    title = t('photo.leave.title')
    text = (
      <>
        {own ? t('group.leave') : t('photo.leave', { n })} {isSheet && t('sheet.leave')} <span>{warning}</span>
      </>
    )
  } else if (own?.isChanged) {
    title = t('group.discard.title')
    text = t('group.discard')
  }
  return (
    <Question
      opened={opened}
      onClose={onClose}
      title={title}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={
        <Text>
          {text} {rest}
        </Text>
      }
    >
      <Stack gap="xs" w="100%">
        {n > 0 && <Button onClick={onSave}>{action}</Button>}
        <Button variant={n > 0 ? 'default' : 'filled'} onClick={onClose}>
          {t('photo.leave.stay')}
        </Button>
        {/* the red of errors: in dark the text buttons are blue */}
        <Button variant="subtle" color="red" c="var(--mantine-color-error)" onClick={onDiscard}>
          {t('photo.discard.action')}
        </Button>
      </Stack>
    </Question>
  )
}

/** What becomes of the `n` photos to check besides this one; nothing without any. */
const restText = (n: number, t: Translate): string | undefined => (n > 0 ? t('photo.batch.rest', { n }) : undefined)

/** The user stays with this photo. */
function forgetNext(): void {
  const batch = batchNow()
  if (batch?.next !== undefined) setBatch({ ...batch, next: undefined })
}

/** What the user has said of the sheet on the photo `src`; `isPerBull`: with a face, a group for each of its bulls. */
interface Said {
  src: string
  kind: SheetKind | undefined
  isPerBull?: boolean
}

/** The bulls of the face on the photo, where a new group is not of a match: one group until the user wants one for each. */
function perBullOf(
  { session, group, again, unsaved, suggested, onChange, onHead, onSheet }: PhotoEntryProps,
  p: PhotoState,
  faces: readonly TargetFace[] | undefined,
  [said, setSaid]: readonly [Said | undefined, (said: Said) => void],
): { sheet?: SheetProps; note?: BullsNote } {
  const { photo } = p
  const bulls = bullsOn(p, group, faces)
  if (!photo || !bulls || !unsaved || unsaved.isExample || again) return {}
  const { kind = 'one' } = said?.src === photo.src && said.isPerBull ? said : {}
  if (hasDiscipline(session)) return kind === 'one' ? {} : { note: 'back' }
  const onKind: SheetProps['onKind'] = (next) => setSaid({ src: photo.src, kind: next, isPerBull: true })
  if (kind !== 'one') return { sheet: { kind, bulls, onKind, onHead, onSheet, suggested, onChange } }
  const n = usedBulls(p, bulls)
  return n > 1 ? { note: { n, split: () => onKind(session.test ?? 'several') } } : {}
}

/** Whether the photo `p` shows several groups on one sheet: asked where no face is known, but for a photo for a session of such a test; and the way to ask again once the user has said that it is one group. */
function sheetOf(
  { session, group, again, unsaved, suggested, onChange, onHead, onSheet }: PhotoEntryProps,
  { photo, scale, busy }: PhotoState,
  said: Said | undefined,
  setSaid: (said: Said) => void,
): { sheet?: SheetProps; askAgain?: () => void } {
  if (!photo || !unsaved || unsaved.isExample || again || group.faceId !== undefined) return {}
  const kind = said?.src === photo.src && !said.isPerBull ? said.kind : session.test
  if (scale?.face) return {}
  if (kind === 'one') return { askAgain: () => setSaid({ src: photo.src, kind: undefined }) }
  // not before the search has ended: it may find a face
  if (!scale || (kind === undefined && busy !== undefined)) return {}
  const onKind: SheetProps['onKind'] = (next) => setSaid({ src: photo.src, kind: next })
  return { sheet: { kind, onKind, onHead, onSheet, suggested, onChange } }
}

/** The photo, and what is on it where that may be several groups; the marks take a step of Undo. */
function useSheetPhoto(props: PhotoEntryProps, cartridge: Cartridge | undefined) {
  const [said, setSaid] = useState<Said>()
  const { p: own, saved } = usePhotoOf(
    props,
    cartridge,
    said?.kind !== undefined && said.kind !== 'one' && !said.isPerBull,
  )
  const perBull = perBullOf(props, own, useTargetFaces(), [said, setSaid])
  const { sheet = perBull.sheet, askAgain } = sheetOf(props, own, said, setSaid)
  const p: PhotoState = {
    ...own,
    // its points of aim go with it too
    corrected: own.corrected || sheet?.kind !== undefined,
    edit: (edit) => {
      if (isStep(edit)) props.onStep()
      own.edit(edit)
    },
  }
  return { p, saved, sheet, bullsNote: perBull.note, askAgain }
}

export function PhotoEntry(props: PhotoEntryProps): ReactElement {
  const { session, group, suggested, hasOld, start, again, unsaved, onOther, onSeen, onFace, onConfirm } = props
  const t = useText()
  const cartridges = useCartridges()
  const cartridge = group.cartridgeId === undefined || !cartridges ? undefined : findById(cartridges, group.cartridgeId)
  const { p, saved, sheet, bullsNote, askAgain } = useSheetPhoto(props, cartridge)
  const hasStarted = useStart(props, p, cartridge)
  const { photo } = p
  const onOpen: OnPhoto = (file, isTaken) => {
    onOther(file, isTaken)
    // that one gets a group of its own
    if (!unsaved?.isExample) void p.open(file)
  }
  useSeen(p, onSeen)
  useAhead(props, p)
  const { pick: pickFace, question: faceQuestion } = useFacePick(group.shots.length > 0 && !again, onFace)
  const [offered, setOffered] = useState(false)
  const atSaveRef: AtSave = useRef(undefined)
  const toSave = {
    session,
    group,
    suggested,
    hasOld,
    isExample: unsaved?.isExample,
    offered,
    onConfirm: (...added: Parameters<typeof onConfirm>) => {
      atSaveRef.current?.()
      onConfirm(...added)
    },
    onPickFace: pickFace,
  }
  const { leave, keep, skip, saving, question: leaveQuestion } = useLeave(p, toSave, props, sheet?.kind !== undefined)
  const toCheck = useOpenBeside(unsaved, group.id)
  const rest = unsaved && restText(toCheck, t)
  const onSkip = rest ? skip : undefined
  const faces = useTargetFaces()
  const face = group.faceId === undefined || !faces ? undefined : findById(faces, group.faceId)
  if (!photo)
    return (
      <Box className="group-target photo-start">
        {p.busy !== 'opening' && <PhotoDrop onPhotos={([file]) => file && onOpen(file)} />}
        {hasStarted ? (
          <PickPhoto {...{ p, face, rest, onSkip }} camera={start === 'camera'} onPhoto={onOpen} onLeave={leave} />
        ) : (
          <Status p={p} />
        )}
        {leaveQuestion}
      </Box>
    )
  return (
    <>
      <CheckPhoto
        {...props}
        {...{
          p,
          photo,
          saved,
          cartridge,
          face,
          saving,
          atSaveRef,
          offered,
          setOffered,
          onOpen,
          rest,
          onSkip,
          sheet,
          bullsNote,
          askAgain,
        }}
        onPickFace={pickFace}
        onKeep={keep}
        onLeave={leave}
      />
      {faceQuestion}
      {leaveQuestion}
    </>
  )
}
