import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  hitPosition,
  type PastResult,
  placedGroups,
  placedResults,
  resultsByDiscipline,
  shotScores,
  spotsOf,
} from '../src/index.ts'

const mm = (x: number) => si<'length'>(x / 1000)
const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
const records = { faces, disciplines, cartridges }
const disciplineId = 'dsb-25m-grosskaliber-38'
const precision = 'issf-25m-precision-50m-pistol'

const on = (faceId: string, right: readonly number[], over: Partial<Group> = {}): Group => ({
  id: faceId,
  name: '',
  faceId,
  disciplineId,
  cartridgeId: '38-special',
  distance: mm(25_000),
  aim: { x: mm(0), y: mm(0) },
  shots: right.map((x, i) => ({ x: mm(x), y: mm(i % 2 ? 4 : -4) })),
  ...over,
})
const day = (n: number, groups: Group[]): Session => ({ id: `s${n}`, date: `2026-12-0${n}`, groups })
const resultsOf = (sessions: Session[]) =>
  [...resultsByDiscipline({ format: 'shotbook', version: 10, sessions }, records).values()].flat()
/** The hits of `results` by their face, also those of a single session. */
const shotsByFace = (results: readonly PastResult[]) =>
  [...Map.groupBy(placedResults(results, records), (p) => p.spot).values()].map((of) => ({
    faceId: of[0]?.faceId,
    ...hitPosition(of, records),
  }))
/** The offset of the centre of sessions of 20 shots, or as many as `counts` says, each session at one of `days`, mm right of the middle, and at 25 m or that of `metres`. */
const offsetOf = (days: number[], counts: number[] = [], metres: number[] = []) => {
  const sessions = days.map((x, i) =>
    day(i + 1, [
      on(
        precision,
        Array.from({ length: counts[i] ?? 20 }, () => x),
        { distance: mm((metres[i] ?? 25) * 1000) },
      ),
    ]),
  )
  return shotsByFace(resultsOf(sessions))[0]?.offset
}
const values = (of: Parameters<typeof shotScores>[0]) => shotScores(of, records).map((s) => s.value)

it('puts only the shots on one face together, without those that do not count', () => {
  const [first, second] = [on(precision, [0, 5, 10]), on('issf-25m-rapid-fire-pistol', [1, 2])]
  const flyer = on(precision, [3, 300]).shots.map((s, i) => ({ ...s, ...(i === 1 && { excluded: true }) }))
  const of = shotsByFace(resultsOf([day(1, [first, second]), day(2, [on(precision, [], { shots: flyer })])]))
  expect(Object.fromEntries(of.map((f) => [f.faceId, f.shots.length]))).toEqual({
    [precision]: 4,
    'issf-25m-rapid-fire-pistol': 2,
  })
})

it('gives the centre a direction only where the days agree on it', () => {
  // the 80 shots of the first lie 6 mm right of the middle: clear by the shots, not by the days
  expect(offsetOf([30, -20, 24, -10])).toEqual({ x: 0, y: 0 })
  expect(offsetOf([30, 28, 32, 29])?.x).toBeCloseTo(0.02975)
  expect(offsetOf([30, 28, 32, 29])?.y).toBe(0)
  // nine short days to the right and a long one to the left: the shots together lie left
  expect(offsetOf([10, 11, 9, 10, 12, 8, 10, 11, 9, -12], [5, 5, 5, 5, 5, 5, 5, 5, 5, 40])?.x).toBe(0)
})

it('names no centre where one face is shot at several distances', () => {
  const several = 'bdmp-pp-1'
  const { faceId = '' } = disciplines.find((d) => d.id === several)?.targets[0] ?? {}
  const sessions = [25, 15, 10].map((metres, i) =>
    day(i + 1, [on(faceId, [30, 30, 31, 29], { disciplineId: several, distance: mm(metres * 1000) })]),
  )
  const [of] = shotsByFace(resultsOf(sessions))
  expect(of?.shots).toHaveLength(12)
  expect(of?.offset).toBeUndefined()
  // a programme at 25 m, two days of it recorded at 50 m; 25 yd are 25 m
  expect(offsetOf([30, 28, 32, 29], [], [25, 50, 25, 50])).toBeUndefined()
  expect(offsetOf([30, 28, 32, 29], [], [25, 22.86, 25, 22.86])?.x).toBeCloseTo(0.02975)
})

it('puts groups without a discipline together by face and distance, a session with two weapons under each of them', () => {
  const free = (weaponId: string, metres: number, over: Partial<Group> = {}) => {
    const { disciplineId: _, ...group } = on(precision, [1, 2], { weaponId, distance: mm(metres * 1000), ...over })
    return { ...group, id: `${weaponId} ${metres}` }
  }
  const { faceId: _, ...unconfirmed } = free('a', 25, { suggestedFaceId: precision })
  const sessions = [
    day(1, [free('a', 25), free('b', 25), free('a', 50)]),
    day(2, [free('a', 25), free('a', 100), unconfirmed]),
    day(3, [free('b', 50)]),
  ]
  const spots = (weapon?: string) =>
    spotsOf(placedGroups(sessions, records, (g) => weapon === undefined || g.weaponId === weapon).placed).map((of) =>
      of.map((p) => `${p.session.id} ${p.group.id}`),
    )
  expect(spots()).toEqual([
    ['s3 b 50', 's1 a 50'],
    ['s2 a 25', 's1 a 25', 's1 b 25'],
  ])
  expect(spots('a')).toEqual([['s2 a 25', 's1 a 25']])
  expect(spots('b')).toEqual([])
})

/** The hits of one session a month from January 2020 on, each `x` mm right of the middle. */
const monthly = (right: readonly number[], over: (i: number) => Partial<Group> = () => ({})) => {
  const sessions = right.map((x, i) => ({
    ...day(1, [on(precision, [x, x + 1], over(i))]),
    id: `s${i}`,
    date: `${2020 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-10`,
  }))
  return hitPosition(placedGroups(sessions, records, () => true).placed, records)
}

/** The steps of sessions in the months from November 2025 on, each with as many hits as `counts` says, every hit at a place of its own. */
const stepsOf = (counts: readonly number[], test?: 'ladder') => {
  const sessions = counts.map((n, i) => ({
    ...day(1, [
      on(
        precision,
        Array.from({ length: n }, (_, k) => i * 100 + k),
      ),
    ]),
    id: `s${i}`,
    date: new Date(Date.UTC(2025, 10 + i, 10)).toISOString().slice(0, 10),
    ...(i === 0 && test && { test }),
  }))
  return hitPosition(placedGroups(sessions, records, () => true).placed, records).steps
}

it('cuts the hits into steps of 40 or more, and loses none', () => {
  const steps = stepsOf([20, 20, 60, 10, 40])
  expect(steps?.by).toBe('month')
  expect(steps?.all.map((s) => [s.first, s.last, s.joined, s.stats.shotCount])).toEqual([
    ['2025-11-01', '2025-12-31', 2, 40],
    ['2026-01-01', '2026-01-31', 1, 60],
    ['2026-02-01', '2026-03-31', 2, 50],
  ])
  const places = steps?.all.flatMap((s) => s.stats.shape?.shots.map((p) => Math.round(p.x * 1000)) ?? [])
  expect(new Set(places).size).toBe(150)
  // the last few go to the step before; two steps are none, and a ladder is in no step
  expect(stepsOf([40, 40, 40, 39])?.all.map((s) => s.stats.shotCount)).toEqual([40, 40, 79])
  expect(stepsOf([40, 40, 39])).toBeUndefined()
  expect(stepsOf([40, 40, 40], 'ladder')).toBeUndefined()
  // 13 months from end to end, and one more
  expect(stepsOf(Array.from({ length: 13 }, () => 40))?.all).toHaveLength(13)
  expect(stepsOf(Array.from({ length: 14 }, () => 40))?.by).toBe('quarter')
  // one old session: years would give two steps
  expect(stepsOf([40, ...Array.from({ length: 76 }, () => 0), 40, 40, 40, 40, 40, 40])?.by).toBe('quarter')
})

it('says that the centre moved only from 10 sessions on, and only where chance does not do it', () => {
  const wobble = [1, -2, 2, 0, -1]
  expect(monthly([...wobble, ...wobble.map((x) => x + 30)].slice(1)).moved).toBeUndefined()
  const { moved } = monthly([...wobble, ...wobble.map((x) => x + 30)])
  expect(moved?.n).toBe(5)
  expect(moved?.x).toBeCloseTo(0.03)
  expect(moved?.y).toBe(0)
  expect(monthly([...wobble, ...wobble.map((x) => x + 1)]).moved).toEqual({ n: 5, x: 0, y: 0 })
  // without any spread 5 against 5 are too often chance, 6 against 6 are not
  const flat = (half: number) => monthly(Array.from({ length: 2 * half }, (_, i) => (i < half ? 0 : 30))).moved
  expect(flat(5)?.x).toBe(0)
  expect(flat(6)?.x).toBeCloseTo(0.03)
})

const half = (i: number) => (i < 5 ? 'a' : 'b')

it('says of no shift where the sessions were shot with several weapons, ammunition, loads or cartridges', () => {
  const right = [1, -2, 2, 0, -1, 31, 28, 32, 30, 29]
  expect(monthly(right, () => ({ weaponId: 'a' }))).toMatchObject({ moved: { n: 5 } })
  const loadChange = { charge: si<'mass'>(0.0028) }
  expect(monthly(right, (i) => ({ weaponId: 'a', ammunitionId: 'list:a', lot: i < 5 ? 'A' : 'a ' }))).toMatchObject({
    moved: { n: 5 },
  })
  const [guns, loads, charges, rounds] = [
    monthly(right, (i) => ({ weaponId: half(i) })),
    monthly(right, (i) => ({ weaponId: 'a', ammunitionId: half(i) })),
    monthly(right, (i) => ({ weaponId: 'a', ammunitionId: 'a', ...(i < 5 && { loadChange }) })),
    monthly(right, (i) => ({ weaponId: 'a', cartridgeId: half(i) })),
  ]
  expect([guns.moved, guns.several]).toEqual([undefined, 'weapons'])
  expect([loads.moved, loads.several]).toEqual([undefined, 'ammunition'])
  expect([charges.moved, charges.several]).toEqual([undefined, 'loads'])
  expect([rounds.moved, rounds.several]).toEqual([undefined, 'cartridges'])
})

it('places plain paper and an aim beside the middle around the point of aim, by distance, and leaves out what is open', () => {
  const at = (id: string, aim: [number, number], over: Partial<Group>): Group => ({
    id,
    name: '',
    aim: { x: mm(aim[0]), y: mm(aim[1]) },
    shots: [{ x: mm(aim[0] + 10), y: mm(aim[1] + 5) }],
    ...over,
  })
  const hundred = { distance: mm(100_000) }
  const sessions = [
    day(1, [
      at('corner', [-80, 80], { ...hundred, faceId: precision }),
      at('tapped middle', [0.4, 0], { ...hundred, faceId: precision }),
      at('as its session', [0, 0], {}),
    ]),
    day(2, [
      // 100 m typed in yards
      at('plain', [0, 0], { distance: si(109.4 * 0.9144) }),
      at('100 yd', [0, 0], { distance: si(91.44) }),
      at('suggested', [0, 0], { ...hundred, suggestedFaceId: precision }),
    ]),
  ]
  // nothing says a distance
  sessions.unshift(day(3, [at('open', [0, 0], { faceId: precision })]))
  const { placed, open } = placedGroups(sessions, records, () => true)
  const by = Map.groupBy(placed, (p) => p.spot)
  expect([...by.values()].map((of) => of.map((p) => p.group.id))).toEqual([
    ['plain', 'corner', 'as its session'],
    ['100 yd'],
    ['tapped middle'],
  ])
  expect(open.map((o) => o.group.id)).toEqual(['open', 'suggested'])
  const [around] = spotsOf(placed)
  expect(around?.[0]?.faceId).toBeUndefined()
  for (const { x, y } of hitPosition(around ?? [], records).shots) {
    expect(x).toBeCloseTo(0.01)
    expect(y).toBeCloseTo(0.005)
  }
})

it('lists the scores highest first, a miss as 0, and of a complete match only the best that count', () => {
  const groups = [on(precision, [65, 0, 40], { misses: 1 })]
  expect(values({ groups })).toEqual([10, 9, 8, 0])
  expect(values({ groups, state: 'complete', best: 3 })).toEqual([10, 9, 8])
  expect(values({ groups, state: 'incomplete', best: 3 })).toEqual([10, 9, 8, 0])
})
