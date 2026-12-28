/** The sheet that moves a group to another session, with its photo and all else; loaded once it opens. */
import { Alert, Stack, Text } from '@mantine/core'
import { Sheet, sessionLabel, useText } from '@rangefoundry/range-ui'
import { findSession, type Group, newestFirst, newId, newSession, type Session } from '@rangefoundry/session-model'
import { useBlocker, useNavigate } from '@tanstack/react-router'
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

const focus = (e: HTMLElement | null) => e?.focus()

export function MoveGroup({ session, group, opened, onClose }: MoveGroupProps): ReactElement {
  const t = useText()
  const { file, fileNow, update } = useBook()
  const { display } = useSettings()
  const navigate = useNavigate()
  const [state, setState] = useState<'moving' | 'failed'>()
  const isMoving = state === 'moving'
  // until the move is done or refused nothing else changes the group: its photo is copied for the shots it has now
  useBlocker({ disabled: !isMoving, shouldBlockFn: () => true, enableBeforeUnload: false })
  const onPick = async (picked: Session | undefined) => {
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
    let photo: Awaited<ReturnType<typeof movePhoto>>
    try {
      photo = await movePhoto(session.id, groupNow, { sessionId: to.id, groupId: move.newId })
      if (!photo) return setState('failed')
      if (!movedIn(fileNow(), move)) throw new Error('the group or the other session is gone')
      // first away from the group, so that its screen does not say it was not found; the sheet goes with it
      await navigate({ to: '/sessions/$sessionId', params: { sessionId: session.id }, ignoreBlocker: true })
    } catch (e) {
      console.error(e)
      photo?.flip()
      return setState('failed')
    }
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
    <Sheet
      title={t('group.move.title', { group: group.name || t('group.unnamed') })}
      opened={opened}
      onClose={() => !isMoving && onClose()}
      withCloseButton={!isMoving}
    >
      <Stack gap="sm">
        {state === 'failed' && (
          <Alert color="red" variant="outline" p="xs" role="alert">
            {t('group.notMoved')}
          </Alert>
        )}
        {isMoving ? (
          // the button that had the focus is gone
          <Text ref={focus} tabIndex={-1} role="status" pb="md">
            {t('group.moving')}
          </Text>
        ) : (
          <SessionChoices
            sessions={newestFirst(file).filter((s) => s.id !== session.id)}
            onPick={(picked) => void onPick(picked)}
          />
        )}
      </Stack>
    </Sheet>
  )
}
