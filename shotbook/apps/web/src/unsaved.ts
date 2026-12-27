/** A group from a photo until its shots are saved: it is on its own screen, and in no file. In memory only: after a reload there is no photo to go on with. */
import {
  findSession,
  type Group,
  newestFirst,
  newGroup,
  newId,
  newSession,
  nextDiscipline,
  type Session,
  type ShotbookFile,
  type SuggestedDiscipline,
  today,
  withField,
  withGroupSetup,
  withNextSetup,
  withSetup,
} from '@rangefoundry/session-model'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'

/** What a photo starts with: the file, the one another app shared, or the live camera. */
export type Start = File | 'shared' | 'camera'

/** A photo and the day it was taken, else today. */
export interface Dated {
  start: Start
  day: string
  /** The time on the clock of the camera, where the photo says it: "2026-08-03T14:05:09". */
  taken?: string | undefined
}

export interface Unsaved extends Dated {
  /** With the group in it; it may be in no file either. */
  session: Session
  groupId: string
  /** The session the user came from, to go back to; else they came from the list. */
  from: string | undefined
  /** The photos chosen with this one that are to be checked after it. */
  rest: readonly Dated[]
  /** How many were chosen. */
  of: number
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

/** The sessions of `day`, the one made last first. */
export const sessionsOn = (file: ShotbookFile, day: string): Session[] =>
  newestFirst(file).filter((s) => s.date === day)

type NameOf = (n: number) => string

/** Where a photo goes: `from` is the session the user came from, `into` another one to put it in. */
interface Goal extends Partial<Pick<Unsaved, 'from' | 'day' | 'taken' | 'rest' | 'of'>> {
  into?: string | undefined
  /** Those of the catalogue, once they are loaded: they say which one is no longer offered. */
  disciplines?: readonly SuggestedDiscipline[] | undefined
}

/** A new group in the session `into`, else in one of the day of its photo, else in a new one; `nameOf` names the group by its number. */
export function unsavedIn(
  file: ShotbookFile,
  start: Start,
  nameOf: NameOf,
  { from, day = today(), taken, rest = [], of = rest.length + 1, into = from, disciplines }: Goal = {},
): Unsaved {
  const session =
    (into === undefined ? undefined : findSession(file, into)) ?? sessionsOn(file, day)[0] ?? newSession(newId(), day)
  const fresh = newGroup(newId(), nameOf(session.groups.length + 1))
  const group = withSetup(fresh, { disciplineId: nextDiscipline(session, disciplines) })
  return {
    session: { ...session, groups: [...session.groups, group] },
    groupId: group.id,
    from,
    start,
    day,
    taken,
    rest,
    of,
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

/** `group` with the discipline of the session `to`; where that has none, without the one it took over from the session `from`. */
function inDisciplineOf(group: Group, to: Session, from: Session | undefined): Group {
  // shortcut: also one that is no longer offered, as only the user moves a photo into so old a session
  const disciplineId = nextDiscipline(to, [])
  if (disciplineId !== undefined) return withGroupSetup(group, { disciplineId })
  const isTakenOver = from !== undefined && group.disciplineId === nextDiscipline(from, [])
  return isTakenOver ? withSetup(group, { disciplineId }) : group
}

/** `own` with its group in `session`: it keeps what the user set for it and typed for its session, which in the file is `before`. */
export function movedTo(own: Unsaved, session: Session, nameOf: NameOf, before?: Session): Unsaved {
  const group = groupOf(own)
  if (!group) return own
  const isNamed = group.name !== nameOf(own.session.groups.length)
  const named = isNamed ? group : { ...group, name: nameOf(session.groups.length + 1) }
  const moved = inDisciplineOf(named, session, before)
  const typed = typedFor(own, before)
  const to = withTyped(session, typed)
  const inIt = (g: Group): Session => ({ ...to, groups: [...to.groups, g] })
  // what was set for it is offered to the next group there too
  return { ...own, typed, session: withNextSetup(inIt(newGroup(moved.id, moved.name)), inIt(moved)) }
}

/** Goes to the screen of an unsaved group, in place of this one with `replace`. Once that is left the group is gone, unless it was saved. */
export function useOpenUnsaved(): (next: Unsaved, how?: { replace?: boolean; ignoreBlocker?: boolean }) => void {
  const navigate = useNavigate()
  const router = useRouter()
  return (next, how) => {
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
      ...how,
    })
  }
}
