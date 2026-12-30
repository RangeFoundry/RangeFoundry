/** The last step of a photo: what the user has to know, and to answer, before its shots are saved. */
import { ActionIcon, Alert, Button, Checkbox, Group, Stack, Text } from '@mantine/core'
import { correctionsOf, counted, foundNothing, type PhotoShots, shotsOf, shownOf } from '@rangefoundry/photo-marks'
import { marksOf, type Offer } from '@rangefoundry/photo-sharing'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { LineIcon, Sheet, unbroken, useText } from '@rangefoundry/range-ui'
import type { OwnFace, Session, Setup, ShotbookFile, Group as ShotGroup } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useRef, useState } from 'react'
import { version as appVersion } from '../../package.json'
import { useBook } from '../book.tsx'
import { useFitCatalog } from '../catalog.ts'
import type { Reason } from '../open-values.ts'
import { confirmedWith, saidCartridge, targetBefore, whyOpen } from '../photo-suggestions.ts'
import { offersSharing } from '../share/index.ts'
import { FaceList, scaleText, TakeFace, useTwoFaces } from './Faces.tsx'
import { type FaceHints, isFaceUnclear, sizeFound } from './face-doubt.ts'
import { sizeRead } from './HoleSize.tsx'
import { missingShots } from './ShotCount.tsx'
import { bulletOf, type PhotoState } from './use-photo.ts'

/** Asks for the point of aim, from which the positions count where the photo shows no face. */
export function SetAim({ p, onSetAim }: { p: PhotoState; onSetAim: () => void }): ReactElement | null {
  const t = useText()
  if (!p.scale || foundNothing(p.scale) || p.scale.face || p.marking.aim) return null
  return (
    <Group className="photo-needs" gap="xs" wrap="nowrap" justify="space-between">
      <Text size="sm" role="status">
        {t('photo.needsAim')}
      </Text>
      <Button flex="none" onClick={onSetAim}>
        {t('photo.setAim')}
      </Button>
    </Group>
  )
}

/** Warns that the scores can be wrong, as the photo does not tell which bull of a sheet it shows. */
export function SeveralBulls({ scale }: Pick<PhotoState, 'scale'>): ReactElement | null {
  const t = useText()
  if (!scale?.face?.bullUnknown) return null
  return (
    <Alert color="orange" variant="outline" p="xs">
      {t('photo.severalBulls', { face: scale.face.name })}
    </Alert>
  )
}

/** The first button of the bar. */
export interface MainStep {
  words: string
  disabled?: boolean
  /** Off: not the likely answer, so not the filled button. */
  isMain?: boolean
  onClick: () => void
}

/** Saves the shots, in place of those the group has: the page says so above them; or first answers what is asked. */
export function SaveShots(props: {
  saving: Saving
  onSave: () => void
  /** What stands in place of the button that saves, while something is to answer first. */
  first: MainStep | undefined
  /** The other answer to it. */
  other?: MainStep | undefined
  /** What is missing before they can be saved, and the way to it. */
  needs: ReactNode
  /** The group has a photo, which goes too. */
  hasOld: boolean
  onKeep: () => void
  /** None without a photo to check after this one. */
  onSkip: (() => void) | undefined
  onLeave: () => void
}): ReactElement {
  const { n, ready, action, warning } = props.saving
  const { other } = props
  const t = useText()
  const {
    words,
    disabled,
    onClick,
    isMain = true,
  } = props.first ?? {
    words: n === 0 ? t('photo.addNone') : action,
    disabled: !ready,
    onClick: props.onSave,
  }
  return (
    <Group className="action-bar photo-check-bar" gap="xs">
      {props.needs}
      {/* one button for all steps: the second tap of a double tap on an answer must not save, nor one on the way back from the scale leave the photo */}
      <Button
        data-once
        className="photo-check-save"
        flex={3}
        variant={isMain ? 'filled' : 'default'}
        disabled={disabled ?? false}
        aria-describedby={props.first ? undefined : 'photo-check-confirms'}
        onClick={onClick}
      >
        {words}
      </Button>
      {other && (
        <Button
          data-once
          className="photo-check-other"
          flex={3}
          variant={other.isMain ? 'filled' : 'default'}
          onClick={other.onClick}
        >
          {other.words}
        </Button>
      )}
      {/* beside two answers there is no room for it: it comes back with the next step */}
      {props.onSkip && !other && (
        <Button data-once className="photo-skip" flex={2} variant="default" onClick={props.onSkip}>
          {t('photo.batch.skip')}
        </Button>
      )}
      {warning ? (
        <Button data-once flex={2} variant="default" onClick={props.onKeep}>
          {t(props.hasOld ? 'photo.keepOld' : 'photo.keepOldShots')}
        </Button>
      ) : (
        <ActionIcon data-once variant="default" aria-label={t('cancel')} onClick={props.onLeave}>
          <LineIcon path="M5 5l14 14M19 5L5 19" size={22} />
        </ActionIcon>
      )}
    </Group>
  )
}

/** The shots to save, what the user has confirmed with them, the bullet, m, that their holes clearly speak for, and the one to score by. */
export type SavedShots = PhotoShots & {
  confirmed?: Setup | undefined
  bullet?: number | undefined
  hole?: number | undefined
}

/** The question before shots are saved by a scale that is a guess, where the face it goes by is not chosen above the button, or by another face than the group's. */
function ScaleQuestion(props: {
  p: PhotoState
  session: Session
  group: ShotGroup
  /** The shots to save. */
  n: number
  /** The words of the button that asked, where a yes leaves marks out or shots lack one. */
  short: string | undefined
  opened: boolean
  /** The yes is likely enough to be the filled button. */
  isLikely: boolean
  onYes: () => void
  onPickFace: (face: TargetFace) => void
  onClose: () => void
}): ReactElement {
  const { p, session, group, n, short, opened, onYes, onPickFace, onClose } = props
  const t = useText()
  const faces = useTwoFaces(p.scale, group)
  const face = p.scale?.face
  const pick = (picked: TargetFace) => {
    onClose()
    onPickFace(picked)
  }
  let title = face ? t('photo.ask.face', { face: face.name }) : t('photo.ask.scale')
  if (faces) title = t('photo.looksFace', { face: faces.shown.name })
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <Stack gap="sm" pb="md">
        <Text>
          {scaleText(p.scale, t)} {t('photo.ask.size')}
        </Text>
        {short && !faces && <Text fw={700}>{short}</Text>}
        {faces ? (
          <TakeFace p={p} faces={faces} onPick={onPickFace} onDone={onClose} />
        ) : (
          <Button variant={props.isLikely ? 'filled' : 'default'} onClick={onYes}>
            {group.shots.length > 0 ? t('photo.yesReplace', { n: group.shots.length }) : t('photo.yesAdd', { n })}
          </Button>
        )}
        {!faces && p.scale?.alternatives && (
          <FaceList
            p={p}
            session={session}
            group={group}
            title={t('photo.faces.other')}
            faces={p.scale.alternatives}
            onPick={pick}
          />
        )}
        <Button
          variant="default"
          onClick={() => {
            onClose()
            p.setByHand(true)
          }}
        >
          {t('photo.setScale')}
        </Button>
      </Stack>
    </Sheet>
  )
}

/** The photo and its marks as they are now, for the user to share; a face among `own`, the user's, is not named. */
function offerOf(
  { photo, marking, found, hole, scale }: PhotoState,
  group: ShotGroup,
  own: readonly OwnFace[] = [],
): Offer | undefined {
  if (!photo) return undefined
  const shown = scale?.face?.id ?? group.faceId
  const faceId = own.some((f) => f.id === shown) ? undefined : shown
  const shots = counted(marking.marks)
  const unsure = marking.marks.filter((m) => m.look === 'unsure')
  const corrections = correctionsOf(marking)
  const beside = found && [...found.beside.marks, ...shownOf(marking, found.beside.missed)]
  const proposed = found && {
    ...found,
    marks: [...found.marks, ...shownOf(marking, found.missed), ...(beside ?? []).map((m) => ({ ...m, leftOut: true }))],
  }
  return {
    picture: photo.picture,
    marks: marksOf({ appVersion, photo, shots, unsure, corrections, found: proposed, hole, faceId }),
  }
}

/** Offers to share the photo, never ticked in advance; the yes to send comes later (ShareSheet.tsx). */
export function ShareChoice(props: { offered: boolean; setOffered: (on: boolean) => void }): ReactElement | null {
  const t = useText()
  if (!offersSharing) return null
  return (
    <Checkbox
      size="md"
      label={t('share.offer')}
      description={t('share.offer.next')}
      checked={props.offered}
      onChange={(e) => props.setOffered(e.currentTarget.checked)}
    />
  )
}

/** The text on what is saved before the shots are: a face or cartridge changed with the photo open is at once. */
export type SavedSoFar = 'photo.nothingSaved' | 'photo.onlyFaceSaved' | 'photo.noShotSaved'

/** How the marks become shots: from the button, or from the question before the photo is left. */
export interface Saving {
  /** The shots to save. */
  n: number
  /** There are some, nothing is under way, and their scale is not being set by hand. */
  ready: boolean
  /** They are on their way to the group. */
  adding: boolean
  /** The words of a button that saves them, with the marks it leaves out or the shots that lack one. */
  action: string
  /** What that confirms. */
  confirms: Setup
  /** Why it leaves a value open that the photo or the session says. */
  why: Reason | undefined
  /** The size of the holes, m, to score by while no cartridge says it. */
  hole: number | undefined
  /** What that replaces, where the group has shots or a photo. */
  warning: string | undefined
  /** The scale is a guess by a face that is not chosen yet: the button that saves asks for it first. */
  needsFace: boolean
  /** Saves them, after a question where the scale is a guess that nothing above the button confirms; `plain` where the values to confirm were not in view: it confirms none of them. */
  ask: (plain?: boolean) => void
  question: ReactElement
}

/** The words of the button that saves `n` shots in place of those of `group`, and in them the `gap`: the marks not checked, which are left out, else the shots without a mark. */
function saveWords(
  p: PhotoState,
  group: ShotGroup,
  n: number,
  t: Translate,
): Pick<Saving, 'action'> & { gap: string | undefined } {
  const unsure = p.marking.marks.filter((m) => m.look === 'unsure').length
  const missing = missingShots(p, group)
  let gap = missing > 0 ? t('score.missing', { n: missing }) : undefined
  if (unsure > 0) gap = t('photo.unchecked', { n: unsure })
  let action = t(gap ? 'photo.save' : 'photo.addShots', { n })
  if (group.shots.length > 0) action = t('photo.replaceWith', { n })
  // no line ends between the two numbers: "Save 5, 3" says something else
  if (gap) action = `${action}, ${unbroken(gap)}`
  return { action, gap }
}

/** Says what the shots of a photo replace in `group`. */
function replaced({ name, shots }: ShotGroup, hasOld: boolean | undefined, t: Translate): string | undefined {
  if (shots.length > 0) return t('photo.replaces', { n: shots.length, group: name })
  return hasOld ? t('photo.replacesPhoto', { group: name }) : undefined
}

/** The worst that makes the holes hard to find on the photo, to tell. */
export const worstOf = ({ found }: PhotoState) => found?.quality?.slice(0, 2) ?? []

const isBlurry = (p: PhotoState): boolean => worstOf(p).some((q) => q.problem === 'blur')

/** Whether the user is to say which face it is: a blurred photo may look like another one, and one of another size may fit as well or better. */
const isInDoubt = (p: PhotoState, catalog: ReturnType<typeof useFitCatalog>, hints: FaceHints): boolean =>
  isBlurry(p) || (p.isGuess && isFaceUnclear(p, catalog?.faces ?? [], hints))

/** What the sessions of `file` say of the face on the photo of `group`. */
function hintsOf(
  p: PhotoState,
  { file, session, group }: { file: ShotbookFile; session: Session; group: ShotGroup },
  catalog: ReturnType<typeof useFitCatalog>,
): FaceHints {
  const bulletIn = (s: Session, g: ShotGroup) =>
    bulletOf(findById(catalog?.cartridges ?? [], saidCartridge(s, g, file) ?? ''))
  const shotWith = (file.faces ?? []).flatMap(({ id }) => {
    const bullets = file.sessions.flatMap((s) => s.groups.filter((g) => g.faceId === id).map((g) => bulletIn(s, g)))
    const known = bullets.filter((b) => b !== undefined)
    return known.length === bullets.length ? [[id, known] as const] : []
  })
  return {
    bullet: p.hole ?? bulletIn(session, group),
    last: targetBefore(session, group)?.faceId,
    shotWith: new Map(shotWith),
  }
}

/** What saving confirms, and why it leaves a value open; without a `catalog` nothing. Where the face is `inDoubt`, neither it nor the distance that goes with it, as the user says which it is. */
function confirmsOf(
  at: Parameters<typeof whyOpen>[0],
  { inDoubt, ...seen }: Parameters<typeof confirmedWith>[1] & { inDoubt: boolean },
  suggested: Setup,
  catalog: ReturnType<typeof useFitCatalog>,
): Pick<Saving, 'confirms' | 'why'> {
  if (!catalog) return { confirms: {}, why: undefined }
  if (inDoubt && at.group.faceId === undefined) {
    const { distance, ...others } = suggested
    const known = distance !== undefined && distance === at.session.distance ? suggested : others
    return confirmsOf(at, { ...seen, faceId: undefined, inDoubt: false }, known, catalog)
  }
  return { confirms: confirmedWith(at, seen, suggested, catalog), why: whyOpen(at, seen, suggested, catalog) }
}

/** Whether the face that the scale goes by stands above the button, chosen or suggested. */
const standsAbove = (scale: PhotoState['scale'], { faceId }: ShotGroup, confirms: Setup): boolean =>
  scale?.face !== undefined && scale.face.id === (faceId ?? confirms.faceId)

const isIdle = ({ byHand, busy }: PhotoState): boolean => !byHand && busy === undefined

/** Whether the scale is a guess by a face that is still to choose. */
const isToChoose = ({ isGuess, scale }: PhotoState, isAbove: boolean): boolean =>
  isGuess && scale?.face !== undefined && !isAbove

/** What the photo shows for saving: the face, what the holes say of the bullet, and the size of the holes to score by. */
function seenOn(p: PhotoState, at: Parameters<typeof hintsOf>[1], catalog: ReturnType<typeof useFitCatalog>) {
  const inDoubt = isInDoubt(p, catalog, hintsOf(p, at, catalog))
  const faceId = p.scale && !foundNothing(p.scale) ? p.scale.face?.id : undefined
  return { faceId, bullet: sizeFound(p), inDoubt, hole: sizeRead(p, inDoubt) }
}

export function useSaving(props: {
  p: PhotoState
  session: Session
  group: ShotGroup
  /** What is suggested for the group. */
  suggested: Setup
  /** The group has a photo, which goes too. */
  hasOld?: boolean | undefined
  /** Its shots are not saved, only shown. */
  isExample?: boolean | undefined
  /** The user may want to share the photo. */
  offered: boolean
  /** The user confirmed the marks: the shots to save, and the photo when they may want to share it. */
  onConfirm: (added: SavedShots, offer?: Offer) => void
  /** The shots are on their way to `onConfirm`. */
  onAdding: (work: Promise<void>) => void
  onPickFace: (face: TargetFace) => void
  /** The question was closed without a yes. */
  onCancel: () => void
}): Saving {
  const { p, session, group, offered } = props
  const t = useText()
  const { file } = useBook()
  // the photo is made ready to keep first
  const [adding, setAdding] = useState(false)
  /** A second tap can come before the button is drawn disabled. */
  const begun = useRef(false)
  /** What a yes confirms. */
  const [asking, setAsking] = useState<Setup>()
  const catalog = useFitCatalog()
  const scale = p.scale && !foundNothing(p.scale) ? p.scale : undefined
  const now = scale && shotsOf(p.marking, scale, group)
  const { hole, ...seen } = seenOn(p, { file, session, group }, catalog)
  // while the scale is set by hand the values are not on the screen
  const known = props.isExample || p.byHand ? undefined : catalog
  const { confirms, why } = confirmsOf({ file, session, group }, seen, props.suggested, known)
  const add = async (faceConfirmed: boolean, confirmed?: Setup) => {
    if (!now) return
    const faceId = group.faceId === undefined ? seen.faceId : undefined
    // the worker, which has the photo, ends with this screen
    const picture = await p.straighten(group)
    props.onConfirm(
      // a scale that was a guess is confirmed by now
      { ...now, faceId, faceConfirmed, picture, confirmed, bullet: seen.bullet, hole },
      offered ? offerOf(p, group, file.faces) : undefined,
    )
  }
  const give = (faceConfirmed = false, confirmed?: Setup) => {
    if (begun.current) return
    begun.current = true
    setAsking(undefined)
    setAdding(true)
    props.onAdding(add(faceConfirmed, confirmed))
  }
  const differs = useTwoFaces(scale, group) !== undefined
  // a miss of this photo is one of its shots
  const n = counted(p.marking.marks).length + Math.max(0, p.marking.misses)
  const { gap, action: words } = saveWords(p, group, n, t)
  const action = props.isExample ? t('example.values') : words
  const isAbove = standsAbove(scale, group, confirms)
  return {
    n,
    action,
    confirms,
    why,
    hole,
    warning: replaced(group, props.hasOld, t),
    adding,
    ready: now !== undefined && n > 0 && isIdle(p) && !adding,
    needsFace: isToChoose(p, isAbove) && !differs && !props.isExample,
    ask: (plain = false) => {
      const confirmed = plain ? {} : confirms
      if (differs || (p.isGuess && (plain || !isAbove))) setAsking(confirmed)
      else give(p.isGuess, confirmed)
    },
    question: (
      <ScaleQuestion
        p={p}
        session={session}
        group={group}
        n={n}
        short={gap && action}
        opened={asking !== undefined}
        isLikely={!isBlurry(p)}
        onYes={() => give(true, asking)}
        onPickFace={props.onPickFace}
        onClose={() => {
          setAsking(undefined)
          props.onCancel()
        }}
      />
    ),
  }
}
