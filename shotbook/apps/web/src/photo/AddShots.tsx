/** The last step of a photo: what the user has to know, and to answer, before its shots are saved. */
import { ActionIcon, Alert, Button, Checkbox, Group, Stack, Text } from '@mantine/core'
import { correctionsOf, counted, foundNothing, type PhotoShots, shotsOf, shownOf } from '@rangefoundry/photo-marks'
import { marksOf, type Offer } from '@rangefoundry/photo-sharing'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { LineIcon, Sheet, unbroken, useText } from '@rangefoundry/range-ui'
import type { OwnFace, Session, Setup, Group as ShotGroup } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useRef, useState } from 'react'
import { version as appVersion } from '../../package.json'
import { useBook } from '../book.tsx'
import { sameAsBefore } from '../photo-suggestions.ts'
import { useSetupText } from '../setup-text.ts'
import { offersSharing } from '../share/index.ts'
import { FaceList, scaleText, TakeFace, useTwoFaces } from './Faces.tsx'
import { sizeFound } from './HoleSize.tsx'
import { missingShots } from './ShotCount.tsx'
import type { PhotoState } from './use-photo.ts'

/** The marks past the edge of the paper or on writing off the rings, which are no shots on the target, or a miss. */
export function LeftOut({ p }: { p: PhotoState }): ReactElement | null {
  const t = useText()
  const n = p.marking.beside.length
  if (n === 0) return null
  return (
    <Group gap="xs">
      <Text size="sm">{t('photo.leftOut', { n })}</Text>
      <Button variant="default" onClick={() => p.edit({ do: 'show-beside' })}>
        {t('photo.showLeftOut')}
      </Button>
    </Group>
  )
}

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

/** Saves the shots, in place of those the group has: the page says so above them. */
export function SaveShots(props: {
  saving: Saving
  /** What is missing before they can be saved, and the way to it. */
  needs: ReactNode
  /** The group has a photo, which goes too. */
  hasOld: boolean
  onKeep: () => void
  /** None without a photo to check after this one. */
  onSkip: (() => void) | undefined
  onLeave: () => void
}): ReactElement {
  const { n, ready, action, warning, ask } = props.saving
  const t = useText()
  return (
    <Group className="action-bar photo-check-bar" gap="xs">
      {props.needs}
      <Button className="photo-check-save" flex={3} disabled={!ready} onClick={ask}>
        {n === 0 ? t('photo.addNone') : action}
      </Button>
      {props.onSkip && (
        <Button className="photo-skip" flex={2} variant="default" onClick={props.onSkip}>
          {t('photo.batch.skip')}
        </Button>
      )}
      {warning ? (
        <Button flex={2} variant="default" onClick={props.onKeep}>
          {t(props.hasOld ? 'photo.keepOld' : 'photo.keepOldShots')}
        </Button>
      ) : (
        <ActionIcon variant="default" aria-label={t('cancel')} onClick={props.onLeave}>
          <LineIcon path="M5 5l14 14M19 5L5 19" size={22} />
        </ActionIcon>
      )}
    </Group>
  )
}

/** The shots to save, what the user has confirmed with them as it was for the target before, and the bullet, m, that their holes clearly speak for. */
export type SavedShots = PhotoShots & { same?: Setup | undefined; bullet?: number | undefined }

/** The one question before shots are saved by a scale that is a guess, by another face than the group's, or on the same target as before. */
function ScaleQuestion(props: {
  p: PhotoState
  session: Session
  group: ShotGroup
  /** The shots to save. */
  n: number
  /** The words of the button that asked, where a yes leaves marks out or shots lack one. */
  short: string | undefined
  /** What a yes confirms with the face, as it was for the target before. */
  same: Setup | undefined
  opened: boolean
  onYes: (same?: Setup) => void
  onPickFace: (face: TargetFace) => void
  onClose: () => void
}): ReactElement {
  const { p, session, group, n, short, same, opened, onYes, onPickFace, onClose } = props
  const t = useText()
  const textOf = useSetupText()
  const faces = useTwoFaces(p.scale, group)
  const face = p.scale?.face
  const pick = (picked: TargetFace) => {
    onClose()
    onPickFace(picked)
  }
  let title = face ? t('photo.ask.face', { face: face.name }) : t('photo.ask.scale')
  if (same) title = t('photo.ask.same', { what: textOf(same) })
  if (faces) title = t('photo.looksFace', { face: faces.shown.name })
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <Stack gap="sm" pb="md">
        <Text>
          {scaleText(p.scale, t)} {t('photo.ask.size')}
        </Text>
        {short && <Text fw={700}>{short}</Text>}
        {faces ? (
          <TakeFace p={p} faces={faces} onPick={onPickFace} onDone={onClose} />
        ) : (
          <Button onClick={() => onYes(same)}>
            {group.shots.length > 0 ? t('photo.yesReplace', { n: group.shots.length }) : t('photo.yesAdd', { n })}
          </Button>
        )}
        {same && (
          <Button variant="default" onClick={() => onYes()}>
            {t('photo.onlyFace')}
          </Button>
        )}
        {!faces && (same || p.scale?.alternatives) && (
          <FaceList
            p={p}
            session={session}
            group={group}
            title={t('photo.faces.other')}
            faces={p.scale?.alternatives ?? []}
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
  /** There are some, and nothing is under way. */
  ready: boolean
  /** They are on their way to the group. */
  adding: boolean
  /** The words of the button that saves them, with the marks it leaves out or the shots that lack one. */
  action: string
  /** What that replaces, where the group has shots or a photo. */
  warning: string | undefined
  /** Saves them, after a question where the face or the scale is a guess, or the target is the same as before. */
  ask: () => void
  question: ReactElement
}

/** The words of the button that saves `n` shots in place of those of `group`, and in them the `gap`: the marks not checked, which are left out, else the shots without a mark. */
function saveWords(
  p: PhotoState,
  group: ShotGroup,
  n: number,
  t: Translate,
): { action: string; gap: string | undefined } {
  const unsure = p.marking.marks.filter((m) => m.look === 'unsure').length
  const missing = missingShots(p, group)
  let gap = missing > 0 ? t('score.missing', { n: missing }) : undefined
  if (unsure > 0) gap = t('photo.unchecked', { n: unsure })
  let action = t(gap ? 'photo.save' : 'photo.addShots', { n })
  if (group.shots.length > 0) action = t('photo.replaceWith', { n })
  // no line ends between the two numbers: "Save 5, 3" says something else
  return { action: gap ? `${action}, ${unbroken(gap)}` : action, gap }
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
  const [asking, setAsking] = useState(false)
  const scale = p.scale && !foundNothing(p.scale) ? p.scale : undefined
  const now = scale && shotsOf(p.marking, scale, group)
  const seenId = scale?.face?.id
  const same = seenId === undefined ? undefined : sameAsBefore(session, group, seenId, props.suggested)
  const add = async (faceConfirmed: boolean, confirmed?: Setup) => {
    if (!now) return
    const faceId = group.faceId === undefined ? scale?.face?.id : undefined
    // the worker, which has the photo, ends with this screen
    const picture = await p.straighten(group)
    props.onConfirm(
      // a scale that was a guess is confirmed by now
      { ...now, faceId, faceConfirmed, picture, same: confirmed, bullet: sizeFound(p) },
      offered ? offerOf(p, group, file.faces) : undefined,
    )
  }
  const give = (faceConfirmed = false, confirmed?: Setup) => {
    if (begun.current) return
    begun.current = true
    setAsking(false)
    setAdding(true)
    props.onAdding(add(faceConfirmed, confirmed))
  }
  const differs = useTwoFaces(scale, group) !== undefined
  // a miss of this photo is one of its shots
  const n = counted(p.marking.marks).length + Math.max(0, p.marking.misses)
  const old = group.shots.length
  const { action: toSave, gap } = saveWords(p, group, n, t)
  const action = props.isExample ? t('example.values') : toSave
  let warning = props.hasOld ? t('photo.replacesPhoto', { group: group.name }) : undefined
  if (old > 0) warning = t('photo.replaces', { n: old, group: group.name })
  return {
    n,
    action,
    warning,
    adding,
    ready: now !== undefined && n > 0 && p.busy === undefined && !adding,
    ask: () => {
      if (differs || p.isGuess || same) setAsking(true)
      else give()
    },
    question: (
      <ScaleQuestion
        p={p}
        session={session}
        group={group}
        n={n}
        short={differs ? undefined : gap && action}
        same={same}
        opened={asking}
        onYes={(confirmed) => give(true, confirmed)}
        onPickFace={props.onPickFace}
        onClose={() => {
          setAsking(false)
          props.onCancel()
        }}
      />
    ),
  }
}
