import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session, ShotbookFile } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { type PastResult, progressOf, resultsByDiscipline, sizesByCartridge, weaponDays } from '../src/index.ts'

const mm = (x: number) => si<'length'>(x / 1000)
const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
const records = { faces, disciplines, cartridges }

const [precision, rapid] = ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol'] as const
const dsb = 'dsb-25m-grosskaliber-38'

let n = 0
/** A group with `count` shots, each `right` mm right of the middle. */
const on = (faceId: string | undefined, count: number, right: number, disciplineId?: string): Group => ({
  id: `g${++n}`,
  name: '',
  ...(faceId !== undefined && { faceId }),
  ...(disciplineId !== undefined && { disciplineId }),
  cartridgeId: '38-special',
  distance: mm(25_000),
  aim: { x: mm(0), y: mm(0) },
  shots: Array.from({ length: count }, () => ({ x: mm(right), y: mm(0) })),
})
const fileOf = (...sessions: [date: string, ...groups: Group[]][]): ShotbookFile => ({
  format: 'shotbook',
  version: 11,
  sessions: sessions.map(([date, ...groups]) => ({ id: date, date, groups })),
})
const progressIn = (id: string, ...groups: Group[]) =>
  progressOf(resultsByDiscipline(fileOf(['2026-12-26', ...groups]), records).get(id) ?? [])

/** Complete results of 40 shots with these sums, the oldest first; `more` for all of them. */
const sums = (rings: readonly number[], more: Partial<PastResult> = {}): PastResult[] =>
  rings
    .map((x, i): PastResult => {
      const session: Session = { id: `s${i}`, date: '2026-12-26', groups: [] }
      const part = { score: { rings: x, tenths: x + 10, countsTenths: false }, shots: 40, programme: 40, max: 400 }
      const result = { ...part, state: 'complete' as const, waiting: 0, ...more }
      return {
        ...result,
        session,
        disciplineId: 'd',
        groups: [],
        cartridgeOpen: false,
        stages: [{ ...result, names: [], faceId: 'f', groups: [] }],
      }
    })
    .toReversed()

const inTenths = (countsTenths: boolean) => sums([360], { score: { rings: 360, tenths: 380, countsTenths } })
/** `count` shots in the middle and as many 10 mm beside it. */
const two = (count: number, more: Partial<Group> = {}): Group => {
  const [a, b] = [on(undefined, count, 0), on(undefined, count, 10)]
  return { ...a, shots: [...a.shots, ...b.shots], ...more }
}

describe('the points per shot', () => {
  it('give each stage its weight in the programme, however many of its shots there are', () => {
    // 10 a shot in the first half, 8 in the second: 9, and not the 280 / 30 = 9.33 of the shots fired
    const { perShot } = progressIn(dsb, on(precision, 20, 0, dsb), on(rapid, 10, 110, dsb))
    expect(perShot).toEqual([9])
  })

  it('are missing with less than half the shots of a stage', () => {
    expect(progressIn(dsb, on(precision, 20, 0, dsb), on(rapid, 9, 0, dsb))).toMatchObject({
      perShot: [undefined],
      counted: 0,
      stages: [],
    })
  })

  it('are missing where nobody can tell which stage was shot', () => {
    const kombi = 'bkv-1101'
    expect(progressIn(kombi, on('bds-z9-25m-kurzwaffe', 20, 0, kombi)).perShot).toEqual([undefined])
    expect(progressIn(kombi, on('bds-z9-25m-kurzwaffe', 40, 0, kombi)).perShot).toEqual([10])
  })

  it('need 10 shots where the catalogue names no programme', () => {
    const none = { programme: undefined, max: undefined, state: undefined }
    expect(progressOf(sums([90], { ...none, shots: 10 })).perShot).toEqual([9])
    expect(progressOf(sums([81], { ...none, shots: 9 })).perShot).toEqual([undefined])
  })

  it('are in tenths only where all results are', () => {
    expect(progressOf(inTenths(true)).perShot).toEqual([9.5])
    expect(progressOf([...inTenths(true), ...inTenths(false)]).perShot).toEqual([9, 9])
  })
})

/** The change after complete results of 40 shots with these sums, the oldest first. */
const changeOf = (...rings: number[]) => progressOf(sums(rings)).compared?.change

describe('a change', () => {
  const last = [370, 371, 372, 373, 374]

  it('is told from 10 results on, at a chance below 1 in 100', () => {
    // the variance is 2.5 in both, the error of the difference 1: 5 is t = 5 with 8 degrees of freedom, p = 0.001
    const compared = { n: 5, last: 9.3, before: 9.175, change: 'higher' }
    expect(progressOf(sums([365, 366, 367, 368, 369, ...last])).compared).toEqual(compared)
    expect(progressOf(sums([...last, 365, 366, 367, 368, 369])).compared?.change).toBe('lower')
    // t = 3, p = 0.017
    expect(progressOf(sums([367, 368, 369, 370, 371, ...last])).compared?.change).toBe('none')
  })

  it('is not told from 9 results, however far apart', () => {
    const progress = progressOf(sums([200, 201, 202, 203, ...last]))
    expect(progress.compared).toBeUndefined()
    expect(progress.mean).toBeCloseTo((806 + 1860) / 9 / 40, 9)
  })

  it('is told where one side or both have equal results, as at the maximum', () => {
    const full = Array.from({ length: 10 }, () => 400)
    expect(changeOf(320, 368, 336, 360, 344, 352, 328, 344, 360, 336, ...full)).toBe('higher')
    expect(changeOf(...full, 390, 390, 390, 390, 390, 390, 390, 390, 390, 390)).toBe('lower')
    expect(changeOf(...full)).toBe('none')
    // one shot less on one day is no change
    expect(changeOf(399, ...full.slice(1))).toBe('none')
  })

  it('leaves out the results without points per shot, and all before the last 20', () => {
    const [short] = sums([10], { shots: 1, state: 'incomplete' })
    const twenty = sums([...Array.from({ length: 10 }, () => 360), ...Array.from({ length: 10 }, () => 380)])
    const { counted, compared } = progressOf([...(short ? [short] : []), ...twenty, ...sums([100, 100, 100])])
    expect(counted).toBe(23)
    expect(compared).toEqual({ n: 10, last: 9.5, before: 9, change: 'higher' })
  })
})

it('sessions scored on an assumption show no change, no mean and no best result, for a discipline or a weapon', () => {
  const id = 'bdmp-dg-1'
  const days = Array.from({ length: 12 }, (_, i): [string, Group] => {
    const { cartridgeId: __, ...group } = on('issf-25m-precision-50m-pistol', 0, 0, id)
    const shots = [79, 40, 12, 60].flatMap((x) => Array.from({ length: 5 }, () => ({ x: mm(x), y: mm(0) })))
    const said = i < 6 && { cartridgeId: '9-mm-luger' }
    return [`2026-11-${10 + i}`, { ...group, weaponId: 'w', shots, ...said }]
  })
  const file = fileOf(...days)
  const [results = []] = resultsByDiscipline(file, records).values()
  expect(results.map((r) => r.cartridgeOpen)).toEqual(Array.from({ length: 12 }, (_, i) => i < 6))
  const { perShot, counted, compared, best } = progressOf(results)
  expect({ counted, compared }).toEqual({ counted: 6, compared: undefined })
  expect(perShot.slice(0, 6)).toEqual(Array.from({ length: 6 }, () => undefined))
  expect(best?.cartridgeOpen).not.toBe(true)
  const values = weaponDays(file, 'w', records, { idNow: (x) => x, ammunition: [] }).map((d) => d.values.length)
  expect(values).toEqual([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0])
})

describe('the best result', () => {
  it('is the first of the highest complete ones', () => {
    const [over] = sums([412], { shots: 45, max: undefined, state: 'tooMany' })
    const { best } = progressOf([...(over ? [over] : []), ...sums([370, 375, 375, 360])])
    expect([best?.score?.rings, best?.session.id]).toEqual([375, 's1'])
  })
})

describe('a match of which the best 10 of 13 count', () => {
  const colt = 'mlaic-7-colt'
  /** `tens` in the middle and `eights` 70 mm beside it. */
  const shot = (tens: number, eights: number) =>
    progressIn(colt, on(precision, tens, 0, colt), on(precision, eights, 70, colt))

  it('has the points per shot of those ten, and can be the best result', () => {
    // 9 tens and one of the four eights
    expect(shot(9, 4)).toMatchObject({ perShot: [9.8], best: { score: { rings: 98 }, max: 100 } })
  })

  it.each([
    ['fewer', 3],
    ['more', 5],
  ])('has no value with %s shots, as the mean of all is another one', (_, eights) => {
    expect(shot(9, eights)).toMatchObject({ perShot: [undefined], counted: 0 })
    expect(shot(9, eights).best).toBeUndefined()
  })
})

it('keeps the choices of a match apart, as another distance gives other points', () => {
  const prone = 'nsra-50-yd-prone-40'
  const [metres, yards] = [on('issf-50m-rifle', 40, 0, prone), on('nsra-1989-long-range-50-yd', 40, 0, prone)]
  const by = resultsByDiscipline(fileOf(['2026-12-01', metres, yards], ['2026-12-02', metres]), records)
  expect([...by].map(([key, results]) => [key, results.length, results[0]?.max])).toEqual([
    [`${prone}~2`, 2, 400],
    [`${prone}~1`, 1, 400],
  ])
})

it('gives the mean of each stage over the results compared', () => {
  const day = (rings: number) => [on(precision, 20, 0, dsb), on(rapid, 20, rings, dsb)] as const
  const file = fileOf(['2026-12-01', ...day(0)], ['2026-12-02', ...day(110)])
  const { stages, mean } = progressOf(resultsByDiscipline(file, records).get(dsb) ?? [])
  // tens, and tens on one day with eights on the other
  expect(stages.map((s) => [s.faceId, s.perShot])).toEqual([
    [precision, 10],
    [rapid, 9],
  ])
  expect(mean).toBe(9.5)
})

it('lists the results by discipline, the last shot first, and a Kombi under its precision discipline too', () => {
  const kombi = [on('bds-z9-25m-kurzwaffe', 20, 0, 'bds-1101'), on('bds-z20-25m-intervall', 20, 0, 'bds-1101')]
  const file = fileOf(
    ['2026-12-02', ...kombi],
    ['2026-12-01', on('bds-z9-25m-kurzwaffe', 20, 0, 'bds-1001')],
    ['2026-12-03', on(precision, 5, 0, dsb), on(precision, 5, 0)],
  )
  const by = [...resultsByDiscipline(file, records)].map(([id, results]) => [id, results.map((r) => r.session.date)])
  expect(by).toEqual([
    [dsb, ['2026-12-03']],
    ['bds-1101', ['2026-12-02']],
    ['bds-1001', ['2026-12-02', '2026-12-01']],
  ])
})

it('pools the groups without a discipline by cartridge and distance', () => {
  const far = { distance: mm(100_000) }
  const { sessions } = fileOf(
    ['2026-12-01', two(5), two(5, far)],
    ['2026-12-02', two(5), two(2, { cartridgeId: '308-winchester' })],
    ['2026-12-03', two(5, { disciplineId: dsb })],
  )
  // its loads are none to pool
  const ladder = fileOf(['2026-12-04', two(5)]).sessions.map((s): Session => ({ ...s, test: 'ladder' }))
  expect(sizesByCartridge([...sessions, ...ladder], records)).toMatchObject([
    { cartridgeId: '38-special', distance: 25, sessions: 2, pooled: { shotCount: 20 } },
    { cartridgeId: '38-special', distance: 100, sessions: 1, pooled: { shotCount: 10 } },
  ])
})

it('has one most for the whole session only where all results that count share it, and three are complete', () => {
  const three = sums([360, 370, 380])
  expect(progressOf(three).whole).toMatchObject({ shots: 40, max: 400 })
  // the best 10 of 13 shots
  const best = { shots: 13, programme: 13, best: 10, max: 100 }
  expect(progressOf(sums([90, 91, 92], best)).whole).toMatchObject({ shots: 10, max: 100 })
  expect(progressOf([...three, ...sums([560], { shots: 60, programme: 60, max: 600 })]).whole).toBeUndefined()
  // in tenths the most is another
  expect(progressOf([...three, ...sums([380], { max: 436 })]).whole).toBeUndefined()
  expect(progressOf(sums([360, 370])).whole).toBeUndefined()
})

it('leaves an incomplete session out of points of whole sessions, and counts it per shot', () => {
  // 210 of 20 shots would be 420 of 400
  const half = sums([210], { shots: 20, state: 'incomplete' })
  const { perShot, counted, mean, best } = progressOf([...half, ...sums([360, 370, 380])])
  expect({ perShot, counted, mean, best: best?.score?.rings }).toEqual({
    perShot: [undefined, 9.5, 9.25, 9],
    counted: 3,
    mean: 9.25,
    best: 380,
  })
  // a tenth complete one is needed for a statement
  const nine = sums([365, 366, 367, 368, 369, 370, 371, 372, 373])
  expect(progressOf([...half, ...nine]).compared).toBeUndefined()
  expect(progressOf([...half, ...nine, ...sums([364])]).compared).toMatchObject({ n: 5 })
  // too few complete ones for points of whole sessions
  expect(progressOf([...half, ...sums([360, 370])])).toMatchObject({ counted: 3, perShot: [10.5, 9.25, 9] })
})
