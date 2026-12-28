/** Size and dispersion of one group, chi-square intervals by shot count, pooling of a load's groups in angle, dispersion and prediction ellipses for a stated coverage and the exact angle of a length at a distance; SI in and out: target-plane coordinates m (x right, y up), distance m, velocity m/s, angles rad; a value whose minimum shot count is not met is `undefined`. */
import {
  bisect,
  chiSquareQuantile,
  fQuantileTwoNumeratorDegrees,
  type Interval,
  need as needAny,
  nth,
} from '@rangefoundry/statistics'
import type { GroupStatisticsIssue } from './issue.ts'

/** `need` with an issue of the group statistics. */
const need: (ok: boolean, issue: GroupStatisticsIssue) => void = needAny

/** One shot in the target plane, m (x right, y up); `velocity` m/s. */
export interface GroupShot {
  x: number
  y: number
  excluded?: boolean
  velocity?: number
}

/** A point in the target plane, m (x right, y up). */
export interface GroupPoint {
  x: number
  y: number
}

/** Input of the group statistics: shots at one distance, finite coordinates, a positive `distance`. */
export interface GroupInput {
  /** Shots of the group; excluded shots are left out of the dispersion values. */
  shots: GroupShot[]
  /** Muzzle to target, m. */
  distance: number
  /** Point of aim, m. */
  aim?: GroupPoint
  /** Two-sided level of the intervals in `confidence`, in (0, 1); default 0.95. */
  confidenceLevel?: number
}

/** `standardDeviationX`, `standardDeviationY` with `axisDegreesOfFreedom` (n - 1); the circular `sigma` (per-axis SD of a circular normal population), `radialStandardDeviation` (sqrt 2 sigma) and `cep` (sqrt(2 ln 2) sigma) with `circularDegreesOfFreedom` (2 (n - 1)), valid for equal, uncorrelated axes; `cepElliptical` with `ellipticalDegreesOfFreedom` for any axes: at least the stated level over round to 5:1 groups, but wide below 10 shots. */
export interface GroupConfidence {
  confidenceLevel: number
  axisDegreesOfFreedom: number
  circularDegreesOfFreedom: number
  /** From n - 1, all spread on one line, to 2 (n - 1), a round group; rounded down. */
  ellipticalDegreesOfFreedom: number
  standardDeviationX: Interval
  standardDeviationY: Interval
  sigma: Interval
  radialStandardDeviation: Interval
  cep: Interval
  cepElliptical: Interval
}

/** Sample covariance, m2, divisor n - 1. */
export interface GroupCovariance {
  xx: number
  xy: number
  yy: number
}

/** Direction of the group center from the point of aim, N up; `centre` when they coincide. */
export type CompassPoint = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | 'centre'

/** Group center minus point of aim, m; `compass` with N up, `centre` below 1e-9 m. */
export interface AimOffset {
  /** Horizontal offset, m, x right. */
  dx: number
  /** Vertical offset, m, y up. */
  dy: number
  /** Length of the offset, m. */
  distance: number
  /** Direction of the offset. */
  compass: CompassPoint
}

/** Vertical position against velocity over `shotCount` shots: `correlation`, least-squares `slope` m per m/s. */
export interface VelocityCorrelation {
  /** Included shots with a velocity, at least 3. */
  shotCount: number
  /** Pearson correlation of vertical position and velocity, -1 to 1. */
  correlation: number
  /** Least-squares slope of vertical position over velocity, m per m/s. */
  slope: number
}

/** Values of one group, m unless stated; dispersion values need two shots or more. */
export interface GroupStatistics {
  /** Included shots. */
  shotCount: number
  /** Shots marked excluded. */
  excludedCount: number
  /** Mean position of the included shots. */
  centre?: GroupPoint
  /** Largest distance between two shots, center to center. */
  extremeSpread?: number
  /** The two shots of `extremeSpread`; the first such pair on a tie. */
  extremePair?: [GroupPoint, GroupPoint]
  /** Smallest distance between two shots, center to center; descriptive, no interval. */
  minPairDistance?: number
  /** Mean distance over all pairs of shots; descriptive, no interval. */
  meanPairDistance?: number
  /** Horizontal extent of the shot centers. */
  width?: number
  /** Vertical extent of the shot centers. */
  height?: number
  /** Mean distance of the shots from the center. */
  meanRadius?: number
  /** Horizontal SD, divisor n - 1. */
  standardDeviationX?: number
  /** Vertical SD, divisor n - 1. */
  standardDeviationY?: number
  /** sqrt(standardDeviationX^2 + standardDeviationY^2), divisor n - 1. */
  radialStandardDeviation?: number
  /** SD of the distances of the shots from the center, divisor n - 1. */
  radiusStandardDeviation?: number
  /** Circular-normal estimate sqrt(2 ln 2) sqrt((standardDeviationX^2 + standardDeviationY^2) / 2); `confidence.cep` is its interval. */
  cep?: number
  /** Radius about the center holding half of the bivariate normal with the sample covariance; unequal or correlated axes allowed; `confidence.cepElliptical` is its interval. */
  cepElliptical?: number
  /** Sample covariance of the shot positions. */
  covariance?: GroupCovariance
  /** Major axis of the covariance, rad from +x counterclockwise, in (-pi/2, pi/2]; `undefined` for equal variances without covariance. */
  principalAxisAngle?: number
  /** Center of the excluded shots minus the group center. */
  excludedOffset?: GroupPoint
  /** Group center minus point of aim; present when the input gives an aim. */
  aimOffset?: AimOffset
  /** Present with at least 3 included shots with a velocity that vary in both position and velocity. */
  velocityCorrelation?: VelocityCorrelation
  /** Chi-square intervals at the confidence level of the input. */
  confidence?: GroupConfidence
}

/** Pooled dispersion values, m for lengths or rad for angles. */
export interface PooledValues {
  standardDeviationX: number
  standardDeviationY: number
  radialStandardDeviation: number
  cep: number
  /** Radius holding half of the bivariate normal with the pooled covariance; unequal or correlated axes allowed. */
  cepElliptical: number
  /** Average of the groups' extreme spreads. */
  meanExtremeSpread: number
  confidence: GroupConfidence
}

/** Each group about its own center, pooled in angle; the length fields, m, only when every pooled group has the same distance. */
export interface PooledGroupStatistics extends Partial<PooledValues> {
  /** Groups with at least 2 shots, the ones pooled. */
  groupCount: number
  /** Shots in the pooled groups. */
  shotCount: number
  groupSizes: number[]
  /** The same values in angle, rad: each group's lengths over its own distance. */
  angular?: PooledValues
}

const cepFactor = Math.sqrt(2 * Math.LN2)
const compassPoints: CompassPoint[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length

export function centreOf(points: readonly GroupPoint[]): GroupPoint {
  return { x: mean(points.map((p) => p.x)), y: mean(points.map((p) => p.y)) }
}

/** Sums of squares and products about the center. */
function sums(points: GroupPoint[], c: GroupPoint) {
  let xx = 0
  let yy = 0
  let xy = 0
  for (const p of points) {
    xx += (p.x - c.x) ** 2
    yy += (p.y - c.y) ** 2
    xy += (p.x - c.x) * (p.y - c.y)
  }
  return { xx, yy, xy }
}

/** Largest, smallest and mean distance over all pairs; two shots or more. */
function pairDistances(points: GroupPoint[]) {
  let max = 0
  let min = Number.POSITIVE_INFINITY
  let sum = 0
  let pair: [GroupPoint, GroupPoint] = [nth(points, 0), nth(points, 1)]
  for (const [i, p] of points.entries())
    for (let j = i + 1; j < points.length; j++) {
      const q = nth(points, j)
      // not Math.hypot, which takes several times as long: 5,000 shots have 12 million pairs
      const d = Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2)
      if (d > max) {
        max = d
        pair = [p, q]
      }
      min = Math.min(min, d)
      sum += d
    }
  return { max, pair, min, mean: sum / ((points.length * (points.length - 1)) / 2) }
}

const scaled = (i: Interval, f: number): Interval => ({ lower: f * i.lower, upper: f * i.upper })

/** Of the sum of the two variances of `c`, itself from `df` degrees of freedom: 2 mean^2 / variance of that sum (Welch-Satterthwaite, https://www.itl.nist.gov/div898/handbook/mpc/section5/mpc571.htm, on the principal axes; for the CEP: Grubbs 1963, https://doi.org/10.21236/ad0425572). */
export function ellipticalDegreesOfFreedom(c: GroupCovariance, df: number): number {
  const squares = c.xx ** 2 + c.yy ** 2 + 2 * c.xy ** 2
  if (squares === 0) return 2 * df
  // the 1e-9 keeps a whole number whole; rounded down, the interval gets wider
  return Math.max(df, Math.floor((df * (c.xx + c.yy) ** 2) / squares + 1e-9))
}

/** Intervals of the covariance `c`, from `df` degrees of freedom, with its elliptical CEP. */
function confidenceOf(c: GroupCovariance, cepElliptical: number, df: number, level: number): GroupConfidence {
  const tail = (1 - level) / 2
  /** Of a value whose square is a variance from `nu` degrees of freedom. */
  const around = (value: number, nu: number): Interval => ({
    lower: value * Math.sqrt(nu / chiSquareQuantile(1 - tail, nu)),
    upper: value * Math.sqrt(nu / chiSquareQuantile(tail, nu)),
  })
  const sigma = around(Math.sqrt((c.xx + c.yy) / 2), 2 * df)
  const ellipticalDf = ellipticalDegreesOfFreedom(c, df)
  return {
    confidenceLevel: level,
    axisDegreesOfFreedom: df,
    circularDegreesOfFreedom: 2 * df,
    ellipticalDegreesOfFreedom: ellipticalDf,
    standardDeviationX: around(Math.sqrt(c.xx), df),
    standardDeviationY: around(Math.sqrt(c.yy), df),
    sigma,
    radialStandardDeviation: scaled(sigma, Math.SQRT2),
    cep: scaled(sigma, cepFactor),
    cepElliptical: around(cepElliptical, ellipticalDf),
  }
}

function checkLevel(level: number): void {
  need(level > 0 && level < 1, { code: 'confidence-level', params: {} })
}

function checkInput(input: GroupInput): void {
  need(Number.isFinite(input.distance) && input.distance > 0, { code: 'distance', params: {} })
  for (const s of input.shots) {
    need(Number.isFinite(s.x) && Number.isFinite(s.y), { code: 'shot-coordinates', params: {} })
    need(s.velocity === undefined || Number.isFinite(s.velocity), {
      code: 'shot-velocity',
      params: {},
    })
  }
  if (input.aim) need(Number.isFinite(input.aim.x) && Number.isFinite(input.aim.y), { code: 'aim', params: {} })
}

function compassOf(dx: number, dy: number, distance: number): CompassPoint {
  if (distance < 1e-9) return 'centre'
  // bearing clockwise from up, 8 sectors of 45 degrees centered on N, NE, ...
  const bearing = Math.atan2(dx, dy)
  return nth(compassPoints, (Math.round(bearing / (Math.PI / 4)) + 8) % 8)
}

function velocityCorrelationOf(shots: GroupShot[]): VelocityCorrelation | undefined {
  const withV = shots.filter((s): s is GroupShot & { velocity: number } => s.velocity !== undefined)
  if (withV.length < 3) return undefined
  const v0 = mean(withV.map((s) => s.velocity))
  const y0 = mean(withV.map((s) => s.y))
  let vv = 0
  let yy = 0
  let vy = 0
  for (const s of withV) {
    vv += (s.velocity - v0) ** 2
    yy += (s.y - y0) ** 2
    vy += (s.velocity - v0) * (s.y - y0)
  }
  if (vv === 0 || yy === 0) return undefined
  return { shotCount: withV.length, correlation: vy / Math.sqrt(vv * yy), slope: vy / vv }
}

/** The offset of the group center `c` from the aim point, with its compass point. */
function aimOffsetOf(c: GroupPoint, aim: GroupPoint): AimOffset {
  const dx = c.x - aim.x
  const dy = c.y - aim.y
  const distance = Math.hypot(dx, dy)
  return { dx, dy, distance, compass: compassOf(dx, dy, distance) }
}

/** Statistics of one group. */
export function groupStatistics(input: GroupInput): GroupStatistics {
  checkInput(input)
  const level = input.confidenceLevel ?? 0.95
  checkLevel(level)
  const included = input.shots.filter((s) => !s.excluded)
  const excluded = input.shots.filter((s) => s.excluded)
  const n = included.length
  const out: GroupStatistics = { shotCount: n, excludedCount: excluded.length }
  if (n === 0) return out

  const c = centreOf(included)
  out.centre = c
  if (excluded.length > 0) {
    const e = centreOf(excluded)
    out.excludedOffset = { x: e.x - c.x, y: e.y - c.y }
  }
  if (input.aim) out.aimOffset = aimOffsetOf(c, input.aim)
  const vc = velocityCorrelationOf(included)
  if (vc) out.velocityCorrelation = vc
  if (n < 2) return out

  const xs = included.map((s) => s.x)
  const ys = included.map((s) => s.y)
  const s = sums(included, c)
  const radii = included.map((p) => Math.hypot(p.x - c.x, p.y - c.y))
  const meanRadius = mean(radii)
  const varX = s.xx / (n - 1)
  const varY = s.yy / (n - 1)
  const pairs = pairDistances(included)
  out.extremeSpread = pairs.max
  out.extremePair = pairs.pair
  out.minPairDistance = pairs.min
  out.meanPairDistance = pairs.mean
  out.width = Math.max(...xs) - Math.min(...xs)
  out.height = Math.max(...ys) - Math.min(...ys)
  out.meanRadius = meanRadius
  out.standardDeviationX = Math.sqrt(varX)
  out.standardDeviationY = Math.sqrt(varY)
  out.radialStandardDeviation = Math.sqrt(varX + varY)
  out.radiusStandardDeviation = Math.sqrt(radii.reduce((a, r) => a + (r - meanRadius) ** 2, 0) / (n - 1))
  out.cep = cepFactor * Math.sqrt((varX + varY) / 2)
  out.covariance = { xx: varX, xy: s.xy / (n - 1), yy: varY }
  out.cepElliptical = ellipticalCep(out.covariance)
  if (!(s.xx === s.yy && s.xy === 0)) out.principalAxisAngle = axisAngle(out.covariance)
  out.confidence = confidenceOf(out.covariance, out.cepElliptical, n - 1, level)
  return out
}

/** Major-axis direction of a 2 x 2 covariance, rad in (-pi/2, pi/2]. */
function axisAngle(c: GroupCovariance): number {
  const theta = 0.5 * Math.atan2(2 * c.xy, c.xx - c.yy)
  return theta <= -Math.PI / 2 ? theta + Math.PI : theta
}

/** Eigenvalues of a 2 x 2 covariance, major first, both >= 0. */
function eigenvalues(c: GroupCovariance): [number, number] {
  const half = (c.xx + c.yy) / 2
  const root = Math.hypot((c.xx - c.yy) / 2, c.xy)
  return [half + root, Math.max(half - root, 0)]
}

// trapezoid rule on a smooth periodic integrand: below 1e-11 relative even for l2 = 0
const steps = 64
/** cos^2 and sin^2 of the angles `ellipticalCep` sums over, worked out once: a list of sessions asks for hundreds of groups. */
const squares = Array.from({ length: steps + 1 }, (_, i) => {
  const phi = (i * Math.PI) / (2 * steps)
  return [Math.cos(phi) ** 2, Math.sin(phi) ** 2] as const
})

/** Holding half of a centered bivariate normal with principal variances l1 >= l2: the outside share in whitened polar coordinates, (2/pi) int_0^{pi/2} exp(-R^2 / (2 (l1 cos^2 phi + l2 sin^2 phi))) dphi, solved for 1/2 by bisection. */
export function ellipticalCep(c: GroupCovariance): number {
  const [l1, l2] = eigenvalues(c)
  if (l1 === 0) return 0
  const outside = (r: number) => {
    let sum = 0
    for (const [i, [cos2, sin2]] of squares.entries()) {
      const term = Math.exp((-r * r) / (2 * (l1 * cos2 + l2 * sin2)))
      sum += i === 0 || i === steps ? term / 2 : term
    }
    return sum / steps
  }
  // the circular CEP of the major variance bounds it from above
  return bisect((r) => outside(r) > 0.5, [0, 1.2 * Math.sqrt(l1)], 100, true)
}

/** Ellipse about the group center. */
export interface GroupEllipse {
  /** Semi-major axis, m. */
  semiMajor: number
  /** Semi-minor axis, m. */
  semiMinor: number
  /** Direction of the major axis, rad from +x counterclockwise; 0 for equal variances. */
  angle: number
}

/** Covariance ellipse about the center scaled by `k`; `undefined` without covariance. */
function ellipseAt(stats: GroupStatistics, k: number): GroupEllipse | undefined {
  const c = stats.covariance
  if (!c) return undefined
  const [l1, l2] = eigenvalues(c)
  return {
    semiMajor: k * Math.sqrt(l1),
    semiMinor: k * Math.sqrt(l2),
    angle: stats.principalAxisAngle ?? 0,
  }
}

/** Holding the fraction `coverage` of a bivariate normal population with the sample covariance, a description of the shots fired: semi-axes m, `angle` of the major axis rad from +x (0 for equal variances), `undefined` below 2 shots. */
export function dispersionEllipse(stats: GroupStatistics, coverage: number): GroupEllipse | undefined {
  need(coverage > 0 && coverage < 1, { code: 'coverage', params: {} })
  return ellipseAt(stats, Math.sqrt(-2 * Math.log(1 - coverage)))
}

/** Holds a further shot from the same population with probability `coverage`, mean and covariance estimated from the group, scale k^2 = 2 (n^2 - 1) / (n (n - 2)) F(2, n - 2); axes as `dispersionEllipse`, `undefined` below 3 shots. */
export function predictionEllipse(stats: GroupStatistics, coverage: number): GroupEllipse | undefined {
  need(coverage > 0 && coverage < 1, { code: 'coverage', params: {} })
  const n = stats.shotCount
  if (n < 3) return undefined
  return ellipseAt(
    stats,
    Math.sqrt(((2 * (n * n - 1)) / (n * (n - 2))) * fQuantileTwoNumeratorDegrees(coverage, n - 2)),
  )
}

/** Exact angle, rad, of a segment of `length` centered on the line of sight at `distance` (m): 2 atan(L / 2D). */
export function subtendedAngle(length: number, distance: number): number {
  need(distance > 0, { code: 'distance', params: {} })
  return 2 * Math.atan(length / (2 * distance))
}

/** Pooled values of the covariance `c` from `df` degrees of freedom. */
function pooledValues(c: GroupCovariance, df: number, spreads: number[], level: number): PooledValues {
  const cepElliptical = ellipticalCep(c)
  return {
    standardDeviationX: Math.sqrt(c.xx),
    standardDeviationY: Math.sqrt(c.yy),
    radialStandardDeviation: Math.sqrt(c.xx + c.yy),
    cep: cepFactor * Math.sqrt((c.xx + c.yy) / 2),
    cepElliptical,
    meanExtremeSpread: mean(spreads),
    confidence: confidenceOf(c, cepElliptical, df, level),
  }
}

/** Each about its own center and in angle at its own distance: `angular` always, the length fields only when the groups share one distance (relative difference below 1e-9); the intervals use `confidenceLevel`, the groups' own are ignored. */
export function pooledGroupStatistics(groups: GroupInput[], confidenceLevel = 0.95): PooledGroupStatistics {
  checkLevel(confidenceLevel)
  for (const g of groups) checkInput(g)
  // sums of squares and extreme spreads in angle: lengths over the group's distance
  let axx = 0
  let ayy = 0
  let axy = 0
  let df = 0
  const sizes: number[] = []
  const spreads: number[] = []
  const distances: number[] = []
  for (const g of groups) {
    const included = g.shots.filter((s) => !s.excluded)
    if (included.length < 2) continue
    const s = sums(included, centreOf(included))
    const d2 = g.distance * g.distance
    axx += s.xx / d2
    ayy += s.yy / d2
    axy += s.xy / d2
    df += included.length - 1
    sizes.push(included.length)
    spreads.push(pairDistances(included).max / g.distance)
    distances.push(g.distance)
  }
  const out: PooledGroupStatistics = {
    groupCount: sizes.length,
    shotCount: sizes.reduce((a, b) => a + b, 0),
    groupSizes: sizes,
  }
  if (df === 0) return out
  const c = { xx: axx / df, xy: axy / df, yy: ayy / df }
  out.angular = pooledValues(c, df, spreads, confidenceLevel)
  const d = nth(distances, 0)
  if (distances.every((x) => Math.abs(x - d) <= 1e-9 * d))
    Object.assign(
      out,
      pooledValues(
        { xx: c.xx * d * d, xy: c.xy * d * d, yy: c.yy * d * d },
        df,
        spreads.map((a) => a * d),
        confidenceLevel,
      ),
    )
  return out
}
