/** The rows of a load ladder and of an ammunition test. */
import {
  ammunitionOf,
  type Group,
  type LoadChange,
  type Session,
  type ShotbookFile,
  testOf,
} from '@rangefoundry/session-model'
import type { GroupStats } from './stats.ts'

/** What a ladder varies. */
export type LoadKey = keyof LoadChange

const keys = ['charge', 'overallLength', 'baseToOgive'] as const satisfies readonly LoadKey[]

type Ammunition = Pick<ShotbookFile, 'ammunition'>

/** What the groups of `session` vary of their load: what most of them changed, else the charge. */
export function variedIn({ groups }: Session): LoadKey {
  const count = (key: LoadKey) => groups.filter((g) => g.loadChange?.[key] !== undefined).length
  return keys.reduce((most, key) => (count(key) > count(most) ? key : most))
}

/** `key` of what `group` was loaded with, SI: its own, else what its ammunition says; that has only one of the two lengths, so a group that changed one no longer has the other. */
export function loadOf(file: Ammunition, group: Group, key: LoadKey): LoadChange[LoadKey] {
  const { loadChange = {} } = group
  const isReplaced = key !== 'charge' && loadChange.charge === undefined && Object.keys(loadChange).length > 0
  return loadChange[key] ?? (isReplaced ? undefined : ammunitionOf(file, group)?.load?.[key])
}

export interface TestRow {
  group: Group
  stats: GroupStats
  /** SI; only in a ladder. */
  load?: number | undefined
}

/** The groups of `session` in the order of its table, each with its place in the session: a ladder by load, those without one last; an ammunition test as it was shot. Never by a result. */
export function testOrder(file: Ammunition, session: Session): (Pick<TestRow, 'group' | 'load'> & { i: number })[] {
  const isLadder = testOf(session) === 'ladder'
  const key = variedIn(session)
  const rows = session.groups.map((group, i) => ({ group, i, load: isLadder ? loadOf(file, group, key) : undefined }))
  const at = ({ load = Number.POSITIVE_INFINITY }: Pick<TestRow, 'load'>) => load
  // not a difference: that of two infinities is no number
  return rows.toSorted((a, b) => Number(at(a) > at(b)) - Number(at(a) < at(b)))
}

/** The rows of that table with the `stats` of the groups, which are in the order of the session. */
export const testRows = (file: Ammunition, session: Session, stats: readonly GroupStats[]): TestRow[] =>
  testOrder(file, session).flatMap(({ group, i, load }) => {
    const own = stats[i]
    return own ? [{ group, stats: own, load }] : []
  })
