/** The tests of a difference between two values, and the one limit all tests of a comparison share. */
import { fSurvival, studentTwoSidedQuantile } from '@rangefoundry/statistics'
import { type Si, si } from '@rangefoundry/units'

/** What the test of a mean reads: its variance and the degrees of freedom that is from. */
export interface Tested {
  variance: number
  degreesOfFreedom: number
}

/** What the test of a spread, a CEP or a velocity SD, reads of a side: the distances of its shots from the centres of their groups. */
export interface Scatter {
  mean: number
  /** The squares of the distances about their mean, summed. */
  squares: number
  /** As many as `squares` holds variances of one distance. */
  degreesOfFreedom: number
  /** The variance of the mean, in variances of one distance. */
  share: number
  /** The variance of one distance over its squared mean, for normal scatter. */
  relative: number
}

/** The scatter of `groups`, each about its own centre; velocities are points on a line. `relative` is that of points on a line where it is not given. */
export function scatterOf(
  groups: readonly (readonly { x: number; y: number }[])[],
  relative: number = Math.PI / 2 - 1,
): Scatter | undefined {
  let load = 0
  const distances = groups.flatMap((shots) => {
    const n = shots.length
    if (n < 2) return []
    const [cx, cy] = [shots.reduce((a, s) => a + s.x, 0) / n, shots.reduce((a, s) => a + s.y, 0) / n]
    // for the centre that the shots gave themselves
    const own = shots.map((s) => Math.sqrt(n / (n - 1)) * Math.hypot(s.x - cx, s.y - cy))
    // two shots are equally far from their centre: one value
    load += n === 2 ? 1 : n ** 2 / (n - 1)
    return n === 2 ? own.slice(1) : own
  })
  const n = distances.length
  if (n === 0) return undefined
  const mean = distances.reduce((a, d) => a + d, 0) / n
  return {
    mean,
    squares: distances.reduce((a, d) => a + (d - mean) ** 2, 0),
    degreesOfFreedom: n - load / n,
    share: load / n ** 2,
    relative,
  }
}

/** At most this share of whole comparisons shows a difference where there is none. */
const falseAlarms = 0.05

/** A real difference by this factor in a spread has to be found in `powerNeeded` of the cases, or the shots are too few to say that there is none. */
const spreadRatio = 2
const powerNeeded = 0.8

/** Whether a test can read both: not where one has too few shots, or equal readings, whose spread is 0 but for rounding and would make any difference look certain. */
export const testableMeans = (a: Tested | undefined, b: Tested | undefined): [Tested, Tested] | undefined =>
  a && b && Math.min(a.variance, b.variance) > 1e-18 ? [a, b] : undefined
export const testableScatter = (a: Scatter | undefined, b: Scatter | undefined): [Scatter, Scatter] | undefined =>
  a && b && Math.min(a.mean, b.mean) > 1e-9 && freedomOf(a, b) > 0 ? [a, b] : undefined

/** The degrees of freedom of both together, rounded down; the 1e-9 keeps a whole number whole. */
const freedomOf = (a: Scatter, b: Scatter) => Math.floor(a.degreesOfFreedom + b.degreesOfFreedom + 1e-9)

/** How far the degrees of freedom of a mean are those of the smaller string, 0 to 1, instead of Welch's: those are too many for few velocities against many. Drawn at random, 2 against 50 gave 11 false alarms in 100 at a limit of 5, 3 against 15 gave 7. It grows from twice as many to 8 times as many, since at a sudden border one more velocity would take a shown difference away. */
function strictness(few: number, many: number): number {
  if (few >= 10) return 0
  return few === 2 ? 1 : Math.min(Math.max((many / few - 2) / 6, 0), 1)
}

/** The difference of two means: its standard error, and the degrees of freedom by Welch-Satterthwaite (https://www.itl.nist.gov/div898/handbook/eda/section3/eda353.htm), nearer to those of the smaller string by `strictness`, rounded down. */
function welch(a: Tested, b: Tested) {
  const variance = a.variance + b.variance
  const squares = a.variance ** 2 / a.degreesOfFreedom + b.variance ** 2 / b.degreesOfFreedom
  const [smaller, larger] = [
    Math.min(a.degreesOfFreedom, b.degreesOfFreedom),
    Math.max(a.degreesOfFreedom, b.degreesOfFreedom),
  ]
  const strict = strictness(smaller + 1, larger + 1)
  const inverse = ((1 - strict) * squares) / variance ** 2 + strict / smaller
  // the 1e-9 keeps a whole number whole
  return { error: Math.sqrt(variance), degreesOfFreedom: Math.floor(1 / inverse + 1e-9) }
}

/** The probability of a difference between two means at least as large as `delta` where there is none: Welch's t test. */
export function meanChance(a: Tested, b: Tested, delta: number): number {
  const { error, degreesOfFreedom } = welch(a, b)
  return fSurvival((delta / error) ** 2, 1, degreesOfFreedom)
}

/** The probability of a difference between two spreads at least as large where there is none, as `delta` of the shown values has it: Levene's test, a t test of the distances from the centre, which a few far-off shots do not mislead as they do the F test of the variances (https://www.itl.nist.gov/div898/handbook/eda/section3/eda35a.htm; for points in a plane Anderson 2006, https://doi.org/10.1111/j.1541-0420.2005.00440.x). The distances in a group of n hang together by the centre they share, which `share` and `degreesOfFreedom` allow for as O'Neill and Mathews 2000 (https://doi.org/10.1111/1467-842X.00109) do for normal scatter, with a correlation of 1 / (n - 1)^2, that of the squared distances of normal shots. */
export function spreadChance(a: Scatter, b: Scatter, delta: number): number {
  // a far-off shot weighs more in the shown value: no difference is claimed against it
  if ((b.mean - a.mean) * delta <= 0) return 1
  const variance = (a.squares + b.squares) / (a.degreesOfFreedom + b.degreesOfFreedom)
  return fSurvival((b.mean - a.mean) ** 2 / (variance * (a.share + b.share)), 1, freedomOf(a, b))
}

/** Whether the test at `limit` misses too often that the spread of `b` is twice that of `a`, normal scatter given: the difference it needs, and what chance takes from it in `powerNeeded` of the cases, are more than there is. */
function doublingMissed(a: Scatter, b: Scatter, limit: number): boolean {
  const df = freedomOf(a, b)
  const [ofA, ofB] = [a.relative, spreadRatio ** 2 * b.relative]
  const variance = (ofA * a.degreesOfFreedom + ofB * b.degreesOfFreedom) / (a.degreesOfFreedom + b.degreesOfFreedom)
  const needed = studentTwoSidedQuantile(1 - limit, df) * Math.sqrt(variance * (a.share + b.share))
  const chance = studentTwoSidedQuantile(2 * powerNeeded - 1, df) * Math.sqrt(ofA * a.share + ofB * b.share)
  return needed + chance > spreadRatio - 1
}

/** Whether a spread twice the other, on either side, would be missed too often. */
export const spreadUnclear = (a: Scatter, b: Scatter, limit: number): boolean =>
  doublingMissed(a, b, limit) || doublingMissed(b, a, limit)

/** The metrics with a test. */
export type TestedMetric = 'cep' | 'velocityMean' | 'velocitySd'

/** The limit below which a probability among `found` shows a difference, by Holm (https://www.jstor.org/stable/4615733), so that all tests of a comparison together keep `rate`: the smallest has to be below it divided by their number, the next by one less, up to the first that is not. A value left over would show below this same limit. */
export function limitOf(found: readonly number[], rate: number = falseAlarms): number {
  const sorted = found.toSorted((a, b) => a - b)
  const shown = sorted.findIndex((p, i) => p > rate / (sorted.length - i))
  return rate / (shown === -1 ? 1 : sorted.length - shown)
}

/** The measured difference above which the test at `limit` finds one between two means. */
export function meanShownAbove(a: Tested, b: Tested, limit: number): Si<'velocity'> {
  const { error, degreesOfFreedom } = welch(a, b)
  return si(error * studentTwoSidedQuantile(1 - limit, degreesOfFreedom))
}
