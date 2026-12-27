import type { Group, Session } from '@rangefoundry/session-model'
import { InputError, studentTwoSidedQuantile } from '@rangefoundry/statistics'
import { si, toSi } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { scatterOf, spreadChance } from '../src/difference-test.ts'
import {
  compare,
  groupStats,
  groupSummary,
  metrics,
  onlyDifferences,
  type Row,
  type Summary,
  sessionStats,
  sessionSummary,
  smallestOf,
} from '../src/index.ts'

const mm = (value: number) => toSi('length', value)
const ms = (value: number) => toSi('velocity', value)
const m100 = toSi('length', 100_000)

/** A group of 5 shots on a cross of half-width `r` mm with the given velocities. */
const cross = (id: string, r: number, velocities: number[]): Group => ({
  id,
  name: id,
  cartridgeId: 'c',
  distance: m100,
  aim: { x: mm(0), y: mm(0) },
  shots: [
    [0, 0],
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ].map(([x = 0, y = 0]) => ({ x: mm(x), y: mm(y) })),
  velocities: velocities.map((v) => ({ velocity: ms(v) })),
})

const tight = cross('tight', 2, [800, 801, 799, 800, 800])
const loose = cross('loose', 20, [780, 820, 760, 840, 800])
const alike = cross('alike', 2.1, [800, 801, 799, 801, 799])

/** Every shot and velocity of `g` three times: enough of them to tell. */
const thrice = (g: Group): Group => ({
  ...g,
  shots: [g.shots, g.shots, g.shots].flat(),
  velocities: [g.velocities ?? [], g.velocities ?? [], g.velocities ?? []].flat(),
})

const summary = (g: Group) => groupSummary(groupStats(g))
const sessionOf = (...groups: Group[]) => sessionSummary(sessionStats({ id: 's', date: '2026-12-20', groups }))
function row(rows: Row[], metric: Row['metric']): Row {
  const r = rows.find((x) => x.metric === metric)
  if (!r) throw new Error(`no row ${metric}`)
  return r
}

it('has no angles for a group without a distance', () => {
  const { distance: _, ...nowhere } = tight
  expect(summary(nowhere)).toMatchObject({ extremeSpread: undefined, meanRadius: undefined, cep: undefined })
  expect(summary(nowhere).velocityMean).toEqual(summary(tight).velocityMean)
})

it('gives a size without a distance as a length to show, and compares it with nothing', () => {
  const { distance: _, ...nowhere } = loose
  const rows = compare([summary(tight), summary(nowhere), sessionOf(nowhere), sessionOf(nowhere, tight)])
  const [a, b, one, both] = row(rows, 'extremeSpread').cells
  expect([a?.value, both?.value].map((x) => x?.toFixed(9))).toEqual(['0.004000000', '0.004000000'])
  expect([b, one]).toEqual([{ length: expect.closeTo(0.04, 9) }, { length: expect.closeTo(0.04, 9) }])
  // none has a distance: still a size
  expect(row(compare([summary(nowhere), summary(nowhere)]), 'cep')).toMatchObject({
    kind: 'length',
    cells: [{ length: expect.any(Number) }, { length: expect.any(Number) }],
  })
})

it('has no velocity mean and no extreme spread of a session with several cartridges or an unknown one', () => {
  const { cartridgeId: _, ...unknown } = loose
  const same = sessionOf(tight, loose)
  expect(same.mixedCartridges).toBeUndefined()
  expect(same.velocityEs?.value).toBeCloseTo(80, 9)
  for (const other of [{ ...loose, cartridgeId: 'other' }, unknown]) {
    const mixed = sessionOf(tight, other)
    expect(mixed).toMatchObject({ mixedCartridges: true, velocityMean: undefined, velocityEs: undefined })
    // the SD is within groups
    expect(mixed.velocitySd).toEqual(same.velocitySd)
  }
  expect(sessionOf(unknown, unknown).mixedCartridges).toBe(true)
  // one string is one load, whatever the groups without velocities say
  expect(sessionOf(unknown, { ...tight, velocities: [] }).velocityMean?.value).toBeCloseTo(800, 9)
})

const crossAt = (r: number, distance?: number): Group => {
  const { distance: _, ...group } = cross(`${r}`, r, [])
  return distance === undefined ? group : { ...group, distance: si(distance) }
}
const smallest = (...groups: Group[]) => smallestOf(groups.map((g) => groupStats(g)))

describe('the smallest group of a session', () => {
  it('is the one with the smallest size where all have one distance', () => {
    expect(smallest(crossAt(20, 100), crossAt(5, 100))).toMatchObject({
      by: 'length',
      group: { extremeSpread: { length: expect.closeTo(0.01, 9) } },
    })
  })

  it('goes by the angle between distances: 10 mm at 25 m is larger than 20 mm at 100 m', () => {
    expect(smallest(crossAt(5, 25), crossAt(10, 100))).toMatchObject({
      by: 'angle',
      group: { extremeSpread: { angle: expect.closeTo(0.0002, 9) } },
    })
  })

  it('leaves out a group without a distance as soon as another has one', () => {
    expect(smallest(crossAt(2), crossAt(20, 100), crossAt(10, 100))).toMatchObject({
      by: 'length',
      group: { extremeSpread: { length: expect.closeTo(0.02, 9) } },
    })
    expect(smallest(crossAt(2), crossAt(20))).toMatchObject({
      by: 'length',
      group: { extremeSpread: { length: expect.closeTo(0.004, 9) } },
    })
    expect(smallest()).toBeUndefined()
  })

  it('is one of under 5 shots only where all are', () => {
    const three = (r: number) => ({ ...crossAt(r, 100), shots: crossAt(r, 100).shots.slice(0, 3) })
    expect(smallest(three(2), crossAt(20, 100))).toMatchObject({ group: { shotCount: 5 } })
    expect(smallest(three(5), three(2))).toMatchObject({
      group: { shotCount: 3, extremeSpread: { length: expect.closeTo(0.004, 9) } },
    })
  })
})

describe('compare', () => {
  const rows = compare([summary(tight), summary(loose), summary(alike)])
  const clear = compare([tight, loose, alike].map((g) => summary(thrice(g))))

  it('has one row per metric, baseline A first without a delta', () => {
    expect(rows.map((r) => r.metric)).toEqual([...metrics])
    for (const r of rows) {
      expect(r.cells).toHaveLength(3)
      expect(r.cells[0]?.delta).toBeUndefined()
      expect(r.cells[0]?.meaningful).toBeUndefined()
    }
    expect(row(rows, 'cep').kind).toBe('length')
    expect(row(rows, 'velocitySd').kind).toBe('velocity')
    expect(row(rows, 'shotCount').cells.map((c) => c.value)).toEqual([5, 5, 5])
  })

  it('compares a score the caller sets, empty where a subject has none', () => {
    const scored = compare([{ ...summary(tight), score: { value: si(48) } }, summary(loose)])
    expect(row(scored, 'score').cells).toEqual([{ value: 48 }, {}])
  })

  it('has the delta to A in the row unit', () => {
    const [a, b] = row(rows, 'extremeSpread').cells
    // ES 4 mm against 40 mm, all at 100 m
    expect(a?.value).toBeCloseTo(0.004, 9)
    expect(b?.value).toBeCloseTo(0.04, 9)
    expect(b?.delta).toBeCloseTo(0.036, 9)
    expect(row(rows, 'velocityMean').cells[1]?.delta).toBeCloseTo(0, 9)
  })

  it('marks a difference meaningful only where a test finds one', () => {
    expect(row(clear, 'cep').cells.map((c) => c.meaningful)).toEqual([undefined, true, false])
    expect(row(clear, 'velocitySd').cells.map((c) => c.meaningful)).toEqual([undefined, true, false])
    expect(row(clear, 'velocityMean').cells.map((c) => c.meaningful)).toEqual([undefined, false, false])
    // not tested, no judgement
    expect(row(clear, 'extremeSpread').cells[1]?.meaningful).toBeUndefined()
  })

  it('keeps only the rows with a meaningful difference', () => {
    expect(onlyDifferences(clear).map((r) => r.metric)).toEqual(['cep', 'velocitySd'])
    expect(onlyDifferences(compare([summary(tight), summary(alike)]))).toEqual([])
  })

  it('takes 2 to 4 subjects', () => {
    const s = summary(tight)
    expect(() => compare([s])).toThrow(InputError)
    expect(() => compare([s, s, s, s, s])).toThrow(InputError)
    expect(compare([s, s, s, s])[0]?.cells).toHaveLength(4)
  })

  it('leaves cells empty where a subject has no value', () => {
    const bare: Summary = { shotCount: { value: toSi('count', 1) } }
    const r = compare([bare, summary(tight)])
    expect(row(r, 'cep').cells).toEqual([{}, { value: summary(tight).cep?.onTarget?.length }])
    expect(row(r, 'shotCount').cells[1]).toEqual({ value: 5, delta: 4 })
  })
})

const at = (g: Group, metres: number) => groupSummary(groupStats({ ...g, distance: si(metres) }))
const es = (...subjects: Summary[]) => row(compare(subjects), 'extremeSpread')
const verdicts = (metres: number) => compare([at(tight, 100), at(loose, metres)]).map((r) => r.cells[1]?.meaningful)

describe('compare at different distances', () => {
  it('has sizes as angles', () => {
    const { kind, cells } = es(at(tight, 100), at(tight, 50))
    expect(kind).toBe('angle')
    expect(cells.map((c) => c.value?.toFixed(9))).toEqual(['0.000040000', '0.000080000'])
    expect(cells[1]?.delta).toBeCloseTo(4e-5, 9)
  })

  it('goes by the groups with a size, and takes 50 yd typed and converted for one distance', () => {
    const bare = { ...tight, shots: tight.shots.slice(0, 1) }
    expect(es(at(tight, 100), at(bare, 50)).kind).toBe('length')
    expect(es(at(tight, 45.72), at(loose, 50 * 0.9144 + 1e-14)).kind).toBe('length')
  })

  it('judges the same in both', () => {
    expect(verdicts(100)).toEqual(verdicts(100.001))
  })

  it('has a session with groups at two distances as angles', () => {
    const mixed = sessionSummary(sessionStats(session('m', [tight, { ...loose, distance: si(50) }])))
    const one = sessionSummary(sessionStats(session('o', [tight, alike])))
    expect(es(one, one).kind).toBe('length')
    // a group whose distance is not known has no part in the pooled sizes
    const { distance: _, ...nowhere } = loose
    const partly = sessionSummary(sessionStats(session('p', [nowhere, tight])))
    expect(es(partly, one).kind).toBe('length')
    expect(es(one, mixed).kind).toBe('angle')
    expect(es(mixed, mixed).kind).toBe('angle')
  })
})

const session = (id: string, groups: Group[]): Session => ({ id, date: '2026-12-20', distance: m100, groups })

/** `n` shots around a circle of `r` mm, with velocities 2 m/s apart. */
const ring = (n: number, r: number, v = 800): Group => ({
  id: `ring${n}`,
  name: 'ring',
  cartridgeId: 'c',
  distance: m100,
  aim: { x: mm(0), y: mm(0) },
  shots: Array.from({ length: n }, (_, i) => ({
    x: mm(r * Math.cos((2 * Math.PI * i) / n)),
    y: mm(r * Math.sin((2 * Math.PI * i) / n)),
  })),
  velocities: Array.from({ length: n }, (_, i) => ({ velocity: ms(v + (i % 2) * 2) })),
})
const against = (a: Summary, b: Summary, metric: Row['metric']) => row(compare([a, b]), metric).cells[1]

/** The first count of equal groups or strings whose `metric` is not too few to tell, `setups` of them compared. */
const enough = (metric: Row['metric'], of: (n: number) => Summary, setups = 2) => {
  const few = (n: number) => row(compare(Array.from({ length: setups }, () => of(n))), metric).cells[1]?.tooFew === true
  const n = Array.from({ length: 60 }, (_, i) => i + 3).find((x) => !few(x)) ?? 0
  // and from there on
  expect([n + 1, n + 5].some(few)).toBe(false)
  return n
}

const round = (n: number) => summary(ring(n, 5))
const shotsOnly = (n: number) => summary({ ...ring(n, 5), velocities: [] })

describe('compare with few shots', () => {
  it('says too few until a spread twice as large would be found in 8 of 10 cases', () => {
    expect([enough('cep', shotsOnly), enough('cep', round), enough('cep', round, 4)]).toEqual([12, 16, 20])
    expect([enough('velocitySd', round), enough('velocitySd', round, 4)]).toEqual([33, 41])
    // strung in a line: distances from the centre vary more
    expect(enough('cep', line)).toBe(29)
  })

  it('says above which difference two velocity means would have stood out', () => {
    const a = summary(ring(10, 5))
    const above = against(a, a, 'velocityMean')?.shownAbove ?? 0
    // three values tested, none differs: t(1 - 0.05 / 6, 18) = 2.639, SD 1.054 m/s, times sqrt(2 / 10)
    expect(above).toBeCloseTo(1.244, 3)
    expect(against(a, summary(ring(10, 5, 800 + above - 0.01)), 'velocityMean')?.meaningful).toBe(false)
    expect(against(a, summary(ring(10, 5, 800 + above + 0.01)), 'velocityMean')?.meaningful).toBe(true)
    expect(against(a, a, 'cep')?.shownAbove).toBeUndefined()
  })

  it('says too few for the mean below 5 velocities, and where a value has no interval yet', () => {
    expect(against(summary(ring(4, 5)), summary(ring(12, 5)), 'velocityMean')?.tooFew).toBe(true)
    expect(against(summary(ring(5, 5)), summary(ring(12, 5)), 'velocityMean')?.tooFew).toBeUndefined()
    const two = against(summary(ring(2, 5)), summary(ring(12, 5)), 'velocitySd')
    expect(two?.tooFew).toBe(true)
    expect(two?.meaningful).toBeUndefined()
  })

  it.each([
    [2, 800],
    [3, 800.1],
  ])('takes %i equal readings of %f m/s and equal holes for no certain result', (n, v) => {
    const same = (speed: number, x: number) =>
      summary({
        ...ring(n, 0),
        shots: Array.from({ length: n }, () => ({ x: mm(x), y: mm(1.3) })),
        velocities: Array.from({ length: n }, () => ({ velocity: ms(speed) })),
      })
    const rows = compare([same(v, 1.1), same(v + 1, 2.3)])
    expect(onlyDifferences(rows)).toEqual([])
    expect(row(rows, 'velocityMean').cells[1]?.tooFew).toBe(true)
    expect(row(rows, 'cep').cells[1]?.tooFew).toBe(true)
  })

  it('has no velocity spread from one velocity', () => {
    expect(summary(ring(1, 5)).velocityEs).toBeUndefined()
  })
})

/** `n` shots on one upright line. */
const line = (n: number) =>
  summary({ ...ring(n, 5), shots: Array.from({ length: n }, (_, i) => ({ x: mm(0), y: mm(i) })) })

it('takes the smaller count, whichever side it is on', () => {
  expect(against(line(10), summary(ring(40, 2.5)), 'cep')?.tooFew).toBe(true)
  expect(against(summary(ring(40, 2.5)), line(10), 'cep')?.tooFew).toBe(true)
})

it('shares one limit among all values and setups', () => {
  // the chance of these two means is between 0.05 / 9 and 0.05 / 3
  const [a, b] = [summary(ring(10, 5)), summary(ring(10, 5, 801.35))]
  expect(against(a, b, 'velocityMean')?.meaningful).toBe(true)
  expect(row(compare([a, b, a, a]), 'velocityMean').cells[1]?.meaningful).toBe(false)
})

it('asks more of a mean of few velocities against one of many', () => {
  // Welch's test alone would find 2 velocities 1.5 m/s from 50 others
  const two = summary({ ...ring(2, 5), velocities: [{ velocity: ms(803) }, { velocity: ms(803.2) }] })
  expect(against(summary(ring(50, 5)), two, 'velocityMean')?.meaningful).toBe(false)
})

it('says of which subject a group has no distance', () => {
  const { distance: _, ...nowhere } = ring(5, 5)
  expect(summary(nowhere).noDistance).toBe(true)
  expect(summary(ring(5, 5)).noDistance).toBeUndefined()
  expect(summary({ ...nowhere, shots: nowhere.shots.slice(0, 1) }).noDistance).toBeUndefined()
  expect(of(ring(5, 5), nowhere).noDistance).toBe(true)
})

/** 25 shots, all with one velocity. */
const still = (v: number) => summary({ ...ring(25, 5), velocities: ring(25, 5).shots.map(() => ({ velocity: ms(v) })) })

describe('compare with equal readings', () => {
  it('says of 25 equal readings that they have no spread, not that they are too few', () => {
    const rows = compare([still(800), still(820)])
    for (const metric of ['velocityMean', 'velocitySd'] as const) {
      const { delta: _, ...judgement } = row(rows, metric).cells[1] ?? {}
      expect(judgement).toEqual({ value: metric === 'velocityMean' ? 820 : 0, noSpread: true })
    }
    expect(row(rows, 'cep').cells[1]).toMatchObject({ meaningful: false })
    // one side is enough, but not against a single velocity, which has no interval yet
    expect(against(still(800), summary(ring(25, 5)), 'velocityMean')?.noSpread).toBe(true)
    expect(against(still(800), summary(ring(1, 5)), 'velocityMean')).toMatchObject({ tooFew: true })
  })
})

const of = (...groups: Group[]) => sessionSummary(sessionStats(session('s', groups)))

/** Two shots with one velocity. */
const pair = (v: number) => {
  const group = ring(2, 5)
  return { ...group, velocities: group.shots.map(() => ({ velocity: ms(v) })) }
}

describe('compare of sessions with equal readings', () => {
  it('does not call readings equal that differ from group to group', () => {
    const steps = of(pair(800), pair(820), pair(840))
    expect(against(steps, of(ring(10, 5)), 'velocitySd')).toMatchObject({ tooFew: true })
    expect(against(of(pair(800), pair(800), pair(800)), of(ring(10, 5)), 'velocityMean')).toMatchObject({
      noSpread: true,
    })
  })

  it('counts for the CEP only the groups it is from', () => {
    const hole = { ...ring(1, 0), shots: [...ring(1, 0).shots, ...ring(1, 0).shots] }
    const singles = [1, 2, 3, 4].map(() => ring(1, 5))
    expect(against(of(hole, ...singles), of(ring(10, 5)), 'cep')).toMatchObject({ tooFew: true })
  })

  it('does not call shots equal while a single one, which the CEP leaves out, lies elsewhere', () => {
    const hole = { ...ring(1, 0), shots: Array.from({ length: 5 }, () => ({ x: mm(0), y: mm(0) })) }
    expect(against(of(hole), of(ring(10, 5)), 'cep')).toMatchObject({ noSpread: true })
    expect(against(of(hole, ring(1, 5)), of(ring(10, 5)), 'cep')).toMatchObject({ tooFew: true })
  })
})

const unequal = (a: Summary, b: Summary) =>
  compare([a, b])
    .filter((r) => r.cells[1]?.unequalShots)
    .map((r) => r.metric)

const scored = (s: Summary): Summary => ({ ...s, score: { value: si(90) }, scoreTenths: { value: si(94.5) } })

describe('compare with unequal shot counts', () => {
  it('marks the values that grow with the count', () => {
    // not the points per shot
    expect(unequal(scored(summary(ring(3, 5))), scored(summary(ring(20, 5))))).toEqual([
      'extremeSpread',
      'meanRadius',
      'velocityEs',
    ])
    expect(unequal(summary(ring(5, 5)), summary(ring(5, 9)))).toEqual([])
  })

  it('goes by the group sizes for the mean sizes of a session', () => {
    expect(unequal(of(ring(5, 5)), of(ring(5, 5), ring(5, 5)))).toEqual(['velocityEs'])
    expect(unequal(of(ring(10, 5)), of(ring(5, 5), ring(5, 5)))).toEqual(['extremeSpread', 'meanRadius'])
  })
})

describe('sessionSummary', () => {
  it('compares sessions on their pooled groups and all velocities', () => {
    const a = sessionSummary(sessionStats(session('a', [tight, { ...tight, id: 't2' }])))
    const b = sessionSummary(sessionStats(session('b', [loose, { ...loose, id: 'l2' }])))
    expect(a.shotCount.value).toBe(10)
    expect(a.cep?.value).toBeCloseTo(summary(tight).cep?.value ?? 0, 9)
    expect(a.extremeSpread?.value).toBeCloseTo(4e-5, 9)
    expect(a.velocityMean?.tested?.degreesOfFreedom).toBe(9)
    // 5 / 4 less for each of the two groups, over both
    expect(a.velocitySd?.tested?.degreesOfFreedom).toBeCloseTo(10 - 2 * (25 / 4 / 10), 9)
    const rows = compare([a, b])
    expect(onlyDifferences(rows).map((r) => r.metric)).toEqual(['cep', 'velocitySd'])
  })

  it('compares a session against a group', () => {
    const s = sessionSummary(sessionStats(session('a', [tight])))
    const rows = compare([s, summary(tight)])
    expect(row(rows, 'cep').cells[1]?.delta).toBeCloseTo(0, 9)
    expect(row(rows, 'cep').cells[1]?.meaningful).toBe(false)
  })

  it('has no size or velocity for an empty session', () => {
    expect(sessionSummary(sessionStats(session('e', [])))).toEqual({
      shotCount: { value: 0 },
      misses: 0,
      measured: false,
      extremeSpread: undefined,
      meanRadius: undefined,
      cep: undefined,
      velocityMean: undefined,
      velocitySd: undefined,
      velocityEs: undefined,
    })
  })
})

it('counts shots for the sizes and velocities for the velocity values, never one for the other', () => {
  const velocities = [800, 803, 806, 809].map((v) => ({ velocity: toSi('velocity', v) }))
  // 5 holes with 5 velocities, against 5 holes with 4
  const [even, fewer] = [ring(5, 10), { ...ring(5, 10), velocities }]
  const rows = compare([summary(even), summary(fewer)])
  expect(row(rows, 'shotCount').cells[1]).toMatchObject({ value: 5, delta: 0 })
  expect(row(rows, 'extremeSpread').cells[1]?.unequalShots).toBeUndefined()
  expect(row(rows, 'velocityEs').cells[1]?.unequalShots).toBe(true)

  // the same 4 velocities beside another number of holes
  const more = { ...ring(8, 10), velocities }
  const other = compare([summary(fewer), summary(more)])
  expect(row(other, 'shotCount').cells[1]).toMatchObject({ value: 8, delta: 3 })
  expect(row(other, 'extremeSpread').cells[1]?.unequalShots).toBe(true)
  expect(row(other, 'velocityEs').cells[1]?.unequalShots).toBeUndefined()

  // a chronograph string alone has no shots and no size
  const string = compare([summary(even), summary({ ...more, shots: [] })])
  expect(row(string, 'shotCount').cells[1]?.value).toBe(0)
  expect(row(string, 'cep').cells[1]).toEqual({})
  expect(row(string, 'velocityMean').cells[1]?.value).toBe(804.5)
})

/** A subject with a velocity mean alone, or with an SD too, from `n` velocities. */
const string = (n: number, mean: number, sd?: number): Summary => ({
  shotCount: { value: si(0) },
  velocityCount: n,
  velocityMean: { value: si(mean), tested: { variance: 1 / n, degreesOfFreedom: n - 1 } },
  velocitySd:
    sd === undefined
      ? undefined
      : {
          value: si(sd),
          // as many velocities on each side of the mean, two distances from it
          tested: scatterOf([
            Array.from({ length: n }, (_, i) => ({ x: sd * (i % 4 < 2 ? 1 : 0.4) * (-1) ** i, y: 0 })),
          ]),
        },
})

/** The degrees of freedom a mean of `few` velocities against one of `many` is tested with, both with an SD of 1: the t behind the difference that would show. */
function meanDegrees(few: number, many: number): number {
  const above = against(string(few, 800), string(many, 800), 'velocityMean')?.shownAbove ?? 0
  const t = above / Math.sqrt(1 / few + 1 / many)
  return (
    Array.from({ length: 200 }, (_, i) => i + 1).find((df) => studentTwoSidedQuantile(0.95, df) <= t * (1 + 1e-9)) ?? 0
  )
}

describe('the limit of a comparison', () => {
  it('goes up step by step: what the smallest chance leaves counts for the next', () => {
    // 10 velocities each, the means 1.01 apart: a chance of 0.037, between 0.05 / 2 and 0.05
    const near = 801.01
    expect(against(string(10, 800, 1), string(10, near, 1), 'velocityMean')?.meaningful).toBe(false)
    // the same means beside SDs that surely differ
    const rows = compare([string(10, 800, 1), string(10, near, 9)])
    expect(row(rows, 'velocitySd').cells[1]?.meaningful).toBe(true)
    expect(row(rows, 'velocityMean').cells[1]?.meaningful).toBe(true)
  })
})

it('claims no difference in a spread that goes against the shown values', () => {
  const [narrow, wide] = [1, 5].map((r) =>
    scatterOf([Array.from({ length: 20 }, (_, i) => ({ x: r * Math.sin(i), y: 0 }))]),
  )
  if (!narrow || !wide) throw new Error('no scatter')
  expect(spreadChance(narrow, wide, 1)).toBeLessThan(0.001)
  expect(spreadChance(narrow, wide, -1)).toBe(1)
})

describe('a velocity mean of few velocities against one of many', () => {
  it('has the degrees of freedom of the smaller string from 8 times as many, below 10 velocities', () => {
    expect([meanDegrees(3, 24), meanDegrees(5, 50), meanDegrees(9, 72)]).toEqual([2, 4, 8])
    // Welch's own: from 10 velocities, and up to twice as many
    expect([meanDegrees(10, 80), meanDegrees(5, 10), meanDegrees(8, 16)]).toEqual([11, 8, 14])
    // two velocities say too little of their spread for any more
    expect([meanDegrees(2, 2), meanDegrees(2, 3), meanDegrees(2, 50)]).toEqual([1, 1, 1])
  })

  it('gets no sudden border: one more velocity hardly raises the difference that would show', () => {
    for (const few of [3, 5, 8, 9])
      for (let many = few; many < 12 * few; many++) {
        const above = (n: number) => against(string(few, 800), string(n, 800), 'velocityMean')?.shownAbove ?? 0
        // of 3 velocities, whole degrees of freedom are steps of their own
        expect(above(many + 1) / above(many)).toBeLessThan(few === 3 ? 1.4 : 1.08)
      }
  })
})
