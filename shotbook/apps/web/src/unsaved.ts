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

export type Typed = Pick<Session, 'notes' | 'place' | 'conditions'>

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

export type NameOf = (n: number) => string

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
