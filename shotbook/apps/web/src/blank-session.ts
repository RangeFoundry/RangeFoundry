/** Sessions made with Start without a photo: one that is left with nothing in it goes again without a word, and is there again when Back or Forward returns to it. */
import { findSession, newGroup, newId, newSession, type Session } from '@rangefoundry/session-model'
import { useRouterState } from '@tanstack/react-router'
import { useEffect, useEffectEvent } from 'react'
import { type Book, useBook } from './book.tsx'

/** The sessions made since the app started, as they were then, by id: of any other, nobody knows whether its date was picked. */
const made = new Map<string, Session>()

/** Those taken away again, by id, each with the number of the list it was in. */
const gone = new Map<string, { session: Session; list: number }>()

/** A session of today to put in the file, with a first group of this name. */
export function blankSession(groupName: string): Session {
  const session = { ...newSession(newId()), groups: [newGroup(newId(), groupName)] }
  made.set(session.id, session)
  return session
}

/** Whether `session` was made here and holds nothing the user set: no field but those a new one has, no group but the first as it was, and its first date. */
function isBlank(session: Session): boolean {
  const { id, date, groups, ...set } = session
  const first = made.get(id)
  return first?.date === date && groups.every((g) => first.groups.includes(g)) && Object.keys(set).length === 0
}

/** Whether the session of this id is put back once the user is at it: a change ends the Undo on offer, such as for a session just deleted, and another file has its own sessions. */
export const comesBack = (id: string, { list, notice }: Pick<Book, 'list' | 'notice'>): boolean =>
  !notice && gone.get(id)?.list === list

/** The session the user is at: on its screen, or on that of a group. */
const sessionAt = (path: string) => /^\/sessions\/([^/]+)/.exec(path)?.[1]

/** Takes a blank session out of the file when the user leaves it for another place in the app. */
export function useBlankSessions(): void {
  const { file, list, update, notice } = useBook()
  const at = useRouterState({
    // once the next screen is there: this one would say that its session was not found
    select: ({ resolvedLocation: l }) => l && sessionAt(l.pathname),
  })
  const arrive = useEffectEvent((id: string) => {
    const back = gone.get(id)
    if (!back || !comesBack(id, { list, notice })) return
    gone.delete(id)
    update((f) => (findSession(f, id) ? f : { ...f, sessions: [...f.sessions, back.session] }))
  })
  const leave = useEffectEvent((id: string) => {
    const session = findSession(file, id)
    // a change ends the Undo on offer, such as for the group just deleted from it
    if (!session || !isBlank(session) || notice) return
    gone.set(id, { session, list })
    // this very session: one changed since stays
    update((f) => ({ ...f, sessions: f.sessions.filter((s) => s !== session) }))
  })
  useEffect(() => {
    if (at !== undefined) arrive(at)
    return () => {
      if (at !== undefined) leave(at)
    }
  }, [at])
}
