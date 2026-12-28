/** The groups and sessions to pick from, and the values of a pick. */
import { type Group, newestFirst, type Session, type ShotbookFile, shownName } from '@rangefoundry/session-model'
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
  /** Which of the sessions of its day that have the same name and place it is, from 1; undefined where the day tells it apart. */
  nth?: number
  /** The group itself; none for a session. */
  group?: Group
  groups: readonly Group[]
}

/** What can be picked, the newest session first. */
export function itemsOf(file: ShotbookFile, kind: CompareKind): CompareItem[] {
  const alike = Map.groupBy(file.sessions, (s) => JSON.stringify([s.date, shownName(s), s.place?.trim()]))
  const nth = new Map([...alike.values()].filter((of) => of.length > 1).flatMap((of) => of.map((s, i) => [s, i + 1])))
  const sessions = newestFirst(file).map((session) => {
    const n = nth.get(session)
    return { session, ...(n !== undefined && { nth: n }) }
  })
  if (kind === 'sessions') return sessions.map((s) => ({ id: s.session.id, ...s, groups: s.session.groups }))
  return sessions.flatMap((s) =>
    s.session.groups.map((group) => ({ id: `${s.session.id}/${group.id}`, ...s, group, groups: [group] })),
  )
}

/** The picks that are still there, in their order; the first four. */
export function chosenOf(items: readonly CompareItem[], pick: readonly string[]): CompareItem[] {
  const byId = new Map(items.map((i) => [i.id, i]))
  return pick.flatMap((id) => byId.get(id) ?? []).slice(0, letters.length)
}

/** The ids `pick` with `id` added before the first that is newer, so that new picks have the oldest as baseline A; the others keep their order. `items` as {@link itemsOf} gives them. */
export function withPick(items: readonly CompareItem[], pick: readonly string[], id: string): string[] {
  // the newest session comes first, but of one session the last group is the newest
  const sessions = [...new Set(items.map((i) => i.session.id))]
  const ages = new Map(items.map((item, i) => [item.id, [sessions.indexOf(item.session.id), -i] as const]))
  const isNewer = (other: string) => {
    const [a, b] = [ages.get(other), ages.get(id)]
    return a !== undefined && b !== undefined && (a[0] - b[0] || a[1] - b[1]) < 0
  }
  const at = pick.findIndex(isNewer)
  return at < 0 ? [...pick, id] : pick.toSpliced(at, 0, id)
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
