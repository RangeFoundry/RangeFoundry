/** A group from a photo until its shots are saved: it is on its own screen, and in no file. In memory only: after a reload there is no photo to go on with. */
import {
  findSession,
  type Group,
  newestFirst,
  newGroup,
  newId,
  newSession,
  type Session,
  type ShotbookFile,
  today,
  withField,
  withNextSetup,
} from '@rangefoundry/session-model'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'

/** What a photo starts with: the file, the one another app shared, or the live camera. */
export type Start = File | 'shared' | 'camera'

export interface Unsaved {
  /** With the group in it; it may be in no file either. */
  session: Session
  groupId: string
  /** The session the user came from, to go back to; else they came from the list. */
  from: string | undefined
  start: Start
  /** The user set something for the group or its session, which leaving loses. */
  isChanged: boolean
  /** What was typed for the session it was in before, also where this one has a value of its own. */
  typed?: Typed
}

type Typed = Pick<Session, 'notes' | 'place' | 'conditions'>

let unsaved: Unsaved | undefined
const watching = new Set<() => void>()
const watch = (tell: () => void) => {
  watching.add(tell)
  return () => watching.delete(tell)
}

export const setUnsaved = (next: Unsaved | undefined): void => {
  unsaved = next
  for (const tell of watching) tell()
}
/** The unsaved group as it is now, for work that began before its last change. */
export const unsavedNow = (): Unsaved | undefined => unsaved
export const useUnsaved = (): Unsaved | undefined => useSyncExternalStore(watch, () => unsaved)

/** The sessions of today, the one made last first. */
export const sessionsToday = (file: ShotbookFile): Session[] => newestFirst(file).filter((s) => s.date === today())

type NameOf = (n: number) => string

/** A new group in the session `from`, else in today's, else in a new one; `nameOf` names the group by its number. */
export function unsavedIn(file: ShotbookFile, start: Start, nameOf: NameOf, from?: string): Unsaved {
  const session =
    (from === undefined ? undefined : findSession(file, from)) ?? sessionsToday(file)[0] ?? newSession(newId())
  const group = newGroup(newId(), nameOf(session.groups.length + 1))
  return {
    session: { ...session, groups: [...session.groups, group] },
    groupId: group.id,
    from,
    start,
    isChanged: false,
  }
}

export const groupOf = ({ session, groupId }: Unsaved): Group | undefined =>
  session.groups.find((g) => g.id === groupId)

const valueIn = (all: object, key: string): unknown => Object.entries(all).find(([k]) => k === key)?.[1]

/** What the user typed for the session of `own`, which in the file is `before`; of a longer note only what is new, and nothing they took out again. */
function typedFor({ session, typed = {} }: Unsaved, before: Partial<Session> = {}): Typed {
  const { notes = '', place, conditions = {} } = session
  const { notes: old = '' } = before
  // as the group found the session: what is as it was then nobody touched here
  const foundPlace = before.place ?? typed.place
  const found = { ...typed.conditions, ...before.conditions }
  const isAsFound = ([key]: [string, unknown]) => valueIn(conditions, key) === valueIn(found, key)
  return {
    ...withField(typed, 'place', place === foundPlace ? typed.place : place),
    notes: (notes.startsWith(old) ? notes.slice(old.length) : notes).trim(),
    conditions: Object.fromEntries([
      ...Object.entries(typed.conditions ?? {}).filter(isAsFound),
      ...Object.entries(conditions).filter((entry) => !isAsFound(entry)),
    ]),
  }
}

/** `session` with `typed` where it says nothing, and the typed note under its own. */
function withTyped(session: Session, typed: Typed): Session {
  const conditions = { ...typed.conditions, ...session.conditions }
  const notes = [session.notes, typed.notes].filter(Boolean).join('\n')
  const placed = withField(withField(session, 'notes', notes), 'place', session.place ?? typed.place)
  return withField(placed, 'conditions', Object.keys(conditions).length > 0 ? conditions : undefined)
}

/** `own` with its group in `session`: it keeps what the user set for it and typed for its session, which in the file is `before`. */
export function movedTo(own: Unsaved, session: Session, nameOf: NameOf, before?: Session): Unsaved {
  const group = groupOf(own)
  if (!group) return own
  const isNamed = group.name !== nameOf(own.session.groups.length)
  const moved = isNamed ? group : { ...group, name: nameOf(session.groups.length + 1) }
  const typed = typedFor(own, before)
  const to = withTyped(session, typed)
  const inIt = (g: Group): Session => ({ ...to, groups: [...to.groups, g] })
  // what was set for it is offered to the next group there too
  return { ...own, typed, session: withNextSetup(inIt(newGroup(moved.id, moved.name)), inIt(moved)) }
}

/** Goes to the screen of an unsaved group, in place of this one with `replace`. Once that is left the group is gone, unless it was saved. */
export function useOpenUnsaved(replace = false): (next: Unsaved) => void {
  const navigate = useNavigate()
  const router = useRouter()
  return (next) => {
    const { groupId } = next
    setUnsaved(next)
    const stop = router.subscribe('onRendered', ({ toLocation }) => {
      // another session for it only changes the address
      if (toLocation.pathname.includes(groupId)) return
      stop()
      if (unsaved?.groupId === groupId) setUnsaved(undefined)
    })
    void navigate({
      to: '/sessions/$sessionId/groups/$groupId',
      params: { sessionId: next.session.id, groupId },
      replace,
    })
  }
}
