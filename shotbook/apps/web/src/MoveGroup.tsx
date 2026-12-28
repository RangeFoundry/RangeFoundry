/** The sheet that moves a group to another session, with its photo and all else; loaded once it opens. */
import { Alert, Stack } from '@mantine/core'
import { Sheet, sessionLabel, useText } from '@rangefoundry/range-ui'
import { findSession, type Group, newestFirst, newId, newSession, type Session } from '@rangefoundry/session-model'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { type Move, movedIn, withMoved } from './move-group.ts'
import { movePhoto } from './photos.ts'
import { SessionChoices } from './SessionPicker.tsx'
import { useSettings } from './settings.tsx'

export interface MoveGroupProps {
  session: Session
  group: Group
  opened: boolean
  onClose: () => void
}

export function MoveGroup({ session, group, opened, onClose }: MoveGroupProps): ReactElement {
  const t = useText()
  const { file, fileNow, update } = useBook()
  const { display } = useSettings()
  const navigate = useNavigate()
  const [state, setState] = useState<'moving' | 'failed'>()
  const onPick = async (picked: Session | undefined) => {
    if (state === 'moving') return
    setState('moving')
    const to = picked ?? newSession(newId(), session.date)
    const move: Move = {
      from: session.id,
      groupId: group.id,
      to,
      isNew: !picked,
      newId: to.groups.some((g) => g.id === group.id) ? newId() : group.id,
      nameOf: (n) => t('group.defaultName', { n }),
    }
    const groupNow = () => findSession(fileNow(), session.id)?.groups.find((g) => g.id === group.id)
    const photo = await movePhoto(session.id, groupNow, { sessionId: to.id, groupId: move.newId })
    if (!photo) return setState('failed')
    onClose()
    // the sheet can be closed while it waits: then the group or the other session may be gone by now
    if (!movedIn(fileNow(), move)) {
      setState(undefined)
      return photo.flip()
    }
    // first away from the group, so that its screen does not say it was not found
    await navigate({ to: '/sessions/$sessionId', params: { sessionId: session.id }, ignoreBlocker: true })
    update((f) => withMoved(f, move), {
      text: t('group.moved', { session: picked ? sessionLabel(picked, display.language) : t('sessions.new') }),
      action: t('undo.move'),
      focus: focusTitle,
      flip: photo.flip,
    })
    photo.moved()
    focusTitle()
  }
  return (
    <Sheet title={t('group.move.title', { group: group.name || t('group.unnamed') })} opened={opened} onClose={onClose}>
      <Stack gap="sm">
        {state === 'failed' && (
          <Alert color="red" variant="outline" p="xs" role="alert">
            {t('group.notMoved')}
          </Alert>
        )}
        <SessionChoices
          sessions={newestFirst(file).filter((s) => s.id !== session.id)}
          onPick={(picked) => void onPick(picked)}
          disabled={state === 'moving'}
        />
      </Stack>
    </Sheet>
  )
}
