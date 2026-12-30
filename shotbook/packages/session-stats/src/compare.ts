/** Compare 2 to 4 groups or sessions against the first, baseline A: per metric the value, the delta to A and whether the difference is meaningful. */
import { InputError, studentTwoSidedQuantile } from '@rangefoundry/statistics'
import { type Si, si } from '@rangefoundry/units'
import {
  limitOf,
  meanChance,
  meanShownAbove,
  type Scatter,
  spreadChance,
  spreadUnclear,
  type Tested,
  type TestedMetric,
  testableMeans,
  testableScatter,
} from './difference-test.ts'
import { sameDistance } from './smallest.ts'
import {
  countedShots,
  type GroupStats,
  type PooledSize,
  type PooledStats,
  type SessionStats,
  type Size,
  smallSampleShots,
  type VelocityPart,
  type VelocityStats,
} from './stats.ts'

/** Quantity of a compared metric: sizes as lengths on the target at one distance, else as angles in rad, so groups at different distances compare. */
export type MetricKind = 'angle' | 'length' | 'velocity' | 'count'

/** A value, with what its test reads where it has one and a confidence interval. */
export interface Estimate<K extends MetricKind, T = unknown> {
  value: Si<K>
  tested?: T | undefined
  /** A size on the target, with the one distance it was shot at. */
  onTarget?: { length: Si<'length'>; distance: Si<'length'> } | undefined
}

/** What compare reads of a group or a session. */
export interface Summary {
  /** With the misses. */
  shotCount: Estimate<'count'>
  /** Those of them that missed the paper, which no size has. */
  misses?: number | undefined
  /** The points per scored shot, so that the number of shots does not count, in whole rings. Set by the caller, which knows the faces. */
  score?: Estimate<'count'> | undefined
  /** The same in tenths, over the same shots; none where some of them have no tenths. */
  scoreTenths?: Estimate<'count'> | undefined
  /** Every discipline counts tenths, not whole rings. */
  countsTenths?: boolean | undefined
  /** A group's extreme spread; a session's mean over its groups. */
  extremeSpread?: Estimate<'angle'> | undefined
  /** A group's mean radius; a session's mean over its groups. */
  meanRadius?: Estimate<'angle'> | undefined
  /** A group's CEP; a session's pooled CEP. */
  cep?: Estimate<'angle', Scatter> | undefined
  velocityMean?: Estimate<'velocity', Tested> | undefined
  velocitySd?: Estimate<'velocity', Scatter> | undefined
  velocityEs?: Estimate<'velocity'> | undefined
  /** Some of the shots are measured, so the sizes are shown no finer than those. */
  measured?: boolean | undefined
  /** So many of the shots have an estimated place: the CEP is shown, but not tested. */
  estimated?: number | undefined
  /** Included shots of each group the sizes are from. */
  groupSizes?: readonly number[] | undefined
  /** Velocities the velocity values are from. */
  velocityCount?: number | undefined
  /** A group of 2 shots or more has no distance, so its size is not compared. */
  noDistance?: boolean | undefined
  /** The sizes on the target of a single group without a distance: to show, not to compare. */
  lengths?: Partial<Record<Metric, Si<'length'> | undefined>> | undefined
  /** The velocities of a session are of several cartridges or of unknown ones, so they have no mean and no extreme spread. */
  mixedCartridges?: boolean | undefined
}

/** The compared metrics, in row order. */
export const metrics = [
  'cep',
  'score',
  'scoreTenths',
  'extremeSpread',
  'meanRadius',
  'velocityMean',
  'velocitySd',
  'velocityEs',
  'shotCount',
] as const

export type Metric = (typeof metrics)[number]

/** The kind of each metric; an `angle` becomes a `length` where every size is from one distance. */
const kinds: Readonly<Record<Metric, MetricKind>> = {
  shotCount: 'count',
  score: 'count',
  scoreTenths: 'count',
  extremeSpread: 'angle',
  meanRadius: 'angle',
  cep: 'angle',
  velocityMean: 'velocity',
  velocitySd: 'velocity',
  velocityEs: 'velocity',
}

/** One subject's entry of a row; empty where the subject has no value. */
export interface Cell {
  value?: Si<MetricKind>
  /** In place of a value: a size on the target that cannot be compared, as its group has no distance. */
  length?: Si<'length'>
  /** Some of its shots have an estimated place, and it counts from all places. */
  estimated?: true
  /** Value minus baseline A's; absent for A itself and where either has no value. */
  delta?: Si<MetricKind>
  /** The test of the two values finds a difference; absent where it was not made: either has no confidence interval, or one without width. */
  meaningful?: boolean
  /** No difference is shown, but the shots are too few to show one. */
  tooFew?: true
  /** Not tested although there are shots enough: all readings of either are equal, so its interval has no width. A session whose groups differ from each other is `tooFew` instead. */
  noSpread?: true
  /** For a velocity mean without a shown difference: the measured difference above which the test would find one. */
  shownAbove?: Si<MetricKind>
  /** The value grows with the number of shots, and A has another number. */
  unequalShots?: true
}

/** One metric across the subjects, A first. */
export interface Row {
  metric: Metric
  kind: MetricKind
  cells: Cell[]
}

/** The variance of the mean from its interval, half as wide as t times the standard error. */
function ofMean({ count, meanInterval: i, confidenceLevel }: VelocityStats): Tested | undefined {
  if (!i) return undefined
  const degreesOfFreedom = count - 1
  const error = (i.upper - i.lower) / 2 / studentTwoSidedQuantile(confidenceLevel, degreesOfFreedom)
  return { variance: error ** 2, degreesOfFreedom }
}

/** What only velocities of one cartridge have together. */
const overAll = (v: VelocityStats | undefined): Pick<Summary, 'velocityMean' | 'velocityEs'> => ({
  velocityMean: v && { value: v.mean, tested: ofMean(v) },
  // one velocity has no spread
  velocityEs: v && v.count > 1 ? { value: v.extremeSpread } : undefined,
})

/** The velocity values of a group or a session, whose standard deviation is within groups. */
function velocityEstimates({ velocity: v, velocityScatter, mixedCartridges }: VelocityPart): Partial<Summary> {
  const sd = v?.standardDeviation
  return {
    ...overAll(mixedCartridges ? undefined : v),
    velocitySd: sd === undefined ? undefined : { value: sd, tested: v?.standardDeviationInterval && velocityScatter },
    velocityCount: v?.count,
    ...(mixedCartridges && { mixedCartridges }),
  }
}

/** A size as compared; `distance` where all of it was shot at one. */
const sizeOf = (
  s: (Size | PooledSize) | undefined,
  distance: Si<'length'> | undefined,
): Estimate<'angle'> | undefined =>
  s?.angle === undefined
    ? undefined
    : {
        value: s.angle,
        ...(s.length !== undefined && distance !== undefined && { onTarget: { length: s.length, distance } }),
      }

/** A CEP as compared, tested in angle. */
function cepOf(
  s: Pick<GroupStats, 'cep' | 'cepScatter' | 'estimated'> | Pick<PooledStats, 'cep' | 'cepScatter' | 'estimated'>,
  distance: Si<'length'> | undefined,
): Estimate<'angle', Scatter> | undefined {
  const cep = sizeOf(s.cep, distance)
  // shots put on one place would make the scatter look smaller than anybody measured
  return cep && { ...cep, tested: s.estimated ? undefined : s.cepScatter }
}

/** Whether `g` has a size on the target but no distance to compare it at. */
const lacksDistance = (g: GroupStats) => g.extremeSpread !== undefined && g.distance === undefined

/** What tells that some of `groups` have a size but no distance, and that size where only one group has any. */
function withoutDistance(groups: readonly GroupStats[]): Pick<Summary, 'noDistance' | 'lengths' | 'estimated'> {
  if (!groups.some(lacksDistance)) return {}
  const [only, ...others] = groups.filter((g) => g.extremeSpread !== undefined)
  if (!only || others.length > 0) return { noDistance: true }
  const { extremeSpread, meanRadius, cep, estimated } = only
  const lengths = { extremeSpread: extremeSpread?.length, meanRadius: meanRadius?.length, cep: cep?.length }
  return { noDistance: true, lengths, estimated }
}

/** A group to compare. */
export function groupSummary(g: GroupStats): Summary {
  return {
    shotCount: { value: si(countedShots(g)) },
    misses: g.missCount,
    measured: g.measured,
    estimated: g.estimated,
    groupSizes: [g.shotCount],
    extremeSpread: sizeOf(g.extremeSpread, g.distance),
    meanRadius: sizeOf(g.meanRadius, g.distance),
    cep: cepOf(g, g.distance),
    ...velocityEstimates(g),
    ...withoutDistance([g]),
  }
}

/** A session to compare: its groups pooled and all its velocities. */
export function sessionSummary(s: SessionStats): Summary {
  const p = s.pooled
  // pooled sizes have a length only when their groups share this distance
  const distance = s.groups.find((g) => g.extremeSpread?.angle !== undefined)?.distance
  return {
    shotCount: { value: si(s.groups.reduce((a, g) => a + countedShots(g), 0)) },
    misses: s.groups.reduce((a, g) => a + g.missCount, 0),
    measured: s.groups.some((g) => g.measured),
    estimated: p.estimated,
    groupSizes: p.groupCount > 0 ? p.groupSizes : undefined,
    extremeSpread: sizeOf(p.meanExtremeSpread, distance),
    meanRadius: sizeOf(p.meanRadius, distance),
    cep: cepOf(p, distance),
    ...velocityEstimates(s),
    ...withoutDistance(s.groups),
  }
}

/** The metrics with a test, in row order. */
export const testedMetrics: readonly TestedMetric[] = ['cep', 'velocityMean', 'velocitySd']
const isTested = (metric: Metric): metric is TestedMetric => testedMetrics.some((m) => m === metric)

/** What the test of a spread between A and `s` reads; undefined where it is not tested. */
const scattersOf = (metric: 'cep' | 'velocitySd', a: Summary, s: Summary) =>
  testableScatter(a[metric]?.tested, s[metric]?.tested)
const meansOf = (a: Summary, s: Summary) => testableMeans(a.velocityMean?.tested, s.velocityMean?.tested)

/** The probability of the difference of `metric` between A and `s` where there is none; undefined where it is not tested. */
export function chanceOf(metric: TestedMetric, a: Summary, s: Summary): number | undefined {
  const delta = (s[metric]?.value ?? 0) - (a[metric]?.value ?? 0)
  if (metric === 'velocityMean') {
    const means = meansOf(a, s)
    return means && meanChance(...means, delta)
  }
  const scatters = scattersOf(metric, a, s)
  return scatters && spreadChance(...scatters, delta)
}

const smallerCount = (a: Summary, b: Summary) => Math.min(a.velocityCount ?? 0, b.velocityCount ?? 0)

/** The shots or velocities `metric` is from; a CEP leaves out groups of one shot. */
const countOf = (metric: Metric, s: Summary) =>
  metric === 'cep' ? (s.groupSizes ?? []).reduce((a, n) => a + n, 0) : (s.velocityCount ?? 0)

/** Whether every reading behind `metric` is the same, for a CEP also no single shot of another group, which it leaves out. An interval without width does not say so for a session, whose groups may each have another value. */
const allEqual = (metric: Metric, s: Summary) =>
  metric === 'cep'
    ? s.groupSizes?.length === 1 &&
      s.groupSizes[0] === s.shotCount.value - (s.misses ?? 0) &&
      (s.cep?.value ?? 1) < 1e-9
    : s.velocityEs !== undefined && s.velocityEs.value < 1e-9

/** Whether equal readings are why a value cannot be tested: there are shots enough on both sides. */
const equalReadings = (metric: Metric, a: Summary, s: Summary): boolean =>
  Math.min(countOf(metric, a), countOf(metric, s)) >= smallSampleShots && (allEqual(metric, a) || allEqual(metric, s))

/** The entry of a difference in `metric` that the test at `limit` does not find. */
function notShown(metric: TestedMetric, a: Summary, s: Summary, limit: number): Cell {
  if (metric === 'velocityMean') {
    const means = meansOf(a, s)
    return {
      meaningful: false,
      ...(smallerCount(a, s) < smallSampleShots && { tooFew: true }),
      ...(means && { shownAbove: meanShownAbove(...means, limit) }),
    }
  }
  const scatters = scattersOf(metric, a, s)
  return { meaningful: false, ...(scatters && spreadUnclear(...scatters, limit) && { tooFew: true }) }
}

/** Whether the difference of `metric` between A and `s` is meaningful at `limit`, or the shots are too few to tell. */
function judged(metric: Metric, a: Summary, s: Summary, limit: number): Cell {
  if (!a[metric] || !s[metric] || !isTested(metric)) return {}
  if (metric === 'cep' && (a.estimated || s.estimated)) return {}
  const chance = chanceOf(metric, a, s)
  if (chance === undefined) return equalReadings(metric, a, s) ? { noSpread: true } : { tooFew: true }
  return chance <= limit ? { meaningful: true } : notShown(metric, a, s, limit)
}

/** The shot counts a value that grows with them is from; one number when all groups have it, since the mean over groups is then the same. */
function countsBehind(metric: Metric, s: Summary): readonly number[] {
  if (metric === 'velocityEs') return [s.velocityCount ?? 0]
  if (metric !== 'extremeSpread' && metric !== 'meanRadius') return []
  const sizes = (s.groupSizes ?? []).toSorted((a, b) => a - b)
  return sizes[0] === sizes.at(-1) ? sizes.slice(0, 1) : sizes
}

/** `length` when every subject with a value of `metric` has it as a size from one and the same distance, or as one without a distance when none has a value; else the kind of the metric. */
function kindOf(metric: Metric, subjects: readonly Summary[]): MetricKind {
  const sizes = subjects.flatMap((s) => (s[metric] ? [s[metric].onTarget] : []))
  if (sizes.length === 0 && subjects.some((s) => s.lengths?.[metric] !== undefined)) return 'length'
  const distance = sizes[0]?.distance
  return distance !== undefined && sizes.every((x) => x && sameDistance(x.distance, distance))
    ? 'length'
    : kinds[metric]
}

/** That `metric` counts from all places, some of which are estimated in `s`. */
const aboutIn = (metric: Metric, s: Summary): Pick<Cell, 'estimated'> =>
  s.estimated && (metric === 'cep' || metric === 'meanRadius' || metric === 'extremeSpread') ? { estimated: true } : {}

/** The entry of `s` against `a`, judged at `limit`, or without `a` that of A itself. */
function cell(
  { metric, kind, limit }: Pick<Row, 'metric' | 'kind'> & { limit: number },
  a: Summary | undefined,
  s: Summary,
): Cell {
  const [base, x] = [a?.[metric], s[metric]]
  const length = s.lengths?.[metric]
  const about = aboutIn(metric, s)
  if (!x) return length === undefined ? {} : { length, ...about }
  const valueOf = (e: Estimate<MetricKind>) => (kind === 'length' ? (e.onTarget?.length ?? e.value) : e.value)
  const value = valueOf(x)
  if (!a || !base) return { value, ...about }
  const unequal = countsBehind(metric, a).join() !== countsBehind(metric, s).join()
  return {
    value,
    ...about,
    delta: si(value - valueOf(base)),
    ...judged(metric, a, s, limit),
    ...(unequal && { unequalShots: true }),
  }
}

/** Rows of `subjects` (2 to 4, baseline A first), one per metric; each CEP, velocity mean and velocity SD is tested against A, all of them at one limit, so that at most 5 of 100 comparisons show a difference where there is none. */
export function compare(subjects: readonly Summary[]): Row[] {
  const [base] = subjects
  if (!base || subjects.length < 2 || subjects.length > 4)
    throw new InputError({ code: 'subject-count', params: { count: subjects.length } })
  const limit = limitOf(testedMetrics.flatMap((m) => subjects.slice(1).flatMap((s) => chanceOf(m, base, s) ?? [])))
  return metrics.map((metric) => {
    const kind = kindOf(metric, subjects)
    return { metric, kind, cells: subjects.map((s, i) => cell({ metric, kind, limit }, i === 0 ? undefined : base, s)) }
  })
}

/** The rows where some subject differs meaningfully from A. */
export const onlyDifferences = (rows: readonly Row[]): Row[] => rows.filter((r) => r.cells.some((c) => c.meaningful))
