/** The address of a group. */
import { findSession } from '@rangefoundry/session-model'
import { createFileRoute, Navigate } from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { comesBack } from '../blank-session.ts'
import { useBook } from '../book.tsx'
import { GroupScreen } from '../GroupScreen.tsx'
import { useUnsaved } from '../unsaved.ts'

export const Route = createFileRoute('/sessions/$sessionId/groups/$groupId')({
  component: GroupRoute,
  /** `photo=shared`: open the photo another app shared. */
  validateSearch: ({ photo }: Record<string, unknown>): { photo?: 'shared' } => (photo === 'shared' ? { photo } : {}),
})

function GroupRoute(): ReactElement | null {
  const { sessionId, groupId } = Route.useParams()
  const book = useBook()
  const unsaved = useUnsaved()
  const own = unsaved?.groupId === groupId ? unsaved : undefined
  const session = own?.session ?? findSession(book.file, sessionId)
  const group = session?.groups.find((g) => g.id === groupId)
  // a moment, on Back to a session left blank
  if (!session && comesBack(sessionId, book)) return null
  // a moment, on the way from the example to a photo of one's own
  if (!group && unsaved) return null
  // as after a reload, which an unsaved group does not outlast
  if (!session || !group) return <Navigate to="/sessions" replace />
  // a key: another group starts with nothing selected or typed
  return <GroupScreen key={groupId} session={session} group={group} own={own} />
}
