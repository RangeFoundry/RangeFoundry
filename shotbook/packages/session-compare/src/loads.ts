/** In what the ammunition of compared items differs, and how they were shot. */
import {
  ammunitionOf,
  type Batch,
  batchOf,
  type FieldRule,
  fields,
  type Group,
  type Load,
  type OwnAmmunition,
  placeKeys,
  plainText,
  type ShotbookFile,
} from '@rangefoundry/session-model'
import type { CompareItem } from './items.ts'

/** What ammunition may differ in: a new value of it needs words of its own. */
export type LoadKey =
  | Exclude<
      keyof OwnAmmunition,
      'id' | 'name' | 'kind' | 'cartridgeId' | 'notes' | 'load' | 'batches' | 'retired' | 'headSize' | 'bulletWeight'
    >
  | Exclude<keyof Load, SizeKey>
  | Exclude<keyof Batch, 'loadedOn' | 'loaded' | SizeKey>
  | (typeof placeKeys)[number]

export type SizeKey =
  | 'charge'
  | 'overallLength'
  | 'baseToOgive'
  | 'bulletWeight'
  | 'bulletDiameter'
  | 'headSize'
  | 'caseLength'
  | 'caseFirings'

/** A value in which ammunition differs, in the order of the items: a size in SI, or a text. */
export type LoadDifference = { key: SizeKey; sizes: number[] } | { key: Exclude<LoadKey, SizeKey>; texts: string[] }

const keysOf = (rules: Readonly<Record<string, FieldRule>>) =>
  Object.entries(rules).flatMap(([key, { compared }]) => (compared ? [key] : []))

/** The values of a batch and how a group was shot: they are compared only where both are known, as most say nothing of them. */
const loose = new Set<string>([...keysOf(fields.batch).filter((key) => key !== 'lot'), ...placeKeys])
/** Those entered of the ammunition, its load first. */
const keys = [...new Set([...keysOf(fields.load), ...keysOf(fields.ammunition), ...loose])]
const sizes = new Set(
  [fields.load, fields.ammunition, fields.batch].flatMap((rules) =>
    Object.entries(rules).flatMap(([key, rule]) => (rule.compared === 'size' ? [key] : [])),
  ),
)

type Loaded = Omit<OwnAmmunition, 'load' | 'batches'> & Load & Readonly<Record<string, unknown>>

/** All that is known of the ammunition of `group`: with the lot the group has of it, the batch of that name and what it changed of its load; and how it was shot. */
function loadedWith({ load, batches = [], ...ammunition }: OwnAmmunition, group: Group): Loaded {
  const { loadChange, lot, position, rest } = group
  const { lot: _, loadedOn: __, loaded: ___, ...batch } = batchOf({ batches }, lot) ?? {}
  const all = { ...ammunition, ...batch, position, rest, ...(lot !== undefined && { lot }) }
  if (!loadChange) return { ...all, ...load }
  // another length than the one of the load takes its place
  const { overallLength: ____, baseToOgive: _____, ...unsized } = load ?? {}
  return { ...all, ...(loadChange.charge === undefined ? unsized : load), ...loadChange }
}

const isSame = (a: unknown, b: unknown) =>
  typeof a === 'number' && typeof b === 'number'
    ? Math.abs(a - b) <= 1e-6 * a
    : a === b || (typeof a === 'string' && typeof b === 'string' && plainText(a) === plainText(b))

/** Whether two that differ in some values are known to differ in no other: notes that differ may say what no field does, and names too, but for a load whose bullet and powder are given. */
const isTold = (first: Loaded, other: Loaded) =>
  plainText(first.notes) === plainText(other.notes) &&
  (plainText(first.name) === plainText(other.name) ||
    (first.kind === 'load' && first.bullet !== undefined && first.powder !== undefined))

const isAlike = (first: Loaded, other: Loaded) => first.kind === other.kind && first.cartridgeId === other.cartridgeId

const setupKeys = ['cartridgeId', 'faceId', 'distance', 'weaponId'] as const
/** Whether two groups are known to be shot alike: a value that both lack may have been another. */
const isSameSetup = (a: Group, b: Group) =>
  a.disciplineId === b.disciplineId && setupKeys.every((key) => a[key] !== undefined && a[key] === b[key])

/** The one ammunition that all groups of an item were shot with; undefined where they differ or one does not say. */
function loadOf({ groups }: CompareItem, file: Pick<ShotbookFile, 'ammunition'>): Loaded | undefined {
  const loads = groups.flatMap((g) => {
    const ammunition = ammunitionOf(file, g)
    return ammunition ? [loadedWith(ammunition, g)] : []
  })
  const [first, ...others] = loads
  const isOne = others.every((o) => first && o.id === first.id && differences(first, o).length === 0)
  return isOne && loads.length === groups.length ? first : undefined
}

/** The values entered in which the ammunition of `items` differs, where all of them are shot with the same otherwise; none where that is not known: a value that one of them lacks is never the same. One that all of them lack may differ too, so this is about what was entered alone. */
export function loadDifferences(
  items: readonly CompareItem[],
  file: Pick<ShotbookFile, 'ammunition'>,
): LoadDifference[] {
  const groups = items.flatMap((i) => i.groups)
  const [group] = groups
  if (items.length < 2 || !groups.every((g) => isSameSetup(g, group ?? g))) return []
  const loads = items.flatMap((item) => loadOf(item, file) ?? [])
  const [first, ...others] = loads
  if (!first || loads.length < items.length || !others.every((o) => isAlike(first, o) && isTold(first, o))) return []
  const found = [...new Set(others.flatMap((o) => differences(first, o)))]
  // a lot is only the name of what its batch says
  const told = found.some((key) => loose.has(key) && !placeKeys.some((p) => p === key))
    ? found.filter((key) => key !== 'lot')
    : found
  const all = told.map((key) => ({ key, values: loads.flatMap((l) => l[key] ?? []) }))
  if (all.some(({ values }) => values.length < loads.length)) return []
  return all.map(
    ({ key, values }) =>
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the table says which of the two they are
      (sizes.has(key) ? { key, sizes: values } : { key, texts: values }) as LoadDifference,
  )
}

/** The values in which `a` and `b` differ, also those that only one of them has, but for the loose ones. */
const differences = (a: Loaded, b: Loaded): string[] =>
  keys.filter((key) => !isSame(a[key], b[key]) && !(loose.has(key) && (a[key] === undefined || b[key] === undefined)))
