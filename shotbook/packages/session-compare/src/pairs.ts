/** Pairs worth a comparison, to offer before anything is picked. */
import { type Discipline, disciplinesOn, type TargetFace } from '@rangefoundry/range-catalog'
import type { Group } from '@rangefoundry/session-model'
import { sameDistance, stageDistances } from '@rangefoundry/session-stats'
import type { CompareItem } from './items.ts'

/** Why two items make a pair, the most useful first. */
const reasons = ['sameSetup', 'oneSession', 'otherDistance'] as const

export interface Pair {
  reason: (typeof reasons)[number]
  /** The older one first: it is the baseline. */
  items: readonly [CompareItem, CompareItem]
}

/** What an item was shot with. */
interface Setup {
  item: CompareItem
  cartridgeId: string | undefined
  faceId: string | undefined
  distance: number
  weaponId: string | undefined
  /** Whether it was a rifle or a pistol, where that is known. */
  firearm: Discipline['firearm']
}

/** The only one of `all`, where they agree. */
const onlyOf = <T>(all: readonly T[]): T | undefined => (new Set(all).size === 1 ? all[0] : undefined)

type FirearmOf = (group: Group) => Discipline['firearm']

/** What a group was shot with: as its discipline says, or those of the other groups of `items` with its weapon. Only without a discipline as its face says, where at its distance all the disciplines on it name the same. */
function firearms(
  items: readonly CompareItem[],
  disciplines: readonly Discipline[],
  faces: readonly TargetFace[],
): FirearmOf {
  const byId = new Map(disciplines.map((d) => [d.id, d.firearm]))
  const named = ({ disciplineId }: Group) => (disciplineId === undefined ? undefined : byId.get(disciplineId))
  const groups = Map.groupBy(
    items.flatMap((i) => i.groups),
    (g) => g.weaponId,
  )
  const byWeapon = new Map([...groups].map(([id, its]) => [id, onlyOf(its.flatMap((g) => named(g) ?? []))]))
  return (group) => {
    const { weaponId, disciplineId, faceId, distance } = group
    const known = named(group) ?? (weaponId === undefined ? undefined : byWeapon.get(weaponId))
    if (known || disciplineId !== undefined || faceId === undefined || distance === undefined) return known
    const face = faces.filter((f) => f.id === faceId)
    const here = disciplinesOn(faceId, disciplines).filter((d) =>
      stageDistances(d, face, faceId).some((m) => sameDistance(m, distance)),
    )
    return onlyOf(here.map((d) => d.firearm))
  }
}

/** The setup of `item`, when it has a size to compare: two shots, a distance, and one setup in all its groups. */
function setupOf(item: CompareItem, firearmOf: FirearmOf): Setup[] {
  const [first, ...more] = item.groups.filter((g) => g.shots.filter((s) => !s.excluded).length > 1)
  if (first?.distance === undefined) return []
  const { cartridgeId, faceId, distance } = first
  const isOne = more.every(
    (g) =>
      g.cartridgeId === cartridgeId &&
      g.faceId === faceId &&
      g.distance !== undefined &&
      sameDistance(g.distance, distance),
  )
  const all = [first, ...more]
  const weaponId = onlyOf(all.map((g) => g.weaponId))
  const firearm = onlyOf(all.map((g) => firearmOf(g)))
  return isOne ? [{ item, cartridgeId, faceId, distance, weaponId, firearm }] : []
}

const isOneSession = (a: Setup, b: Setup) => a.item.session.id === b.item.session.id
const isSameCartridge = (a: Setup, b: Setup) => a.cartridgeId !== undefined && a.cartridgeId === b.cartridgeId

/** Whether one was shot with a rifle and the other with a pistol. */
const isOtherKind = (a: Setup, b: Setup) =>
  a.firearm !== undefined &&
  b.firearm !== undefined &&
  a.firearm !== b.firearm &&
  (a.weaponId === undefined || a.weaponId !== b.weaponId)

/** Whether two setups make a pair for each reason. */
const fits: Readonly<Record<Pair['reason'], (a: Setup, b: Setup) => boolean>> = {
  sameSetup: (a, b) =>
    !isOneSession(a, b) &&
    isSameCartridge(a, b) &&
    a.faceId !== undefined &&
    a.faceId === b.faceId &&
    sameDistance(a.distance, b.distance),
  oneSession: (a, b) => isOneSession(a, b) && sameDistance(a.distance, b.distance),
  otherDistance: (a, b) => isSameCartridge(a, b) && !sameDistance(a.distance, b.distance),
}

/** For each reason the newest of `items` that has a partner, with the newest one before it; `items` as `itemsOf` gives them. None of a rifle and a pistol, as far as `disciplines` and the distances of `faces` tell. */
export function pairsOf(
  items: readonly CompareItem[],
  disciplines: readonly Discipline[] = [],
  faces: readonly TargetFace[] = [],
): Pair[] {
  const firearmOf = firearms(items, disciplines, faces)
  // of one session the last group is the newest: it is added at the end
  const newestFirst = [
    ...Map.groupBy(
      items.flatMap((item) => setupOf(item, firearmOf)),
      (s) => s.item.session.id,
    ).values(),
  ].flatMap((of) => of.toReversed())
  return reasons.flatMap((reason) => {
    for (const [i, newer] of newestFirst.entries()) {
      const older = newestFirst.slice(i + 1).find((s) => !isOtherKind(newer, s) && fits[reason](newer, s))
      if (older) return [{ reason, items: [older.item, newer.item] as const }]
    }
    return []
  })
}

/** What goes with one of `items`, for the first reason that gives any, in the order of `items`, and as {@link pairsOf} none of another kind. */
export function partnersOf(
  id: string,
  items: readonly CompareItem[],
  disciplines: readonly Discipline[] = [],
  faces: readonly TargetFace[] = [],
): { reason: Pair['reason']; items: CompareItem[] } | undefined {
  const firearmOf = firearms(items, disciplines, faces)
  const setups = items.flatMap((item) => setupOf(item, firearmOf))
  const own = setups.find((s) => s.item.id === id)
  if (!own) return undefined
  const others = setups.filter((s) => s !== own && !isOtherKind(own, s))
  return reasons
    .map((reason) => ({ reason, items: others.filter((s) => fits[reason](own, s)).map((s) => s.item) }))
    .find((of) => of.items.length > 0)
}
