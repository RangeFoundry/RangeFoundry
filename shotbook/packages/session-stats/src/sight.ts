/** How far the hits have to move to the point of aim, where the shots tell it from chance. */
import { fSurvival } from '@rangefoundry/statistics'
import { type Si, si } from '@rangefoundry/units'
import { limitOf } from './difference-test.ts'
import type { GroupStats } from './stats.ts'

/** From so many shots on it is said at all. */
const enoughShots = 5

/** Which way the hits have to go, as angles, right and up positive; an axis is left out where its offset may be chance. */
export interface SightMove {
  x?: Si<'angle'>
  y?: Si<'angle'>
}

/** The probability that shots around the point of aim have a mean at least as far from it as `offsets` have: Student's t test of one mean (https://www.itl.nist.gov/div898/handbook/eda/section3/eda352.htm). Undefined where all are equal, and nothing says how much they scatter. */
function chanceOf(offsets: readonly number[], mean: number): number | undefined {
  const n = offsets.length
  const variance = offsets.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1) / n
  return variance > 1e-18 ? fSurvival(mean ** 2 / variance, 1, n - 1) : undefined
}

/**
 * The move of the hits of the group with these statistics onto its point of aim. Both axes are tested, at one limit by
 * Holm, so that at most 5 of 100 groups shot with a sight that is right are told to move. Undefined without a distance or
 * with fewer than `enoughShots`.
 */
export function sightMove({ shape, distance }: Pick<GroupStats, 'shape' | 'distance'>): SightMove | undefined {
  if (!shape || distance === undefined || shape.shots.length < enoughShots) return undefined
  const { aim, centre, shots } = shape
  const axes = (['x', 'y'] as const).map((axis) => {
    const offset = centre[axis] - aim[axis]
    // in mrad: the offsets of a good group are too small for a test in rad
    const inMrad = (m: number) => (m / distance) * 1000
    const chance = chanceOf(
      shots.map((s) => inMrad(s[axis] - aim[axis])),
      inMrad(offset),
    )
    return { axis, move: si<'angle'>(-offset / distance), chance }
  })
  const limit = limitOf(axes.flatMap(({ chance }) => chance ?? []))
  return Object.fromEntries(
    axes.flatMap(({ axis, move, chance }) => (chance !== undefined && chance <= limit ? [[axis, move]] : [])),
  )
}
