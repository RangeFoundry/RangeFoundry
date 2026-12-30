/** A group from a photo until its shots are saved: it is on its own screen, and in no file. In memory only: after a reload there is no photo to go on with. */
import {
  findSession,
  type Group,
  newestFirst,
  newGroup,
  newId,
  newSession,
  nextDiscipline,
  placeOf,
  type Session,
  type Setup,
  type ShotbookFile,
  type SuggestedDiscipline,
  today,
  withNextSetup,
  withSetup,
  withSetupAt,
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

/** One of several photos chosen together. */
export interface BatchPhoto extends Dated {
  /** Where its shots are, once they are saved. */
  saved?: { sessionId: string; groupId: string }
  isSkipped?: boolean
}

/** Several photos chosen together, each for a group of its own. In memory only, until the user goes to a screen of none of them. */
export interface Batch {
  photos: readonly BatchPhoto[]
  /** What the user said for all of them, for those not saved yet. */
  setup: Setup
  /** The user has answered the one question for all of them, or closed it. */
  isAsked: boolean
  /** The session the user came from. */
  from: string | undefined
  /** The place of the photo the user wants to see next. */
  next?: number | undefined
}

export interface Unsaved extends Dated {
  /** With the group in it; it may be in no file either. */
  session: Session
  groupId: string
  /** The session the user came from, to go back to; else they came from the list. */
  from: string | undefined
  /** The place of its photo among several chosen together. */
  at?: number | undefined
  /** The user set something for the group or its session, which leaving loses. */
  isChanged: boolean
  /** The example target of the first screen: it stays in memory, and leaving it loses nothing. */
  isExample?: boolean
}

let unsaved: Unsaved | undefined
let batch: Batch | undefined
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

export const setBatch = (next: Batch | undefined): void => {
  batch = next
  for (const tell of watching) tell()
}
export const batchNow = (): Batch | undefined => batch
export const useBatch = (): Batch | undefined => useSyncExternalStore(watch, () => batch)

/** The sessions of `day`, the one made last first. */
export const sessionsOn = (file: ShotbookFile, day: string): Session[] =>
  newestFirst(file).filter((s) => s.date === day)

/** That to put a group in from outside: one of a test takes only what the user adds to it there. */
export const sessionFor = (file: ShotbookFile, day: string): Session | undefined =>
  sessionsOn(file, day).find((s) => s.test === undefined)

export type NameOf = (n: number) => string

/** Where a photo goes: `from` is the session the user came from, `into` another one to put it in. */
interface Goal extends Partial<Pick<Unsaved, 'from' | 'day' | 'taken' | 'at'>> {
  into?: string | undefined
  /** What it is shot with, as far as the user has said so for several photos; the discipline only in a session without targets, as it holds for all of them. */
  setup?: Setup | undefined
  /** Those of the catalogue, once they are loaded: they say which one is no longer offered. */
  disciplines?: readonly SuggestedDiscipline[] | undefined
}

/** A new group in the session `into`, else in one of the day of its photo, else in a new one; `nameOf` names the group by its number. */
export function unsavedIn(
  file: ShotbookFile,
  start: Start,
  nameOf: NameOf,
  { from, day = today(), taken, at, into = from, setup = {}, disciplines }: Goal = {},
): Unsaved {
  const session =
    (into === undefined ? undefined : findSession(file, into)) ?? sessionFor(file, day) ?? newSession(newId(), day)
  const ofSession = nextDiscipline(session, disciplines)
  const group = withSetup(newGroup(newId(), nameOf(session.groups.length + 1)), {
    disciplineId: ofSession,
    ...placeOf(session),
  })
  const withIt = { ...session, groups: [...session.groups, group] }
  const { disciplineId, ...others } = setup
  const isFree = ofSession === undefined && session.groups.length === 0
  const said = isFree && disciplineId !== undefined ? setup : others
  return {
    session: withNextSetup(withIt, withSetupAt(withIt, group.id, said)),
    groupId: group.id,
    from,
    start,
    day,
    taken,
    at,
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
      if (toLocation.pathname.split('/').includes(groupId)) return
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

/** Starts with several `photos`, until the user goes to a screen that is of none of them; the first is to be opened then. */
export function useStartBatch(): (photos: readonly Dated[], from: string | undefined, setup: Setup) => void {
  const router = useRouter()
  return (photos, from, setup) => {
    setBatch({ photos, from, setup, isAsked: false })
    const stop = router.subscribe('onRendered', ({ toLocation: { pathname } }) => {
      const ids = [unsaved?.groupId, ...(batch?.photos.map((p) => p.saved?.groupId) ?? [])]
      if (ids.some((id) => id !== undefined && pathname.includes(id))) return
      stop()
      setBatch(undefined)
    })
  }
}
