/** Another target for a group with shots: a photo may have measured them by the rings of the one before, which no file says, so the user is asked. */
import { Button, Stack, Text } from '@mantine/core'
import { type TargetPhoto, useText } from '@rangefoundry/range-ui'
import {
  type Group,
  inGroup,
  measuredFaceId,
  partOf,
  placeOf,
  type Session,
  type SetupKey,
  setupKeys,
  withGroupSetup,
} from '@rangefoundry/session-model'
import { sameRings } from '@rangefoundry/session-stats'
import { type ReactElement, useMemo, useState } from 'react'
import { useTargetFaces } from './catalog.ts'
import { faceOf } from './TargetPanel.tsx'
import { Question, wrapping } from './ui.tsx'
import type { Change, ChangeKind } from './undo.tsx'

type Edit = (session: Session) => Session

/** The shots are measured again on their photo: `edit` gives the group its new face, which waits until they are saved and is dropped with the photo. */
interface Again {
  edit: Edit
  photo: Omit<TargetPhoto, 'src'>
}

const groupIn = (session: Session, id: string) => session.groups.find((g) => g.id === id)

/** What `edit` sets for the group `id`, but for its face. */
const butFace =
  (edit: Edit, id: string): Edit =>
  (session) =>
    inGroup(session, id, (g) => {
      const after = groupIn(edit(session), id) ?? g
      const isSet = (key: SetupKey) =>
        after[key] !== g[key] || after.leftOpen?.includes(key) || (key === 'ammunitionId' && after.lot !== g.lot)
      const keys = setupKeys.filter((key) => key !== 'faceId' && isSet(key))
      return withGroupSetup(g, { ...partOf(after, keys), ...placeOf(after) })
    })

/** Whether the shots of `now` may be measured by another face than `then` has. One that never had a face counts from the point of aim, on whatever face: a photo measured by rings says whose. */
function mayBeOff(now: Group, then: Group, faces: ReturnType<typeof useTargetFaces>): boolean {
  const before = measuredFaceId(now)
  if (now.shots.length === 0 || before === undefined || then.faceId === undefined || then.faceId === before)
    return false
  const [a, b] = [faceOf(before, faces), faceOf(then.faceId, faces)]
  const sizes = (f: typeof a) => JSON.stringify([f?.blackDiameter.value, f?.bulls])
  return !a || !b || !sameRings(a, b) || sizes(a) !== sizes(b)
}

/** The session and the group as the screen shows them, with what waits for {@link Again}. */
export function useAgain(stored: Session, storedGroup: Group) {
  const [again, setAgain] = useState<Again>()
  const session = useMemo(() => again?.edit(stored) ?? stored, [again, stored])
  return { again, setAgain, session, group: groupIn(session, storedGroup.id) ?? storedGroup }
}

/** `change` for what a group is shot with, which asks before the shots get a face that they may not be measured by. */
export function useFaceChange(props: {
  session: Session
  group: Group
  change: Change<Session>
  /** Says what was done, which Undo does not take back. */
  say: (text: string) => void
  /** A new photo is open, whose marks take the place of the shots. */
  isOpen: boolean
  again: Again | undefined
  setAgain: (again: Again) => void
  /** The photo of the group. */
  photo: (Again['photo'] & { picture: ArrayBuffer }) | undefined
  /** Opens it to check. */
  onPhoto: (file: File) => void
}): { changeSetup: Change<Session>; question: ReactElement } {
  const { session, group, change, isOpen, again, setAgain, photo } = props
  const t = useText()
  const faces = useTargetFaces()
  const [asked, setAsked] = useState<{ edit: Edit; kind: ChangeKind | undefined; faceId: string | undefined }>()
  // apart from `asked`, whose words stay while the question closes
  const [asking, setAsking] = useState(false)
  const close = () => setAsking(false)
  /** Its shots wait for Save with the face `faceId`. */
  const waitWith = (faceId: string | undefined, on: Again['photo']) =>
    setAgain({ edit: (s) => inGroup(s, group.id, (g) => withGroupSetup(g, { faceId })), photo: on })
  const changeSetup: Change<Session> = (edit, kind) => {
    const then = groupIn(edit(session), group.id)
    if (again) {
      change(butFace(edit, group.id), kind)
      if (then?.faceId === group.faceId) return
      waitWith(then?.faceId, again.photo)
      if (kind?.done) props.say(kind.done.text)
      return
    }
    if (!then || !mayBeOff(group, then, faces)) return change(edit, kind)
    setAsked({ edit, kind, faceId: then.faceId })
    setAsking(true)
  }
  const face = faceOf(asked?.faceId, faces)?.name ?? ''
  const keep = () => {
    close()
    if (asked) change(asked.edit, asked.kind)
  }
  const measure = () => {
    close()
    if (!asked || !photo) return
    change(butFace(asked.edit, group.id))
    waitWith(asked.faceId, photo)
    props.onPhoto(new File([photo.picture], 'photo.jpg', { type: 'image/jpeg' }))
  }
  const text = [t('photo.again', { face }), ...(photo ? [] : [t('photo.again.none')])].join(' ')
  return {
    changeSetup,
    question: (
      <Question
        opened={asking}
        onClose={close}
        title={t(isOpen ? 'photo.changeFace.title' : 'photo.again.title')}
        closeButtonProps={{ 'aria-label': t('close') }}
        text={<Text>{isOpen ? t('photo.changeFace', { face }) : text}</Text>}
      >
        <Stack gap="xs" w="100%">
          {!isOpen && photo && (
            <Button {...wrapping} onClick={measure}>
              {t('photo.again.action')}
            </Button>
          )}
          <Button {...wrapping} variant="default" onClick={keep}>
            {t(isOpen ? 'photo.changeFace.action' : 'photo.again.keep')}
          </Button>
          <Button variant="default" onClick={close}>
            {t('cancel')}
          </Button>
        </Stack>
      </Question>
    ),
  }
}
