/** Narrows what was shot to one discipline, weapon, ammunition or cartridge. A result stays whole or is left out: nothing is scored again from a part of its groups. */
import { type Group, type Session, shotsFired } from '@rangefoundry/session-model'
import type { PastResult } from './progress.ts'
import { usesOf } from './use.ts'

export const filterKinds = ['discipline', 'weapon', 'ammunition', 'cartridge'] as const
export type FilterKind = (typeof filterKinds)[number]

/** The id chosen of each kind, if one is. */
export type Chosen = Partial<Record<FilterKind, string>>

/** Gives the ids of each kind that a group counts for. */
export type IdsOf = Record<FilterKind, (group: Group) => readonly (string | undefined)[]>

/** Whether `group` is of all that is `chosen`; one that names nothing is of none. */
export const isOf = (group: Group, chosen: Chosen, idsOf: IdsOf): boolean =>
  filterKinds.every((kind) => chosen[kind] === undefined || idsOf[kind](group).includes(chosen[kind]))

/** The `sessions` with those of their groups that have shots and that `takes`, and none without such a group. For counting only: what a session says of all its groups, such as its distance and its results, comes from the whole one. */
export const cutTo = (sessions: readonly Session[], takes: (group: Group) => boolean): Session[] =>
  sessions.flatMap((session) => {
    const groups = session.groups.filter((g) => shotsFired(g) > 0 && takes(g))
    return groups.length > 0 ? [{ ...session, groups }] : []
  })

/** The ids of `kind` in the sessions `of`, the one used last first, each with how many of the sessions `now` have it under what else is `chosen`. */
export function optionsOf(
  kind: FilterKind,
  { of, now, chosen, idsOf }: { of: readonly Session[]; now: readonly Session[]; chosen: Chosen; idsOf: IdsOf },
): { id: string; sessions: number }[] {
  const { [kind]: _, ...others } = chosen
  const left = usesOf(
    cutTo(now, (g) => isOf(g, others, idsOf)),
    idsOf[kind],
  )
  return [...usesOf(of, idsOf[kind]).keys()].map((id) => ({ id, sessions: left.get(id)?.sessions ?? 0 }))
}

/** Those of `results` with all their groups among the `shown` ones. */
export const wholeResults = (results: readonly PastResult[], shown: ReadonlySet<Group>): PastResult[] =>
  results.filter((r) => r.groups.every((g) => shown.has(g)))

/** The kinds of what is `chosen` for which some of `results` are left out though a group of theirs is `shown`: other groups were shot with something else, or do not say. */
export const mixedKinds = (
  results: readonly PastResult[],
  shown: ReadonlySet<Group>,
  chosen: Chosen,
  idsOf: IdsOf,
): FilterKind[] =>
  filterKinds.filter(
    (kind) =>
      chosen[kind] !== undefined &&
      results.some(
        (r) => r.groups.some((g) => shown.has(g)) && r.groups.some((g) => !idsOf[kind](g).includes(chosen[kind])),
      ),
  )
