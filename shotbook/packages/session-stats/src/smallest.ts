/** Which group of a session is the smallest. Apart from `compare`, as the list of sessions loads it at the start. */
import type { GroupStats } from './stats.ts'

/** Whether two distances are one; the tolerance is for one converted from yards. */
export const sameDistance = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * b

/** The smallest of `groups` that can be compared, `by` its extreme spread: on the target where they have one distance, else as an angle, as `compare` sets them side by side. Few shots lie closer by chance: a group with a `smallSample` counts only where every group has one. Those without a distance count only where none has one. Undefined while no group has a size. */
export function smallestOf(groups: readonly GroupStats[]): { group: GroupStats; by: 'length' | 'angle' } | undefined {
  const sized = groups.filter((g) => g.extremeSpread)
  const enough = sized.filter((g) => !g.smallSample)
  const counted = enough.length > 0 ? enough : sized
  const placed = counted.filter((g) => g.distance !== undefined)
  const from = placed.length > 0 ? placed : counted
  const [first] = from
  if (!first) return undefined
  const isApart = ({ distance }: GroupStats) => !sameDistance(distance ?? 0, first.distance ?? 0)
  const by = from.some(isApart) ? 'angle' : 'length'
  const sizeOf = (g: GroupStats) => g.extremeSpread?.[by] ?? Number.POSITIVE_INFINITY
  return { by, group: from.reduce((least, g) => (sizeOf(g) < sizeOf(least) ? g : least)) }
}
