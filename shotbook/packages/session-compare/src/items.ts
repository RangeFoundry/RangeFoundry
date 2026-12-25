/** The groups and sessions to pick from, and the values of a pick. */
import type { Group, Session, ShotbookFile } from '@rangefoundry/session-model'
import {
  type Faces,
  faceOf,
  type GroupStats,
  groupStats,
  groupSummary,
  type Summary,
  sessionStats,
  sessionSummary,
} from '@rangefoundry/session-stats'

export type CompareKind = 'groups' | 'sessions'

/** The names of the compared, in the order they were picked; no more can be. */
export const letters: readonly string[] = ['A', 'B', 'C', 'D']

/** A group with its session, or a session with all its groups. */
export interface CompareItem {
  id: string
  session: Session
  /** The group itself; none for a session. */
  group?: Group
  groups: readonly Group[]
}

/** What can be picked, the newest session first. */
export function itemsOf(file: ShotbookFile, kind: CompareKind): CompareItem[] {
  const sessions = file.sessions.toSorted((a, b) => b.date.localeCompare(a.date))
  if (kind === 'sessions') return sessions.map((session) => ({ id: session.id, session, groups: session.groups }))
  return sessions.flatMap((session) =>
    session.groups.map((group) => ({ id: `${session.id}/${group.id}`, session, group, groups: [group] })),
  )
}

/** The picks that are still there, in their order; the first four. */
export function chosenOf(items: readonly CompareItem[], pick: readonly string[]): CompareItem[] {
  const byId = new Map(items.map((i) => [i.id, i]))
  return pick.flatMap((id) => byId.get(id) ?? []).slice(0, letters.length)
}

/** The statistics of `group`, on those of `faces` with several bulls each shot from its own, without the sighting shots. */
export const groupStatsOf = (group: Group, faces: Faces | undefined): GroupStats =>
  groupStats(group, undefined, faceOf(group, faces))

/** The values to compare of `item`, its shots counted as in {@link groupStatsOf}, with its ring score where the caller has one. */
export function summaryOf(
  { session, group }: CompareItem,
  faces: Faces | undefined,
  score?: Pick<Summary, 'score' | 'scoreTenths' | 'countsTenths'>,
): Summary {
  return {
    ...(group ? groupSummary(groupStatsOf(group, faces)) : sessionSummary(sessionStats(session, undefined, faces))),
    ...score,
  }
}
