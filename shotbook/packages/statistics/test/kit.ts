import { type Arbitrary, array, double, integer } from 'fast-check'

/** A probability or confidence level strictly between 0 and 1. */
export const probability = (): Arbitrary<number> =>
  double({ min: 0, max: 1, minExcluded: true, maxExcluded: true, noNaN: true })

/** A finite number in (0, `max`]. */
export const positive = (max: number): Arbitrary<number> => double({ min: 0, max, minExcluded: true, noNaN: true })

/** Degrees of freedom of a distribution: a whole number from 1 to `max`. */
export const degreesOfFreedom = (max: number): Arbitrary<number> => integer({ min: 1, max })

/** A string of `minShots` to `maxShots` muzzle velocities, m/s, between 100 and 1500. */
export const velocities = (minShots: number, maxShots: number): Arbitrary<number[]> =>
  array(double({ min: 100, max: 1500, noNaN: true }), {
    minLength: minShots,
    maxLength: maxShots,
  })

/** How far a number may lie from the expected one: `relative` to the expected size, plus `absolute`. */
export interface Tolerance {
  relative?: number
  absolute?: number
}

/** Whether `actual` lies within `tolerance` of `expected`: |actual - expected| at most relative |expected| + absolute. */
function within(actual: number, expected: number, tolerance: Tolerance): boolean {
  const { relative = 0, absolute = 0 } = tolerance
  return Math.abs(actual - expected) <= relative * Math.abs(expected) + absolute
}

/** A tolerance matcher in a Vitest equality (`toEqual`, `toStrictEqual`, `toMatchObject`). */
export interface Near {
  readonly $$typeof: symbol
  asymmetricMatch(actual: unknown): boolean
  toAsymmetricMatcher(): string
}

/** Matches a finite number within `tolerance` of `expected`, also inside objects and arrays: `expect(result).toEqual({ mean: near(812.3, { relative: 1e-12 }) })`; throws a `RangeError` for a non-finite `expected` or a tolerance part that is negative or not a number, which no number could match. */
export function near(expected: number, tolerance: Tolerance): Near {
  const { relative = 0, absolute = 0 } = tolerance
  if (!Number.isFinite(expected) || !(relative >= 0) || !(absolute >= 0))
    throw new RangeError(
      `near(${expected}, relative ${relative}, absolute ${absolute}): expected must be finite, relative and absolute at least 0`,
    )
  return {
    $$typeof: Symbol.for('jest.asymmetricMatcher'),
    asymmetricMatch: (actual) =>
      typeof actual === 'number' && Number.isFinite(actual) && within(actual, expected, tolerance),
    toAsymmetricMatcher: () => `near(${expected}, relative ${relative}, absolute ${absolute})`,
  }
}
