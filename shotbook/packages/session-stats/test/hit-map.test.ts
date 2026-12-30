import type { Point } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { type HitMap, hitMap } from '../src/index.ts'

const at = (x: number, y: number): Point => ({ x: si(x), y: si(y) })

/** `n` hits with an SD of 10 mm around each of `centres` in turn, the same at each run. */
function hitsAround(n: number, centres: readonly number[] = [0]): Point[] {
  let seed = 7
  const next = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647
  const normal = () => Math.sqrt(-2 * Math.log(next())) * Math.cos(2 * Math.PI * next()) * 0.01
  return Array.from({ length: n }, (_, i) => at((centres[i % centres.length] ?? 0) + normal(), normal()))
}

/** Whether `p` is inside `lines`: a ray from it cuts them an odd number of times. */
const isIn = (lines: HitMap['half'], p: Point) =>
  lines
    .flatMap((line) => line.map((a, i) => [a, line[(i + 1) % line.length] ?? a] as const))
    .filter(([a, b]) => a.y > p.y !== b.y > p.y && p.x < a.x + ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y)).length %
    2 ===
  1

const mapOf = (hits: Point[], hole?: number): HitMap => {
  const map = hitMap(hits, hole)
  if (!map) throw new Error('no map')
  return map
}

it('is there from 50 hits on', () => {
  expect(hitMap(hitsAround(49))).toBeUndefined()
  expect(hitMap(hitsAround(50))).toBeDefined()
})

it('has half and three quarters of the hits in its areas, also with one hit far off', () => {
  for (const n of [50, 101, 1000])
    for (const hits of [hitsAround(n), [...hitsAround(n - 1), at(2, 1)]]) {
      const map = mapOf(hits)
      for (const [lines, share] of [
        [map.half, 0.5],
        [map.most, 0.75],
      ] as const)
        expect(Math.abs(hits.filter((p) => isIn(lines, p)).length - n * share), `${n}, ${share}`).toBeLessThanOrEqual(1)
      const covered = hits.filter((p) => map.covers(p)).length
      expect(Math.abs(covered - n * 0.75), `${n}`).toBeLessThanOrEqual(1)
    }
})

it('shows two clusters as two areas', () => {
  expect(mapOf(hitsAround(100, [-0.03, 0.03])).half).toHaveLength(2)
  expect(mapOf(hitsAround(100)).half).toHaveLength(1)
})

it('keeps two clusters apart also with one hit far off', () => {
  const { half, most } = mapOf([...hitsAround(60, [-0.04, 0.04]), at(0.9, -0.7)])
  expect([half.length, most.length]).toEqual([2, 2])
})

it('has closed lines of numbers around hits on one point, and in one row', () => {
  const [point, row] = [
    Array.from({ length: 60 }, () => at(0.1, 0.1)),
    Array.from({ length: 60 }, (_, i) => at(i / 1000, 0.1)),
  ]
  for (const [hits, hole] of [
    [point, 0.009],
    [point, 0],
    [row, 0.009],
  ] as const) {
    const map = mapOf(hits, hole)
    for (const lines of [map.half, map.most]) {
      expect(lines.length).toBeGreaterThan(0)
      const step = Math.max(hits === row ? 0.06 : 0, hole, 2e-4) / 5
      for (const line of lines)
        line.forEach((p, i) => {
          const next = line[(i + 1) % line.length] ?? p
          // NaN is not less either
          expect(Math.hypot(next.x - p.x, next.y - p.y)).toBeLessThan(step)
        })
    }
  }
})
