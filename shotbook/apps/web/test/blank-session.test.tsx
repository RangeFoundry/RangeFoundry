import type { AutosaveStore } from '@rangefoundry/session-file'
import { withSession } from '@rangefoundry/session-model'
import { act, renderHook, waitFor } from '@testing-library/react'
import { type ReactNode, useEffect, useEffectEvent } from 'react'
import { expect, it, vi } from 'vitest'
import { blankSession, useBlankSessions } from '../src/blank-session.ts'
import { BookProvider, useBook } from '../src/book.tsx'

const at = vi.hoisted(() => ({ path: '/sessions' }))
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useRouterState: ({ select }: { select: (s: object) => unknown }) =>
    select({ resolvedLocation: { pathname: at.path, search: {} } }),
}))

const store: AutosaveStore = {
  load: () => Promise.resolve(undefined),
  save: () => Promise.resolve(),
  changedElsewhere: () => Promise.resolve(false),
  kept: () => Promise.resolve(undefined),
  clear: () => Promise.resolve(),
}

const wrapper = ({ children }: { children: ReactNode }) => <BookProvider store={store}>{children}</BookProvider>

/** Makes a session, goes to it and leaves it; `edits`: a field of its screen says its value only as it is left. */
async function leaveNew(edits: boolean) {
  const session = blankSession('Group 1')
  const { result, rerender } = renderHook(
    ({ path }) => {
      at.path = path
      const book = useBook()
      const commit = useEffectEvent(() => {
        if (edits) book.update((f) => withSession(f, session.id, (s) => ({ ...s, place: 'Hall' })))
      })
      useEffect(() => (path.includes(session.id) ? () => commit() : undefined), [path])
      useBlankSessions()
      return book
    },
    { wrapper, initialProps: { path: '/sessions' } },
  )
  await waitFor(() => expect(result.current.ready).toBe(true))
  act(() => result.current.update((f) => ({ ...f, sessions: [session] })))
  rerender({ path: `/sessions/${session.id}` })
  rerender({ path: '/sessions' })
  return result.current.file.sessions
}

it('a session left blank goes', async () => {
  expect(await leaveNew(false)).toEqual([])
})

it('one changed in the moment it is left stays', async () => {
  expect(await leaveNew(true)).toMatchObject([{ place: 'Hall' }])
})
