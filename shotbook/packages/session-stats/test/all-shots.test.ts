import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { resultsByDiscipline, shotScores, shotsByFace } from '../src/index.ts'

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
  [...resultsByDiscipline({ format: 'shotbook', version: 6, sessions }, records).values()].flat()
/** The offset of the centre of sessions of 20 shots, each session at one of `days`, mm right of the middle. */
const offsetOf = (days: number[]) => {
  const sessions = days.map((x, i) =>
    day(i + 1, [
      on(
        precision,
        Array.from({ length: 20 }, () => x),
      ),
    ]),
  )
  return shotsByFace(resultsOf(sessions), records)[0]?.offset
}
const values = (of: Parameters<typeof shotScores>[0]) => shotScores(of, records).map((s) => s.value)

it('puts only the shots on one face together, without those that do not count', () => {
  const [first, second] = [on(precision, [0, 5, 10]), on('issf-25m-rapid-fire-pistol', [1, 2])]
  const flyer = on(precision, [3, 300]).shots.map((s, i) => ({ ...s, ...(i === 1 && { excluded: true }) }))
  const of = shotsByFace(resultsOf([day(1, [first, second]), day(2, [on(precision, [], { shots: flyer })])]), records)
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
})

it('lists the scores highest first, a miss as 0, and of a complete match only the best that count', () => {
  const groups = [on(precision, [65, 0, 40], { misses: 1 })]
  expect(values({ groups })).toEqual([10, 9, 8, 0])
  expect(values({ groups, state: 'complete', best: 3 })).toEqual([10, 9, 8])
  expect(values({ groups, state: 'incomplete', best: 3 })).toEqual([10, 9, 8, 0])
})
