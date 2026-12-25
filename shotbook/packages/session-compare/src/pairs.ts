/** Pairs worth a comparison, to offer before anything is picked. */
import { sameDistance } from '@rangefoundry/session-stats'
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
}

/** The setup of `item`, when it has a size to compare: two shots, a distance, and one setup in all its groups. */
function setupOf(item: CompareItem): Setup[] {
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
  return isOne ? [{ item, cartridgeId, faceId, distance }] : []
}

const isOneSession = (a: Setup, b: Setup) => a.item.session.id === b.item.session.id
const isSameCartridge = (a: Setup, b: Setup) => a.cartridgeId !== undefined && a.cartridgeId === b.cartridgeId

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

/** For each reason the newest of `items` that has a partner, with the newest one before it; `items` as `itemsOf` gives them. */
export function pairsOf(items: readonly CompareItem[]): Pair[] {
  // of one day the last session is the newest, and of one session the last group: both are added at the end
  const newestFirst = [...Map.groupBy(items.flatMap(setupOf), (s) => s.item.session.id).values()]
    .toReversed()
    .toSorted(([a], [b]) => (b?.item.session.date ?? '').localeCompare(a?.item.session.date ?? ''))
    .flatMap((of) => of.toReversed())
  return reasons.flatMap((reason) => {
    for (const [i, newer] of newestFirst.entries()) {
      const older = newestFirst.slice(i + 1).find((s) => fits[reason](newer, s))
      if (older) return [{ reason, items: [older.item, newer.item] as const }]
    }
    return []
  })
}
