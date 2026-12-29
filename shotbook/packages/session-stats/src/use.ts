/** What was used in the sessions, how much, and when last. */
import { type Group, type Session, type ShotbookFile, shotsFired } from '@rangefoundry/session-model'
import { resultsByDiscipline } from './progress.ts'
import type { ScoringRecords } from './scoring.ts'

/** How much something was used. */
export interface Use {
  sessions: number
  shots: number
  /** The day of the last session with it. */
  last: string
}

/** The use of each id that `idsOf` gives for a group with shots, the one used last first; of one day, that with more shots. */
export function usesOf(
  sessions: readonly Session[],
  idsOf: (group: Group) => readonly (string | undefined)[],
): Map<string, Use> {
  const uses = new Map<string, Use>()
  for (const { date, groups } of sessions) {
    const shots = new Map<string, number>()
    const named = groups
      .filter((g) => shotsFired(g) > 0)
      .flatMap((g) => [...new Set(idsOf(g))].map((id) => [id, shotsFired(g)] as const))
    for (const [id, n] of named) if (id !== undefined) shots.set(id, (shots.get(id) ?? 0) + n)
    for (const [id, n] of shots) {
      const before = uses.get(id) ?? { sessions: 0, shots: 0, last: date }
      uses.set(id, {
        sessions: before.sessions + 1,
        shots: before.shots + n,
        last: before.last > date ? before.last : date,
      })
    }
  }
  return new Map([...uses].toSorted(([, a], [, b]) => b.last.localeCompare(a.last) || b.shots - a.shots))
}

/** Gives the disciplines that a group of `file` counts for: its own, and one that has it in a result as a stage. Needs the faces and the disciplines of `r`. */
export function disciplinesOf(file: ShotbookFile, r: ScoringRecords): (group: Group) => (string | undefined)[] {
  const counted = new Map<Group, (string | undefined)[]>()
  for (const { disciplineId, groups } of [...resultsByDiscipline(file, r).values()].flat())
    for (const group of groups) counted.set(group, [...(counted.get(group) ?? []), disciplineId])
  return (group) => [group.disciplineId, ...(counted.get(group) ?? [])]
}
