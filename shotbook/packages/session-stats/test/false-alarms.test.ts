/** A small version of `simulation-table.ts`: the promises of the texts, on fixed seeds. */
import { describe, expect, it, vi } from 'vitest'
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
