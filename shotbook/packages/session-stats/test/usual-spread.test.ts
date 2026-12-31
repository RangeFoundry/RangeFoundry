import type { Group } from '@rangefoundry/session-model'
import { normalsFrom, seededUniforms } from '@rangefoundry/statistics'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { groupStats, usualRatio, usualSpread } from '../src/index.ts'

/** The farthest two of `shots` round shots drawn by `normal`. */
function spreadOf(normal: () => number, shots: number): number {
  const at = Array.from({ length: shots }, () => ({ x: normal(), y: normal() }))
  return Math.max(...at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y))))
}

/** The median of the largest group over the smallest, of `runs` times `groups` groups of `shots` with one load. The table has it from 10,000 runs or more. */
function simulated(groups: number, shots: number, runs: number): number {
  const normal = normalsFrom(seededUniforms(1))
  const ratios = Array.from({ length: runs }, () => {
    const all = Array.from({ length: groups }, () => spreadOf(normal, shots))
    return Math.max(...all) / Math.min(...all)
  })
  return ratios.toSorted((a, b) => a - b)[Math.floor(runs / 2)] ?? Number.NaN
}

it.each([
  [2, 5],
  [5, 5],
  [7, 5],
  [10, 5],
  [7, 20],
  [20, 3],
])('of %i groups of %i with one load, the largest is as many times the smallest as the table says', (groups, shots) => {
  expect(simulated(groups, shots, 4000) / (usualRatio(groups, shots) ?? 0)).toBeCloseTo(1, 1)
})

it('says less, never more, for numbers between those of the table, and nothing beyond its shots', () => {
  expect(usualRatio(11, 5)).toBe(usualRatio(10, 5))
  expect(usualRatio(7, 16)).toBe(usualRatio(7, 20))
  expect(usualRatio(40, 5)).toBe(usualRatio(20, 5))
  expect(usualRatio(7, 101)).toBeUndefined()
})

const at = (distance: number) => ({ distance: si<'length'>(distance) })
/** `shots` shots in a line. */
const group = (shots: number, own: Partial<Group> = {}) =>
  groupStats({
    id: `${shots}`,
    name: '',
    aim: { x: si(0), y: si(0) },
    shots: Array.from({ length: shots }, (_, i) => ({ x: si<'length'>(i / 1000), y: si<'length'>(0) })),
    ...own,
  })

it('has a number only for groups with as many placed shots at one distance, and nothing for a single group', () => {
  expect(usualSpread([group(5), group(5), group(0), group(1)])).toEqual({
    groups: 2,
    shots: 5,
    ratio: usualRatio(2, 5),
  })
  expect(usualSpread([group(5), group(4)])).toEqual({ groups: 2 })
  expect(usualSpread([group(4, { misses: 1 }), group(4, { misses: 1 })])).toEqual({ groups: 2 })
  expect(usualSpread([group(5, at(100)), group(5, at(200))])).toEqual({ groups: 2 })
  expect(usualSpread([group(5), group(1)])).toBeUndefined()
})
