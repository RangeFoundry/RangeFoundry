/** The stray shots that decide what compare says: one far from the others, without which a difference is not shown, or which makes a value much larger where none is shown. */
import type { Group } from '@rangefoundry/session-model'
import { ellipticalCep, ellipticalDegreesOfFreedom, onBulls } from '@rangefoundry/shot-groups'
import { fSurvival } from '@rangefoundry/statistics'
import { si } from '@rangefoundry/units'
import { chanceOf, type Summary, testedMetrics } from './compare.ts'
import { limitOf, scatterOf, type TestedMetric } from './difference-test.ts'
import { type Faces, faceOf } from './stats.ts'

/** What was compared: a group, or the groups of a session, with its summary. */
export interface Compared {
  summary: Summary
  groups: readonly Group[]
}

/** A shot, or with `velocity` a velocity, by its place in the lists of its group. */
interface Place {
  group: Group
  /** From 1, as the lists of the group number them. */
  number: number
  velocity: boolean
}

/** The stray shot a shown difference rests on, or that makes a value much larger where no difference is shown. */
export interface StrayShot extends Place {
  metric: TestedMetric
  /** The compared whose difference from A rests on the shot, by its index; undefined where the shot only makes the value of its own compared much larger. */
  subject: number | undefined
  /** The compared the shot is of, by its index. */
  of: number
}

/** A shot lies far from the others when at most this share of setups with normal scatter has one as far out; at 0.2 nearly every flyer is found, and few normal shots are. */
const strayShare = 0.2

/** A stray shot makes a value much larger when that is more than this many times what it is without the shot; a velocity SD needs more, as chance alone moves it further. Of two loads with 10 normal shots each, 3 in 100 have such a shot, and 4 in 100 such a velocity; with 20 hardly any. */
const muchLarger = { cep: 1.4, velocitySd: 1.75 }

/** Of fewer shots or velocities, chance alone often makes one look as if it did. */
const enoughToTell = 10

/** Whether one of `count` shots is stray: its share of the squares against the variance of the others, from `df` degrees of freedom. As if all scatter were on one line, which is careful for a round group. */
const isStray = (square: number, variance: number, df: number, count: number) =>
  count * fSurvival(square / variance, 1, df) <= strayShare

/** The values of a subject without one stray shot. */
interface LeftOut extends Place {
  /** The shots or velocities it is one of. */
  count: number
  without: Partial<Summary>
}

const sum = (values: readonly number[]) => values.reduce((a, x) => a + x, 0)

/** What one of `n` values away from their mean adds to their sum of squares, as a factor of its distance squared: 0 for a single one. */
const weight = (n: number) => (n > 1 ? n / (n - 1) : 0)

/** The CEP without each stray shot in turn, as `pooledGroupStatistics` works it out: in angle, each group about its own centre. */
function withoutShots(groups: readonly Group[], faces: Faces | undefined): LeftOut[] {
  const centred = groups.map((group) => {
    const { distance } = group
    const numbered = group.shots.map((s, i) => ({ ...s, number: i + 1 }))
    const counted = onBulls(faceOf(group, faces), numbered, group.aim).shots.filter((s) => !s.excluded)
    const n = counted.length
    if (distance === undefined || n < 2) return []
    const [cx, cy] = [sum(counted.map((s) => s.x)) / n, sum(counted.map((s) => s.y)) / n]
    return counted.map((s) => ({ group, number: s.number, n, x: (s.x - cx) / distance, y: (s.y - cy) / distance }))
  })
  const shots = centred.flat()
  const [xx, xy, yy] = [
    sum(shots.map((s) => s.x * s.x)),
    sum(shots.map((s) => s.x * s.y)),
    sum(shots.map((s) => s.y * s.y)),
  ]
  // each group has one degree less than shots, and each shot is one of n
  const df = Math.round(sum(shots.map((s) => 1 - 1 / s.n))) - 1
  if (df < 1) return []
  return shots.flatMap((shot) => {
    const { group, number, n, x, y } = shot
    const w = weight(n)
    const c = { xx: (xx - w * x * x) / df, xy: (xy - w * x * y) / df, yy: (yy - w * y * y) / df }
    const degreesOfFreedom = ellipticalDegreesOfFreedom(c, df)
    if (!isStray(w * (x * x + y * y), c.xx + c.yy, degreesOfFreedom, shots.length)) return []
    const tested = scatterOf(centred.map((own) => own.filter((s) => s !== shot)))
    return [
      {
        group,
        number,
        velocity: false,
        count: shots.length,
        without: { cep: { value: si(ellipticalCep(c)), tested } },
      },
    ]
  })
}

/** The mean and the SD of the velocities without each stray one in turn: the mean of all, the SD within the groups. */
function withoutVelocities(groups: readonly Group[]): LeftOut[] {
  const strings = groups.map((group) => {
    const own = (group.velocities ?? []).flatMap((r, i) =>
      r.excluded || r.coldBore ? [] : [{ group, number: i + 1, v: r.velocity }],
    )
    const mean = sum(own.map((r) => r.v)) / own.length
    return own.map((r) => ({ ...r, n: own.length, off: r.v - mean }))
  })
  const read = strings.flat()
  const count = read.length - 1
  const mean = sum(read.map((r) => r.v)) / read.length
  const squares = sum(read.map((r) => (r.v - mean) ** 2))
  const within = sum(read.map((r) => r.off ** 2))
  const df = Math.round(sum(read.map((r) => 1 - 1 / r.n)))
  return read.flatMap((one) => {
    const { group, number, v, n, off } = one
    const own = n > 1 ? df - 1 : df
    if (own < 1) return []
    // not below 0 by rounding
    const sd2 = Math.max((within - weight(n) * off ** 2) / own, 0)
    if (!isStray(weight(n) * off ** 2, sd2, own, read.length)) return []
    const variance = Math.max((squares - weight(read.length) * (v - mean) ** 2) / (count - 1) / count, 0)
    const without = {
      velocityMean: {
        value: si<'velocity'>((mean * read.length - v) / count),
        tested: { variance, degreesOfFreedom: count - 1 },
      },
      // as its interval, from 2 degrees of freedom
      velocitySd:
        own < 2
          ? undefined
          : {
              value: si<'velocity'>(Math.sqrt(sd2)),
              tested: scatterOf(strings.map((all) => all.flatMap((r) => (r === one ? [] : [{ x: r.v, y: 0 }])))),
            },
    }
    return [{ group, number, velocity: true, count: read.length, without }]
  })
}

/** The probability of a tested difference to A, by its metric and subject. */
interface Chance {
  metric: TestedMetric
  subject: number
  chance: number | undefined
}

/** Every tested difference to A, the first of `summaries`. */
const chancesOf = (summaries: readonly Summary[]): Chance[] =>
  testedMetrics.flatMap((metric) =>
    summaries
      .slice(1)
      .map((s, i) => ({ metric, subject: i + 1, chance: summaries[0] && chanceOf(metric, summaries[0], s) })),
  )

const limitAmong = (all: readonly Chance[]) => limitOf(all.flatMap((c) => c.chance ?? []))

/** For each CEP and velocity SD in a comparison that shows no difference: the stray shot that makes it much larger; of several, the one that does so most. */
function enlarging(
  summaries: readonly Summary[],
  left: readonly (LeftOut & { of: number })[],
  isShown: (metric: TestedMetric, subject: number) => boolean,
): StrayShot[] {
  return summaries.flatMap((own, of) =>
    (['cep', 'velocitySd'] as const).flatMap((metric) => {
      const value = own[metric]?.value
      const compared = summaries.flatMap((s, i) => (i > 0 && s[metric] && (of === 0 || of === i) ? [i] : []))
      if (value === undefined || !summaries[0]?.[metric] || compared.every((i) => isShown(metric, i))) return []
      const [most] = left
        .flatMap((l) => {
          const rest = l.without[metric]?.value
          if (l.of !== of || l.count < enoughToTell || rest === undefined) return []
          return value > muchLarger[metric] * rest ? [{ ...l, rest }] : []
        })
        .toSorted((x, y) => x.rest - y.rest)
      return most
        ? [{ group: most.group, number: most.number, velocity: most.velocity, metric, subject: undefined, of }]
        : []
    }),
  )
}

/** For each difference that `compare` shows between A, the first, and another: the stray shot of either without which the whole comparison would not show it; of several, the one that takes most of it away. Where it shows none: the stray shots that make a value much larger. A hint to look at the shot, no reason to exclude it. */
export function strayShots(subjects: readonly Compared[], faces?: Faces): StrayShot[] {
  const summaries = subjects.map((s) => s.summary)
  const all = chancesOf(summaries)
  const limit = limitAmong(all)
  const isShown = (c: Chance) => c.chance !== undefined && c.chance <= limit
  const left = subjects.flatMap(({ groups, summary }, of) =>
    // a CEP from estimated places is not tested, with or without a shot
    [...(summary.estimated ? [] : withoutShots(groups, faces)), ...withoutVelocities(groups)].map((l) => {
      const own = (s: Summary) => ({ ...s, ...l.without, ...(s.mixedCartridges && { velocityMean: undefined }) })
      const anew = chancesOf(summaries.map((s, i) => (i === of ? own(s) : s)))
      const newLimit = limitAmong(anew)
      // above 1 a difference is not shown any more
      return { ...l, of, by: anew.map((c) => (c.chance ?? Number.POSITIVE_INFINITY) / newLimit) }
    }),
  )
  const decisive = all.flatMap((c, i) => {
    const { metric, subject } = c
    if (!isShown(c)) return []
    const [most] = left
      .filter((l) => (l.of === 0 || l.of === subject) && Object.hasOwn(l.without, metric) && (l.by[i] ?? 0) > 1)
      .toSorted((x, y) => (y.by[i] ?? 0) - (x.by[i] ?? 0))
    return most
      ? [{ group: most.group, number: most.number, velocity: most.velocity, metric, subject, of: most.of }]
      : []
  })
  const larger = enlarging(summaries, left, (metric, subject) =>
    all.some((c) => c.metric === metric && c.subject === subject && isShown(c)),
  )
  const isNamed = (s: StrayShot) =>
    decisive.some((d) => d.metric === s.metric && d.of === s.of && d.group === s.group && d.number === s.number)
  return [...decisive, ...larger.filter((s) => !isNamed(s))]
}
