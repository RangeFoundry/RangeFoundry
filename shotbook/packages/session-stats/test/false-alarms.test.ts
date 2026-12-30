/** A small version of `simulation-table.ts`: the promises of the texts, on fixed seeds. */
import { normalsFrom, seededUniforms } from '@rangefoundry/statistics'
import { describe, expect, it, vi } from 'vitest'
import { type Answer, effectOf, type WeaponDay } from '../src/index.ts'
import { type Setup, shares } from './simulation.ts'

// the sessions of 4 groups take over 30 s on a shared runner
vi.setConfig({ testTimeout: 120_000 })

const setups = (counts: readonly number[], all: Partial<Setup> = {}): Setup[] =>
  counts.map((shots) => ({ shots, ...all }))

describe('compare where nothing differs', () => {
  it.each([
    ['groups of 10', setups([10, 10]), false],
    ['groups twice as tall as wide', setups([20, 20], { long: 2 }), false],
    ['four groups, three of them small', setups([50, 5, 5, 5]), false],
    ['three velocities against 15', setups([3, 15], { velocitiesOnly: true }), false],
    ['sessions of 4 groups of 5', setups([20, 20]), true],
    ['1 shot in 20 at three times the spread, 10 each', setups([10, 10], { wild: true }), false],
    ['1 shot in 20 at three times the spread, 20 each', setups([20, 20], { wild: true }), false],
  ])('shows a difference in at most 5 of 100 comparisons: %s', (_, compared, pooled) => {
    const { any } = shares(compared, pooled, 1500)
    // 5 in 100, and what 1500 draws can add to it
    expect(any).toBeLessThan(0.063)
    // and is not so strict that it finds nothing
    expect(any).toBeGreaterThan(0.01)
  })
})

/** How often a CEP twice as large is found. */
const doubled = (shots: number) => shares([{ shots }, { shots, ratio: 2 }], false, 500).cep

it('finds a CEP twice as large in nearly half of the cases with 10 shots each, and nearly always with 20', () => {
  expect(doubled(10)).toBeGreaterThan(0.42)
  expect(doubled(20)).toBeGreaterThan(0.9)
})

it('shows no difference for one flyer alone, and seldom calls a shot stray that is none', () => {
  const twenty = { shots: 20 }
  expect(shares([twenty, { ...twenty, flyers: 1 }], false, 500).any).toBeLessThan(0.08)
  expect(shares([twenty, { ...twenty, ratio: 2 }], false, 300).stray).toBeLessThan(0.15)
})

it('seldom says of normal shots and velocities that one makes a value much larger', () => {
  for (const shots of [5, 10, 20]) expect(shares([{ shots }, { shots }], false, 500).larger).toBeLessThan(0.1)
})

/** How many of 100 shooters get each answer by the 10th session after a change that brings `gain` rings a shot, and how many are told of a change at either look, in `kinds` disciplines. The days differ by 0.1 rings, 40 shots each. */
function answersTo({ gain, kinds }: { gain: number; kinds: number }, shooters = 2000) {
  const normal = normalsFrom(seededUniforms(20261230))
  const spread = Math.hypot(0.1, 0.9 / Math.sqrt(40))
  const change = { id: 'c', date: '2026-02-01', parts: ['trigger' as const], was: {} }
  const count: Record<Answer | 'told', number> = { better: 0, worse: 0, none: 0, few: 0, never: 0, told: 0 }
  for (let shooter = 0; shooter < shooters; shooter++) {
    const days = Array.from({ length: 20 }, (_, i): WeaponDay => {
      const date = `2026-0${i < 10 ? 1 : 3}-${10 + (i % 10)}`
      const values = Array.from({ length: kinds }, (_k, k) => {
        const value = 9 + spread * normal() + (i < 10 ? 0 : gain)
        const said = { ammunitionId: undefined, lot: undefined, place: {} }
        return { key: `${k}`, kind: 'score' as const, value, shown: value, groups: [], said }
      })
      return { session: { id: `${i}`, date, groups: [] }, values }
    })
    const looks = [15, 20].map((n) => effectOf(days.slice(0, n), { change }, { changes: [change], runs: [], r: {} }))
    if (looks.flat().some((e) => e.answer === 'better' || e.answer === 'worse')) count.told++
    const last = looks[1]?.[0]
    if (last) count[last.answer]++
  }
  const share = (n: number) => (100 * n) / shooters
  return { better: share(count.better), none: share(count.none), told: share(count.told) }
}

describe('before and after a change', () => {
  it.each([1, 3])('tells at most 3 of 100 shooters of a change that did nothing, with %i kinds', (kinds) => {
    expect(answersTo({ gain: 0, kinds }).told).toBeLessThanOrEqual(3)
  })

  it('finds half a ring a shot, and does not call it no difference', () => {
    const { better, none } = answersTo({ gain: 0.5, kinds: 1 })
    expect(better).toBeGreaterThan(95)
    expect(none).toBeLessThan(1)
  })
})
