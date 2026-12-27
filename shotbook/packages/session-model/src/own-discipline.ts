/** The disciplines the user entered; what changes and joins them is in `own-discipline-edit.ts`, which the first screen does not load. */
import type { OwnDiscipline, ShotbookFile } from './model.ts'
import { disciplinesIn } from './setup.ts'

type Disciplines = Pick<ShotbookFile, 'disciplines'>

/** The disciplines to offer. */
export const ownDisciplines = ({ disciplines = [] }: Disciplines): OwnDiscipline[] =>
  disciplines.filter((d) => !d.retired)

/** The ids of the disciplines that stages of `disciplines` count for as well. */
export const alsoScored = (disciplines: readonly OwnDiscipline[]): string[] =>
  disciplines.flatMap((d) => d.stages.flatMap((s) => s.alsoScoredAs ?? []))

/** The disciplines of `file` to keep: all but the deleted ones that no session has and that no other counts for. */
export function keptDisciplines({
  sessions,
  disciplines = [],
}: Pick<ShotbookFile, 'sessions' | 'disciplines'>): OwnDiscipline[] {
  const used = new Set(sessions.flatMap((s) => [s.disciplineId, ...disciplinesIn(s)]))
  const kept = disciplines.filter((d) => !d.retired || used.has(d.id))
  const also = new Set(alsoScored(kept))
  return disciplines.filter((d) => kept.includes(d) || also.has(d.id))
}
