/** In what the ammunition of compared items differs. */
import {
  ammunitionOf,
  type Group,
  type Load,
  type LoadChange,
  type OwnAmmunition,
  type ShotbookFile,
} from '@rangefoundry/session-model'
import type { CompareItem } from './items.ts'

type Values = Omit<Load, keyof LoadChange> & Pick<OwnAmmunition, 'bullet' | 'lot'>
type Sizes = LoadChange & Pick<OwnAmmunition, 'bulletWeight' | 'headSize'>

/** The one value in which ammunition differs, in the order of the items: a size in SI, or a text. */
export type LoadDifference =
  | { [K in keyof Sizes]-?: { key: K; sizes: number[] } }[keyof Sizes]
  | { [K in keyof Values]-?: { key: K; texts: string[] } }[keyof Values]

const textKeys = ['powder', 'bullet', 'primer', 'case', 'lot'] as const satisfies readonly (keyof Values)[]
const sizeKeys = [
  'charge',
  'overallLength',
  'baseToOgive',
  'bulletWeight',
  'headSize',
] as const satisfies readonly (keyof Sizes)[]

/** All that is known of the ammunition of `group`, with the lot the group has of it and what it changed of its load. */
function loadedWith({ load, ...ammunition }: OwnAmmunition, { loadChange, lot }: Group) {
  const rest = { ...ammunition, ...(lot !== undefined && { lot }) }
  if (!loadChange) return { ...rest, ...load }
  // another length than the one of the load takes its place
  const { overallLength: _, baseToOgive: __, ...unsized } = load ?? {}
  return { ...rest, ...(loadChange.charge === undefined ? unsized : load), ...loadChange }
}

type Loaded = ReturnType<typeof loadedWith>

const sameSize = (a: number | undefined, b: number | undefined) =>
  a === b || (a !== undefined && b !== undefined && Math.abs(a - b) <= 1e-6 * a)
const plain = (text: string | undefined) => text?.trim().toLowerCase()

/** Whether two that differ in one value alone are known to differ in no other: notes that differ may say what no field does, and names too, but for a load whose bullet and powder are given. */
const isTold = (first: Loaded, other: Loaded) =>
  plain(first.notes) === plain(other.notes) &&
  (plain(first.name) === plain(other.name) ||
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

/** The one value entered in which the ammunition of `items` differs, where all of them are shot with the same otherwise; undefined where it is not known: a value that one of them lacks is never the same. One that all of them lack may differ too, so this is about what was entered alone. */
export function loadDifference(
  items: readonly CompareItem[],
  file: Pick<ShotbookFile, 'ammunition'>,
): LoadDifference | undefined {
  const groups = items.flatMap((i) => i.groups)
  const [group] = groups
  if (items.length < 2 || !groups.every((g) => isSameSetup(g, group ?? g))) return undefined
  const loads = items.flatMap((item) => loadOf(item, file) ?? [])
  const [first, ...others] = loads
  if (!first || loads.length < items.length || !others.every((o) => isAlike(first, o) && isTold(first, o)))
    return undefined
  const [key, ...more] = new Set(others.flatMap((o) => differences(first, o)))
  if (key === undefined || more.length > 0) return undefined
  const values = loads.flatMap((l) => l[key] ?? [])
  if (values.length < loads.length) return undefined
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the key says which of the two they are
  return (sizeKeys.some((k) => k === key) ? { key, sizes: values } : { key, texts: values }) as LoadDifference
}

/** The values in which `a` and `b` differ, also those that only one of them has. */
function differences(a: Loaded, b: Loaded) {
  return [
    ...sizeKeys.filter((key) => !sameSize(a[key], b[key])),
    ...textKeys.filter((key) => plain(a[key]) !== plain(b[key])),
  ]
}
