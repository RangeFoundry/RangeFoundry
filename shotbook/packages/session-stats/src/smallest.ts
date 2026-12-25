/** Which group of a session is the smallest. Apart from `compare`, as the list of sessions loads it at the start. */
import { type Si, si } from '@rangefoundry/units'
import type { GroupStats } from './stats.ts'

/** Whether two distances are one; the tolerance is for one converted from yards. */
export const sameDistance = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-9 * b

/** The smallest of `groups` that can be compared, by its extreme spread: on the target where they have one distance, else as an angle, as `compare` sets them side by side. Those without a distance count only where none has one. Undefined while no group has a size. */
export function smallestOf(
  groups: readonly GroupStats[],
): { length: Si<'length'> } | { angle: Si<'angle'> } | undefined {
  const sizes = groups.flatMap(({ extremeSpread: s, distance }) => (s ? [{ ...s, distance }] : []))
  const placed = sizes.flatMap(({ angle, distance, length }) =>
    angle === undefined || distance === undefined ? [] : [{ angle, distance, length }],
  )
  const [first] = placed
  if (first && placed.some((s) => !sameDistance(s.distance, first.distance)))
    return { angle: si(Math.min(...placed.map((s) => s.angle))) }
  const lengths = (first ? placed : sizes).map((s) => s.length)
  return lengths.length > 0 ? { length: si(Math.min(...lengths)) } : undefined
}
