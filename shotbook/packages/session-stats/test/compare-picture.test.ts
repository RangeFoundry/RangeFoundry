import type { Group } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { comparePicture, groupStats, groupSummary } from '../src/index.ts'

/** 12 shots on a circle of `r` m around a point off the aim. */
const ring = (id: string, r: number, distance?: number): Group => ({
  id,
  name: id,
  aim: { x: si(0), y: si(0) },
  ...(distance !== undefined && { distance: si(distance) }),
  shots: Array.from({ length: 12 }, (_, i) => ({
    x: si(0.05 + r * Math.cos((i * Math.PI) / 6)),
    y: si(r * Math.sin((i * Math.PI) / 6)),
  })),
})
const compared = (...groups: Group[]) => groups.map((g) => ({ summary: groupSummary(groupStats(g)), groups: [g] }))
const radii = (part: { shots: { x: number; y: number }[] } | undefined) =>
  (part?.shots ?? []).map((s) => Math.hypot(s.x, s.y))

describe('the picture of a comparison', () => {
  it('has lengths at one distance, with the CEP as the table has it', () => {
    const subjects = compared(ring('a', 0.01, 100), ring('b', 0.02, 100))
    const { distance, parts } = comparePicture(subjects, [], undefined)
    expect(distance).toBeUndefined()
    for (const r of radii(parts[1])) expect(r).toBeCloseTo(0.02, 9)
    expect(parts[1]?.cep).toBe(subjects[1]?.summary.cep?.onTarget?.length)
  })

  it('draws groups of one angle as large as each other at several distances', () => {
    const subjects = compared(ring('a', 0.01, 50), ring('b', 0.02, 100), ring('c', 0.02))
    const { distance, parts } = comparePicture(subjects, [], undefined)
    expect(distance).toBe(50)
    for (const r of [...radii(parts[0]), ...radii(parts[1])]) expect(r).toBeCloseTo(0.01, 9)
    for (const i of [0, 1]) expect(parts[i]?.cep).toBeCloseTo((subjects[i]?.summary.cep?.value ?? 0) * 50, 12)
    // without a distance there is no angle
    expect(parts[2]?.shots).toEqual([])
  })

  it('has lengths beside a single shot at another distance, which has no size', () => {
    const one = { ...ring('c', 0.02, 50), shots: ring('c', 0.02).shots.slice(0, 1) }
    expect(comparePicture(compared(one, ring('a', 0.01, 100)), [], undefined).distance).toBeUndefined()
  })

  it('leaves a group without a distance out beside one with a distance, and draws several without', () => {
    const beside = comparePicture(compared(ring('a', 0.01, 100), ring('b', 0.02)), [], undefined)
    expect(beside.parts.map((p) => p.shots.length)).toEqual([12, 0])
    const alone = comparePicture(compared(ring('a', 0.01), ring('b', 0.02)), [], undefined)
    expect(alone.parts.map((p) => p.shots.length)).toEqual([12, 12])
  })

  it('marks the stray shot by its number, also after an excluded one', () => {
    const [a, b] = [ring('a', 0.01, 100), ring('b', 0.01, 100)]
    const far = b.shots.map((s, i) => {
      if (i === 0) return { ...s, excluded: true }
      return i === 4 ? { x: si<'length'>(0.15), y: si<'length'>(0) } : s
    })
    const subjects = compared(a, { ...b, shots: far })
    const strays = subjects
      .slice(1)
      .flatMap(({ groups }) =>
        groups.map((group) => ({ group, number: 5, velocity: false, metric: 'cep' as const, subject: 1, of: 1 })),
      )
    const { parts } = comparePicture(subjects, strays, undefined)
    expect(parts[0]?.strays).toEqual([])
    expect(parts[1]?.strays.map((s) => s.number)).toEqual([5])
    expect(parts[1]?.strays[0]?.at.x).toBeCloseTo(Math.max(...radii(parts[1])), 3)
    // a stray velocity of the same number is no shot
    const speeds = strays.map((s) => ({ ...s, velocity: true }))
    expect(comparePicture(subjects, speeds, undefined).parts[1]?.strays).toEqual([])
  })
})
