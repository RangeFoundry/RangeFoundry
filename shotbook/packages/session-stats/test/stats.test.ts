import { findById, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session, Shot } from '@rangefoundry/session-model'
import { toSi } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  type GroupStats,
  groupScore,
  groupStats,
  groupSummary,
  type PooledStats,
  scoreTotal,
  sessionStats,
  sessionSummary,
  spread,
} from '../src/index.ts'

const mm = (value: number) => toSi('length', value)
const ms = (value: number) => toSi('velocity', value)
const m100 = toSi('length', 100_000)
// the square's exact sizes, m
const ES = 0.01 * Math.SQRT2
const MR = 0.005 * Math.SQRT2
const CEP = Math.sqrt(2 * Math.LN2) * Math.sqrt(1e-4 / 3)

/** A 10 mm square of 4 shots from the origin, an excluded flyer at (50, 50) mm, and velocities 790 (cold bore), 800, 805, 810 and 900 (excluded) m/s. */
const square = (over: Partial<Group> = {}): Group => ({
  id: 'sq',
  name: 'Square',
  distance: m100,
  aim: { x: mm(0), y: mm(0) },
  shots: [
    { x: mm(0), y: mm(0), coldBore: true },
    { x: mm(10), y: mm(0) },
    { x: mm(0), y: mm(10) },
    { x: mm(10), y: mm(10) },
    { x: mm(50), y: mm(50), excluded: true },
  ],
  velocities: [
    { velocity: ms(790), coldBore: true },
    { velocity: ms(800) },
    { velocity: ms(805) },
    { velocity: ms(810) },
    { velocity: ms(900), excluded: true },
  ],
  ...over,
})

function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('expected a defined value')
  return value
}

it('spreads the included shots of each group about its own centre', () => {
  const far = square({ shots: square().shots.map((s) => ({ ...s, x: mm(500 + s.x * 1000) })) })
  const points = spread([square(), far, square({ shots: [] })], undefined)
  expect(points).toHaveLength(8)
  for (const p of points)
    expect([Math.abs(p.x), Math.abs(p.y)].map((v) => v.toFixed(9))).toEqual(['0.005000000', '0.005000000'])
})

const shots = (points: [number, number][]): Shot[] => points.map(([x, y]) => ({ x: mm(x), y: mm(y) }))

/** Hand-checked: ES 10 sqrt 2 mm, mean radius 5 sqrt 2 mm, CEP sqrt(2 ln 2) sqrt(1e-4 / 3) m; angles 2 atan(L / 2D). */
describe('groupStats of a known group', () => {
  const g = groupStats(square())

  it('counts and leaves the excluded shot out', () => {
    expect(g).toMatchObject({ id: 'sq', distance: m100, shotCount: 4, excludedCount: 1, smallSample: true })
  })

  it('has the sizes in m and as angles', () => {
    const es = defined(g.extremeSpread)
    const mr = defined(g.meanRadius)
    const cep = defined(g.cep)
    expect(es.length).toBeCloseTo(ES, 12)
    expect(es.angle).toBeCloseTo(1.414_213_56e-4, 12)
    expect(es.moa).toBeCloseTo(0.486_170_81, 7)
    expect(es.mil).toBeCloseTo(0.141_421_356, 8)
    expect(mr.length).toBeCloseTo(MR, 12)
    expect(mr.moa).toBeCloseTo(0.243_085_41, 7)
    expect(cep.length).toBeCloseTo(CEP, 12)
    expect(cep.moa).toBeCloseTo(0.233_690_46, 7)
    expect(defined(g.width).length).toBeCloseTo(0.01, 15)
    expect(defined(g.height).mil).toBeCloseTo(0.1, 8)
  })

  it('has the CEP interval from chi-square at 6 degrees of freedom', () => {
    expect(g.cepInterval?.lower.length).toBeCloseTo(0.004_380_44, 8)
    expect(g.cepInterval?.upper.length).toBeCloseTo(0.014_969_16, 8)
  })

  it('has the offset from aim with its direction', () => {
    expect(g.aimOffset?.compass).toBe('NE')
    expect(g.aimOffset?.dx.length).toBeCloseTo(0.005, 15)
    expect(g.aimOffset?.dy.moa).toBeCloseTo(0.171_887_34, 7)
    expect(g.aimOffset?.distance.length).toBeCloseTo(MR, 12)
  })

  it('reports a left and low offset with signed angles', () => {
    const o = groupStats(square({ aim: { x: mm(20), y: mm(20) } })).aimOffset
    expect(o?.compass).toBe('SW')
    expect(o?.dx.length).toBeCloseTo(-0.015, 15)
    expect(o?.dx.angle).toBeLessThan(0)
  })

  it('has the velocity string without the cold-bore shot, which is reported apart', () => {
    expect(g.coldBore).toEqual([790])
    expect(g.velocity).toMatchObject({ count: 3, mean: 805, standardDeviation: 5, extremeSpread: 10 })
    expect(g.velocity?.meanInterval?.lower).toBeCloseTo(792.579_311, 5)
    expect(g.velocity?.standardDeviationInterval?.lower).toBeCloseTo(2.603_291, 5)
    expect(g.velocity?.standardDeviationInterval?.upper).toBeCloseTo(31.423_673, 5)
  })
})

describe('groupStats options', () => {
  const g = groupStats(square())

  it('has the angles at the distance of the group, and lengths alone without one', () => {
    const near = groupStats(square({ distance: mm(50_000) }))
    expect(near.distance).toBe(50)
    expect(near.extremeSpread?.length).toBeCloseTo(ES, 12)
    expect(near.extremeSpread?.moa).toBeCloseTo(2 * 0.486_170_81, 6)
    const { distance: _, ...nowhere } = square()
    const plain = groupStats(nowhere)
    expect(plain.distance).toBeUndefined()
    expect([plain.extremeSpread, plain.width]).toEqual([
      { length: g.extremeSpread?.length },
      { length: g.width?.length },
    ])
    expect(plain.cepInterval?.upper).toEqual({ length: g.cepInterval?.upper.length })
    expect(plain.aimOffset?.distance).toEqual({ length: g.aimOffset?.distance.length })
  })

  it('takes the confidence level', () => {
    const wide = groupStats(square(), 0.99)
    expect(wide.confidenceLevel).toBe(0.99)
    expect(wide.cepInterval?.upper.length).toBeGreaterThan(g.cepInterval?.upper.length ?? Infinity)
  })
})

/** Five shots in mm at 100 m, strung upright. */
const tall: [number, number][] = [
  [0.5, -20],
  [-0.4, -11],
  [0.2, 1],
  [-0.3, 9],
  [0.1, 21],
]
/** The same lying down. */
const wide = tall.map(([x, y]): [number, number] => [y, x])

/** A CEP and the limits of its interval on the target, mm. */
const inMm = ({
  cep,
  cepInterval: i,
}: Pick<GroupStats, 'cep' | 'cepInterval'> | Pick<PooledStats, 'cep' | 'cepInterval'>) =>
  [cep, i?.lower, i?.upper].map((s) => ((s?.length ?? 0) * 1000).toFixed(2))
/** A group of `s` shot at 100 m. */
const at100 = (s: Shot[]): Group => ({ ...group(s), distance: m100 })
const cepOf = (points: [number, number][]) => inMm(groupStats(at100(shots(points))))
const pooledOf = (...all: [number, number][][]) => inMm(sessionStats(session(all.map((p) => at100(shots(p))))).pooled)

describe('the CEP by the shape of the group', () => {
  it('a round group: sqrt(2 ln 2) times the SD of an axis, 8 degrees of freedom', () => {
    // variance 200 / 4 mm2 on both axes
    const round: [number, number][] = [
      [0, 0],
      [10, 0],
      [-10, 0],
      [0, 10],
      [0, -10],
    ]
    expect(cepOf(round)).toEqual(['8.33', '5.62', '15.95'])
  })

  it('a tall, wide or slanted group: 0.6745 times the SD along it, 4 degrees of freedom', () => {
    // SD 16.16 mm; the circular CEP would be 13.45 mm
    const expected = ['10.90', '6.53', '31.33']
    expect(cepOf(tall)).toEqual(expected)
    expect(cepOf(wide)).toEqual(expected)
    const slanted = tall.map(([x, y]): [number, number] => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2])
    expect(cepOf(slanted)).toEqual(expected)
  })

  it('a pooled session: the spread of all groups about their centres', () => {
    // 8 degrees of freedom instead of 4
    expect(pooledOf(tall, tall)).toEqual(['10.90', '7.36', '20.89'])
    // a tall and a wide group together are round: the mean variance; still a little slanted, so 15 degrees of freedom, not 16
    expect(pooledOf(tall, wide)).toEqual(['13.45', '9.94', '20.82'])
  })
})

describe('the CEP on every way to it', () => {
  it('a sheet with several bulls: as if all shots were on one, without the sighting shots', () => {
    const bulls = faces.find((f) => f.id === 'bds-z18-pg')?.bulls ?? []
    const beside = (all: typeof bulls, offsets: [number, number][]) =>
      all.slice(0, offsets.length).map((b, i) => {
        const [x, y] = offsets[i] ?? [0, 0]
        return { x: mm(b.x.value + x), y: mm(b.y.value + y) }
      })
    const sighters = beside(
      bulls.filter((b) => b.sighter),
      [
        [9, 0],
        [-9, 0],
      ],
    )
    expect(sighters).toHaveLength(2)
    // a fifth of the size: close enough to their bulls to belong to them
    const counted = beside(
      bulls.filter((b) => !b.sighter),
      tall.map(([x, y]) => [x / 5, y / 5]),
    )
    const g = { ...at100([...sighters, ...counted]), faceId: 'bds-z18-pg' }
    const s = sessionStats(session([g]), undefined, faces)
    expect(inMm(s.pooled)).toEqual(['2.18', '1.31', '6.27'])
    expect(s.groups[0]?.cep?.length).toBeCloseTo(s.pooled.cep?.length ?? 0, 9)
  })

  it('is the same number for the group, its session and the comparison', () => {
    const s = sessionStats(session([at100(shots(tall))]))
    // 10.90, 6.53 and 31.33 mm at 100 m, rad
    const expected = ['0.00010903', '0.00006532', '0.00031330']
    for (const { cep, cepInterval: i } of [...s.groups, s.pooled])
      expect([cep, i?.lower, i?.upper].map((x) => x?.angle?.toFixed(8))).toEqual(expected)
    for (const { cep } of [...s.groups.map((g) => groupSummary(g)), sessionSummary(s)]) {
      expect(cep?.value.toFixed(8)).toBe(expected[0])
      // of 5 shots, less 5 / 4 for their centre
      expect(cep?.tested?.degreesOfFreedom).toBeCloseTo(3.75, 9)
      // strung in a line
      expect(cep?.tested?.relative).toBeCloseTo(0.5, 9)
    }
  })
})

const group = (s: Shot[]): Group => ({ id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: s })

describe('groupStats with few shots', () => {
  it('has only the aim offset with one shot', () => {
    const g = groupStats(group(shots([[3, -4]])))
    expect(g).toMatchObject({ shotCount: 1, smallSample: true, coldBore: [] })
    expect(g.extremeSpread).toBeUndefined()
    expect(g.cep).toBeUndefined()
    expect(g.aimOffset?.distance.length).toBeCloseTo(0.005, 15)
    expect(g.aimOffset?.compass).toBe('SE')
  })

  it('has sizes from two shots', () => {
    const g = groupStats(
      group(
        shots([
          [0, 0],
          [6, 8],
        ]),
      ),
    )
    expect(g.extremeSpread?.length).toBeCloseTo(0.01, 15)
    expect(g.meanRadius?.length).toBeCloseTo(0.005, 15)
    expect(g.cep).toBeDefined()
    expect(g.smallSample).toBe(true)
  })

  it('has no value when every shot and velocity is excluded', () => {
    const only = { x: mm(1), y: mm(1), excluded: true }
    const g = groupStats({ ...group([only]), velocities: [{ velocity: ms(800), excluded: true }] })
    expect(g).toMatchObject({ shotCount: 0, excludedCount: 1, smallSample: true, coldBore: [] })
    expect(g.aimOffset).toBeUndefined()
    expect(g.velocity).toBeUndefined()
  })
})

describe('groupStats without velocities', () => {
  it('has no velocity without velocities, and no small-sample warning from 5 shots', () => {
    const g = groupStats(
      group(
        shots([
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
          [2, 2],
        ]),
      ),
    )
    expect(g.velocity).toBeUndefined()
    expect(g.smallSample).toBe(false)
  })

  it('has a mean but no SD from one velocity', () => {
    const g = groupStats({ ...group([]), velocities: [{ velocity: ms(800) }] })
    expect(g.velocity).toMatchObject({ count: 1, mean: 800, extremeSpread: 0 })
    expect(g.velocity?.standardDeviation).toBeUndefined()
  })
})

const session = (groups: Group[]): Session => ({ id: 's', date: '2026-12-20', distance: m100, groups })

describe('sessionStats', () => {
  it('pools groups at one distance with lengths', () => {
    const s = sessionStats(session([square({ id: 'a' }), square({ id: 'b' })]))
    expect(s.groups.map((g) => g.id)).toEqual(['a', 'b'])
    expect(s.pooled).toMatchObject({ groupCount: 2, shotCount: 8, groupSizes: [4, 4], smallSample: false })
    // the same spread in both groups: pooled CEP equals each group's
    expect(s.pooled.cep?.length).toBeCloseTo(CEP, 12)
    expect(s.pooled.cep?.moa).toBeCloseTo(0.233_690_46, 6)
    expect(s.pooled.meanExtremeSpread?.length).toBeCloseTo(ES, 12)
    expect(s.pooled.meanRadius?.length).toBeCloseTo(MR, 12)
    expect(s.pooled.radialStandardDeviation?.length).toBeCloseTo(Math.sqrt(2e-4 / 3), 12)
    // 14 degrees of freedom: narrower than one group's interval
    expect(s.pooled.cepInterval?.upper.length).toBeLessThan(0.014_969_16)
  })

  it('pools mixed distances in angle only', () => {
    const half = square({ id: 'near', distance: mm(50_000) })
    half.shots = half.shots.map((s) => ({ ...s, x: mm(s.x * 500), y: mm(s.y * 500) }))
    const s = sessionStats(session([square({ id: 'far' }), half]))
    expect(s.pooled.cep?.length).toBeUndefined()
    expect(s.pooled.meanRadius?.length).toBeUndefined()
    expect(s.pooled.cep?.moa).toBeCloseTo(0.233_690_46, 6)
    expect(s.pooled.meanExtremeSpread?.moa).toBeCloseTo(0.486_170_81, 6)
  })

  it('has the velocities of all groups, cold bore apart', () => {
    const s = sessionStats(session([square({ id: 'a' }), square({ id: 'b' })]))
    expect(s.coldBore).toEqual([790, 790])
    expect(s.velocity).toMatchObject({ count: 6, mean: 805, extremeSpread: 10 })
    // whose cartridge nobody said
    expect(s.mixedCartridges).toBe(true)
    expect(s.stringCount).toBe(2)
  })

  it('has the velocity SD within groups, so another load in a group does not widen it', () => {
    const faster = square({ id: 'b' })
    faster.velocities = (faster.velocities ?? []).map((r) => ({ ...r, velocity: ms(r.velocity + 30) }))
    const s = sessionStats(session([square({ id: 'a' }), faster]))
    expect(s.velocity?.mean).toBeCloseTo(820, 9)
    expect(s.velocity?.standardDeviation).toBeCloseTo(5, 9)
    // 4 degrees of freedom: narrower than the interval of one group
    expect(s.velocity?.standardDeviationInterval?.upper).toBeCloseTo(14.3678, 3)
  })

  it('has empty pooled values for no group or single shots', () => {
    const s = sessionStats(session([]))
    expect(s.pooled).toMatchObject({ groupCount: 0, shotCount: 0, smallSample: true })
    expect(s.pooled.cep).toBeUndefined()
    expect(s.velocity).toBeUndefined()
    const one = sessionStats(session([{ id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: shots([[1, 1]]) }]))
    expect(one.pooled.groupCount).toBe(0)
  })
})

it.each([
  ['a shot', { shots: [{ x: mm(1e200), y: mm(0) }, ...square().shots] }],
  ['a shot a little over a kilometre off', { shots: [{ x: mm(1001e3), y: mm(0) }, ...square().shots] }],
  ['a distance', { distance: mm(1e303) }],
  ['a velocity', { velocities: [{ velocity: ms(1e200) }, { velocity: ms(800) }] }],
])('a group with %s too far off to work with fails alone, not its session', (_, over) => {
  const [good, bad] = [square(), square({ id: 'bad', ...over })]
  const day = { id: 's', date: '2026-01-01' }
  const stats = sessionStats({ ...day, groups: [bad, good] })
  expect(stats.groups[0]).toMatchObject({ id: 'bad', failed: true })
  expect(stats.groups[0]?.extremeSpread).toBeUndefined()
  const alone = sessionStats({ ...day, groups: [good] })
  expect(stats.groups[1]).toEqual(alone.groups[0])
  expect({ ...stats, groups: [] }).toEqual({ ...alone, groups: [] })
})

it('pools no group without a distance, whatever the session says', () => {
  const { distance: _, ...nowhere } = square({ id: 'b' })
  const s = sessionStats(session([square({ id: 'a' }), nowhere]))
  expect(s.pooled).toMatchObject({ groupCount: 1, shotCount: 4, groupSizes: [4] })
  expect(s.pooled.meanRadius).toEqual(s.groups[0]?.meanRadius)
  expect(s.velocity?.count).toBe(6)
})

const faces = await loadTargetFaces()

const sheets = faces.filter((f) => (f.bulls?.length ?? 0) > 1)
const scoring = sheets.filter((f) => f.rings.length > 0)
/** The sheets without a sighting bull in the middle; one with such a bull is newer than the sessions with shots near the sheet centre. */
const middleFree = sheets.filter((f) => !f.bulls?.some((b) => b.sighter && b.x.value === 0 && b.y.value === 0))
/** The highest ring of a face. */
const ten = (face: (typeof faces)[number]) => Math.max(...face.rings.map((r) => r.value))

describe('groupScore on every catalogue face with several bulls', () => {
  it('covers the sheets of the catalogue', () => {
    expect(sheets.map((f) => f.id).toSorted()).toEqual([
      'bdmp-epp-small',
      'bdmp-nr1-25m',
      'bdmp-nr1-50m',
      'bdmp-nr3',
      'bdmp-nr6',
      'bds-z18-pg',
      'bds-z19-300m-pg',
      'bds-z2-50m-zf',
      'bds-z21-25m-buechse',
      'bds-z6-50m-symbol',
      'dsu-lper-3',
      'ibs-rimfire-100yd',
      'ibs-rimfire-50yd',
      'ibs-rimfire-50yd-green',
      'ibu-paper-rings-50m',
      'issf-10m-moving-target',
      'issf-50m-moving-target',
      'knsa-dbrsa-kk-25m',
      'rfedeto-fclass-rimfire-100m',
      'rfedeto-fclass-rimfire-200m',
      'rfedeto-fclass-rimfire-50m',
      'sfc-rif-135',
      'sfc-rif-153',
      'ssaa-benchrest-score-100-yd',
      'ssaa-benchrest-score-200-yd',
      'ssaa-rimfire',
      'tsnz-indoor-20-yd',
      'tsnz-indoor-25-yd',
      'uits-hunter-300m',
      'wbsf-rimfire',
      'wrabf-25m',
      'wrabf-50m',
    ])
  })

  it.each(scoring)('scores a hole in the middle of each bull of $id on that bull', (face) => {
    const bulls = face.bulls ?? []
    const middles = bulls.map((b) => ({ x: mm(b.x.value), y: mm(b.y.value) }))
    const r = groupScore({ id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: middles }, face, {
      bullet: mm(7.62),
    })
    if ('issue' in r) throw new Error(r.issue.code)
    expect(r.score.shots.map((s) => [s.value, s.bull])).toEqual(bulls.map((_, i) => [ten(face), i]))
    // a sighting shot scores on its bull and does not count
    const totals = bulls.map((b) => (b.sighter ? 0 : ten(face)))
    expect(r.bullTotals).toEqual(totals)
    expect(r.score.total).toBe(totals.reduce<number>((a, b) => a + b, 0))
  })
})

describe('sighting shots', () => {
  const face = faces.find((f) => f.id === 'bds-z18-pg')
  if (!face?.bulls) throw new Error('no sheet')
  const on = (b: NonNullable<typeof face.bulls>[number] | undefined, dx: number) => ({
    x: mm((b?.x.value ?? 0) + dx),
    y: mm(b?.y.value ?? 0),
  })
  const sighters = face.bulls.filter((b) => b.sighter).map((b, i) => on(b, i % 2 ? 15.0004 : -15.0004))
  const counted = face.bulls.slice(0, 5).map((b, i) => on(b, i % 2 ? 2 : -2))
  const g: Group = { id: 'g', name: 'g', faceId: face.id, aim: { x: mm(0), y: mm(0) }, shots: [] }

  it('change no value of the group, the session or the comparison', () => {
    const [bare, both] = [counted, [...sighters, ...counted]].map((all) =>
      sessionStats(session([{ ...g, shots: all }]), undefined, faces),
    )
    expect(both?.groups[0]).toMatchObject({ shotCount: 5, sighterCount: 6, excludedCount: 0 })
    expect({ ...both?.groups[0], sighterCount: 0 }).toEqual(bare?.groups[0])
    expect(both?.pooled).toEqual(bare?.pooled)
    expect(both && sessionSummary(both)).toEqual(bare && sessionSummary(bare))
  })

  it('alone make a group without a size or a score', () => {
    const only = { ...g, shots: sighters }
    const stats = sessionStats(session([only]), undefined, faces)
    expect(stats.groups[0]).toMatchObject({ shotCount: 0, sighterCount: 6 })
    expect(stats.groups[0]?.extremeSpread).toBeUndefined()
    expect(stats.groups[0]?.aimOffset).toBeUndefined()
    expect(stats.pooled).toMatchObject({ groupCount: 0, shotCount: 0 })
    expect(groupScore(only, face, { bullet: mm(5.7) })).toMatchObject({ score: { total: 0 }, sighters: 6 })
  })
})

describe('groupStats on every catalogue face with several bulls', () => {
  it.each(sheets)('measures the aim offset on $id from the bull each shot belongs to', (face) => {
    // the excluded shot does not count
    const at = (aim: Group['aim'], dx: number, dy: number) => {
      const hits = (face.bulls ?? []).map((b) => ({ x: mm(b.x.value + dx), y: mm(b.y.value + dy) }))
      const g: Group = { id: 'g', name: 'g', aim, shots: [...hits, { x: mm(0), y: mm(30), excluded: true }] }
      return groupStats(g, undefined, face).aimOffset
    }
    const middle = { x: mm(0), y: mm(0) }
    expect(at(middle, 0, 0)?.compass).toBe('centre')
    expect(at(middle, 3, 4)?.distance.length).toBeCloseTo(0.005, 12)
    // an aim set 3 mm right and 4 mm up of the last bull holds on every bull
    const last = face.bulls?.at(-1)
    const hold = { x: mm((last?.x.value ?? 0) + 3), y: mm((last?.y.value ?? 0) + 4) }
    expect(at(hold, 3, 4)?.compass).toBe('centre')
  })

  it.each(sheets)('reads 0 from aim for a hole in the middle of any one bull of $id', (face) => {
    for (const b of face.bulls?.filter(({ sighter }) => !sighter) ?? []) {
      const middle = { x: mm(b.x.value), y: mm(b.y.value) }
      const g: Group = { id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: [middle] }
      expect(groupStats(g, undefined, face).aimOffset?.distance.length).toBeCloseTo(0, 12)
    }
  })

  it.each(sheets)('lays the shots of all bulls of $id over each other, also in the pooled groups', (face) => {
    const off = [-3, 3]
    // two on each, as a sheet may have a single bull that counts
    const hits = (face.bulls ?? []).flatMap((b) => off.map((dx) => ({ x: mm(b.x.value + dx), y: mm(b.y.value) })))
    const g: Group = { id: 'g', name: 'g', distance: m100, faceId: face.id, aim: { x: mm(0), y: mm(0) }, shots: hits }
    expect(groupStats(g, undefined, face).extremeSpread?.length).toBeCloseTo(0.006, 12)
    const counted = (face.bulls ?? []).flatMap((b) => (b.sighter ? [] : off.map((dx) => ({ x: mm(dx), y: mm(0) }))))
    const one: Group = { ...g, shots: counted }
    expect(spread([g], faces)).toHaveLength(counted.length)
    expect(Math.max(...spread([g], faces).map((p) => Math.abs(p.x)))).toBeLessThan(0.006)
    const all = sessionStats(session([g]), undefined, faces)
    expect(all.groups[0]?.extremeSpread?.length).toBeCloseTo(0.006, 12)
    expect(all.pooled.meanRadius?.length).toBeCloseTo(sessionStats(session([one])).pooled.meanRadius?.length ?? 0, 12)
    // recognised on the photo and not confirmed yet: the shots lie on that sheet all the same
    const { faceId: suggestedFaceId = '', ...open } = g
    expect(sessionStats(session([{ ...open, suggestedFaceId }]), undefined, faces)).toEqual(all)
  })

  // sessions saved before photos counted from the sheet centre hold their shots near 0,0, where no bull lies
  it.each(middleFree)('measures shots stored near the sheet centre of $id from there', (face) => {
    const near = [
      { x: mm(2), y: mm(0) },
      { x: mm(5), y: mm(1) },
      { x: mm(-1), y: mm(-1) },
    ]
    const g: Group = { id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: near }
    const offset = groupStats(g, undefined, face).aimOffset
    expect(offset?.distance.length).toBeCloseTo(0.002, 12)
    expect(offset?.compass).toBe('E')
    // an aim set there is an offset from there too
    const aimed = groupStats({ ...g, aim: { x: mm(2), y: mm(0) } }, undefined, face).aimOffset
    expect(aimed?.distance.length).toBeCloseTo(0, 12)
  })
})

describe('groupStats on a sheet without a bull in its middle', () => {
  // the middle of these sheets lies inside the rings of the bulls beside it
  it.each(['wbsf-rimfire', 'wrabf-50m', 'wrabf-25m'])('measures shots of %s from the bull they score on', (id) => {
    const face = findById(faces, id)
    const [bull] = (face?.bulls ?? []).toSorted(
      (a, b) => Math.hypot(a.x.value, a.y.value) - Math.hypot(b.x.value, b.y.value),
    )
    if (!face || !bull) throw new Error(`no bulls on ${id}`)
    const from = (part: number) => ({ x: mm(bull.x.value * part), y: mm(bull.y.value * part) })
    const g: Group = { id: 'g', name: 'g', faceId: id, aim: from(0), shots: [from(1), from(0.4)] }
    const scored = groupScore(g, face, { bullet: mm(5.6) })
    if ('issue' in scored) throw new Error(scored.issue.code)
    expect(scored.score.shots[1]?.value).toBeGreaterThan(0)
    expect(scored.score.shots[1]?.bull).toBe(scored.score.shots[0]?.bull)
    const { extremeSpread } = groupStats(g, undefined, face)
    expect(extremeSpread?.length).toBeCloseTo(mm(0.6 * Math.hypot(bull.x.value, bull.y.value)), 12)
  })
})

describe('groupScore', () => {
  const face = findById(faces, 'issf-10m-air-rifle')
  if (!face) throw new Error('face issf-10m-air-rifle missing from the catalogue')
  // 10 ring 0.5 mm, 9 ring 5.5 mm, gauge 4.5 mm: a hole reaches 2.5 mm from the centre into the 10
  const target: Group = {
    id: 'g',
    name: 'g',
    // the aim does not move the face: shots are stored from the face centre
    aim: { x: mm(10), y: mm(0) },
    shots: [
      { x: mm(0), y: mm(0) },
      { x: mm(3), y: mm(0) },
      { x: mm(-40), y: mm(0), excluded: true },
    ],
  }

  it('scores on the face with the event gauge, the excluded shot out of the total', () => {
    const r = groupScore(target, face, { event: '10m-air-rifle' })
    if ('issue' in r) throw new Error(r.issue.code)
    expect(r.hole).toBeCloseTo(0.0045, 15)
    expect(r.score.shots.map((s) => s.value)).toEqual([10, 9, 0])
    expect(r.score.total).toBe(19)
    expect(r.score.innerTenCount).toBe(1)
  })

  it('scores with the bullet diameter without an event', () => {
    const r = groupScore(target, face, { bullet: mm(4.5) })
    expect('issue' in r ? r.issue.code : r.score.total).toBe(19)
  })

  it('has an issue without a hole size', () => {
    expect(groupScore(target, face)).toEqual({ issue: { code: 'hole-size', params: {} } })
  })

  it('has an issue on a face without rings', () => {
    expect(groupScore(target, { ...face, rings: [] }, { event: '10m-air-rifle' })).toEqual({
      issue: { code: 'no-rings', params: {} },
    })
  })

  const total = (decimal: boolean) => {
    const r = groupScore(target, { ...face, decimal }, { event: '10m-air-rifle' })
    return 'issue' in r ? r.issue.code : scoreTotal(r, true)
  }

  it('totals in tenths too on a decimal face, in whole rings alone on another', () => {
    expect(total(true)).toEqual({ rings: 19, tenths: 20.7, countsTenths: true })
    expect(total(false)).toEqual({ rings: 19, tenths: undefined, countsTenths: false })
  })
})

describe('velocities', () => {
  it('stay in the string when a hole is excluded, and leave the sizes alone', () => {
    const g = square()
    const excluded = groupStats({ ...g, shots: g.shots.map((s) => ({ ...s, excluded: true })) })
    expect(excluded).toMatchObject({ shotCount: 0, excludedCount: 5, coldBore: [790] })
    expect(excluded.velocity).toEqual(groupStats(g).velocity)
    const { velocity: _v, velocityScatter: _s, coldBore: _c, ...sizes } = groupStats(g)
    expect(groupStats({ ...g, velocities: [] })).toMatchObject(sizes)
  })

  it('make a group of their own, without a size', () => {
    const only = { ...group([]), velocities: [{ velocity: ms(815) }] }
    const s = sessionStats(session([square(), only]))
    const [a, b] = s.groups
    expect(a).toMatchObject({ shotCount: 4, velocity: { count: 3 } })
    expect(b).toMatchObject({ shotCount: 0, velocity: { count: 1, mean: 815 } })
    expect(b?.extremeSpread).toBeUndefined()
    expect(b?.meanRadius).toBeUndefined()
    expect(s.pooled).toMatchObject({ groupCount: 1, shotCount: 4 })
    expect(s.velocity?.count).toBe(4)
    expect(s.stringCount).toBe(2)
  })
})

describe('the shape of a group', () => {
  it('has the values where they lie, of the shots that count', () => {
    const { shape } = groupStats(square())
    const at = (x: number, y: number) => ({ x: mm(x), y: mm(y) })
    // 1 SD of a square is a circle with the SD of one axis
    const sd: unknown = expect.closeTo(mm(10) / Math.sqrt(3), 12)
    expect(shape).toMatchObject({
      shots: [at(0, 0), at(10, 0), at(0, 10), at(10, 10)],
      centre: at(5, 5),
      spread: [at(0, 0), at(10, 10)],
      box: { left: 0, right: mm(10), bottom: 0, top: mm(10) },
      ellipse: { semiMajor: sd, semiMinor: sd },
    })
  })

  it('has only a centre for one shot, and nothing without any', () => {
    const [first] = square().shots
    expect(groupStats(square({ shots: first ? [first] : [] })).shape).toEqual({
      shots: [{ x: 0, y: 0 }],
      aim: { x: 0, y: 0 },
      centre: { x: 0, y: 0 },
    })
    expect(groupStats(square({ shots: [] })).shape).toBeUndefined()
  })
})
