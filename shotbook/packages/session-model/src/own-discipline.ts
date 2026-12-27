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

/** Those of `disciplines` with one of `ids`, with those they count for as well, and so on. */
export function withAlsoScored(
  disciplines: readonly OwnDiscipline[],
  ids: Iterable<string | undefined>,
): OwnDiscipline[] {
  const all = new Set(ids)
  // this goes through what it adds, too
  for (const id of all) for (const also of alsoScored(disciplines.filter((d) => d.id === id))) all.add(also)
  return disciplines.filter((d) => all.has(d.id))
}

/** The disciplines of `file` to keep: all but the deleted ones that no session has and that no other counts for. */
export function keptDisciplines({
  sessions,
  disciplines = [],
}: Pick<ShotbookFile, 'sessions' | 'disciplines'>): OwnDiscipline[] {
  const used = sessions.flatMap((s) => [s.disciplineId, ...disciplinesIn(s)])
  return withAlsoScored(disciplines, [...used, ...ownDisciplines({ disciplines }).map((d) => d.id)])
}
