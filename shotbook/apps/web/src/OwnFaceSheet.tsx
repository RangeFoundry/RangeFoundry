/** Entering, editing and deleting a target face of the user's own. */
import { Button, Group, Text } from '@mantine/core'
import { OwnFaceForm, Sheet, useText } from '@rangefoundry/range-ui'
import { newId, type OwnFace, ownFaces, sameSizes, withOwnFace, withoutOwnFace } from '@rangefoundry/session-model'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { useSettings } from './settings.tsx'
import { Confirm } from './ui.tsx'

/** The sheet for a new face, or to change `face`; `onSaved` gets the face as it is kept. */
export function OwnFaceSheet(props: {
  opened: boolean
  onClose: () => void
  face?: OwnFace
  onSaved: (face: OwnFace) => void
}): ReactElement {
  const { opened, onClose, face, onSaved } = props
  const t = useText()
  const { update } = useBook()
  const { display } = useSettings()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState(false)
  const close = () => {
    setTyped(false)
    onClose()
  }
  return (
    <>
      <Sheet
        title={t(face ? 'face.edit' : 'face.add')}
        opened={opened}
        onClose={() => (typed ? setAsking(true) : close())}
        closeOnEscape={!asking}
        width="48rem"
        // one tap beside it is soon done, and no wish to stop
        closeOnClickOutside={false}
      >
        <OwnFaceForm
          display={display}
          face={face}
          onTyped={() => setTyped(true)}
          onSave={(sizes) => {
            // a new name alone changes no score: the target stays the same
            const saved = { ...sizes, id: face && sameSizes(face, sizes) ? face.id : newId() }
            update((f) => withOwnFace(f, saved, face?.id))
            close()
            onSaved(saved)
          }}
        />
      </Sheet>
      <Confirm
        opened={asking}
        title={t('face.discard.title')}
        text={t('face.discard')}
        action={t('velocities.discard.action')}
        onConfirm={close}
        onClose={() => setAsking(false)}
      />
    </>
  )
}

/** Below the record of the user's own face `id`: where it is kept, and the buttons to change it. */
export function OwnFaceActions({ id }: { id: string }): ReactElement {
  const t = useText()
  const { file, update } = useBook()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const face = ownFaces(file).find((f) => f.id === id)
  return (
    <>
      <Text mb="md">{t('face.kept')}</Text>
      <Group gap="xs">
        <Button className="words-wrap" variant="default" onClick={() => setEditing(true)}>
          {t('face.edit')}
        </Button>
        <Button className="words-wrap" variant="default" color="red" onClick={() => setDeleting(true)}>
          {t('delete')}
        </Button>
      </Group>
      {face && (
        <OwnFaceSheet
          opened={editing}
          onClose={() => setEditing(false)}
          face={face}
          onSaved={(next) =>
            void navigate({ to: '/library/faces/$faceId', params: { faceId: next.id }, replace: true })
          }
        />
      )}
      <Confirm
        opened={deleting}
        title={t('face.delete.title')}
        subject={face?.name ?? ''}
        text={t('face.delete.text')}
        action={t('delete')}
        onConfirm={() => {
          update((f) => withoutOwnFace(f, id))
          void navigate({ to: '/library', search: { kind: 'faces' }, replace: true })
        }}
        onClose={() => setDeleting(false)}
      />
    </>
  )
}
