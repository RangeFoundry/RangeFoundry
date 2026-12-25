/** The address of a group. */
import { findSession } from '@rangefoundry/session-model'
import { createFileRoute, Navigate } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { useBook } from '../book.tsx'
import { GroupScreen } from '../GroupScreen.tsx'
import { useUnsaved } from '../unsaved.ts'

export const Route = createFileRoute('/sessions/$sessionId/groups/$groupId')({
  component: GroupRoute,
  /** `photo=shared`: open the photo another app shared. */
  validateSearch: ({ photo }: Record<string, unknown>): { photo?: 'shared' } => (photo === 'shared' ? { photo } : {}),
})

function GroupRoute(): ReactElement {
  const { sessionId, groupId } = Route.useParams()
  const { file } = useBook()
  const unsaved = useUnsaved()
  const own = unsaved?.groupId === groupId ? unsaved : undefined
  const session = own?.session ?? findSession(file, sessionId)
  const group = session?.groups.find((g) => g.id === groupId)
  // as after a reload, which an unsaved group does not outlast
  if (!session || !group) return <Navigate to="/sessions" replace />
  // a key: another group starts with nothing selected or typed
  return <GroupScreen key={groupId} session={session} group={group} own={own} />
}
