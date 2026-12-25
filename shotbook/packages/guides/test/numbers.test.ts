/** The numbers the guides `numbers` and `compare` name, worked out by the app's own statistics on round groups drawn at random. */
import { compare, groupStats, groupSummary } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { guides } from '../src/index.ts'

/** A fixed series of random numbers in (0, 1), so each run has the same groups. */
let state = 12_345
const uniform = () => {
  state = (state * 1_664_525 + 1_013_904_223) % 2 ** 32
  return (state + 0.5) / 2 ** 32
}
const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform())

const times = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make)
const group = (shots: number, spread = 0.01, withVelocities = false) =>
  groupStats({
    id: 'g',
    name: 'G',
    aim: { x: si(0), y: si(0) },
    distance: si(100),
    shots: times(shots, () => ({ x: si(spread * normal()), y: si(spread * normal()) })),
    ...(withVelocities && { velocities: times(shots, () => ({ velocity: si<'velocity'>(800 + 5 * normal()) })) }),
  })
const sizeOf = (shots: number) => group(shots).extremeSpread?.length ?? 0
const mean = (values: number[]) => values.reduce((a, x) => a + x, 0) / values.length

/** How often compare shows that one group spreads `ratio` times as much, with `shots` each. */
const shownIn = (shots: number, ratio: number, withVelocities = false) =>
  mean(
    times(1000, () => {
      const rows = compare([
        groupSummary(group(shots, 0.01, withVelocities)),
        groupSummary(group(shots, 0.01 * ratio, withVelocities)),
      ])
      return rows.find((r) => r.metric === 'cep')?.cells[1]?.meaningful ? 1 : 0
    }),
  )

it('groups of 10 are about a quarter larger than groups of 5', () => {
  expect(mean(times(1500, () => sizeOf(10))) / mean(times(1500, () => sizeOf(5)))).toBeCloseTo(1.24, 1)
})

it('in about half of the tries one of two groups of 5 is 1.3 times the other', () => {
  const far = times(1500, () => {
    const [a, b] = [sizeOf(5), sizeOf(5)]
    return Math.max(a, b) / Math.min(a, b) >= 1.3 ? 1 : 0
  })
  expect(Math.abs(mean(far) - 0.5)).toBeLessThan(0.05)
})

it('twice the spread shows in 3 of 10 tries with 5 shots each, in 7 with 10 and nearly always with 20', () => {
  expect(Math.abs(shownIn(5, 2) - 0.3)).toBeLessThan(0.05)
  expect(Math.abs(shownIn(10, 2) - 0.7)).toBeLessThan(0.08)
  expect(shownIn(20, 2)).toBeGreaterThan(0.95)
})

it('half as much again shows in 1 of 10 tries with 5 shots each, in 3 with 10 and in more than half with 20', () => {
  expect(Math.abs(shownIn(5, 1.5) - 0.1)).toBeLessThan(0.05)
  expect(Math.abs(shownIn(10, 1.5) - 0.3)).toBeLessThan(0.05)
  expect(shownIn(20, 1.5)).toBeGreaterThan(0.55)
})

it('with velocities too, it takes some more shots', () => {
  expect(shownIn(10, 2, true)).toBeLessThan(shownIn(10, 2) - 0.1)
  expect(shownIn(15, 2, true)).toBeGreaterThan(shownIn(10, 2))
})

it('with 15 shots each a group is not too few to compare, with 10 it is when no difference shows', () => {
  const tooFew = [10, 15].map((shots) => {
    const rows = compare([groupSummary(group(shots)), groupSummary(group(shots))])
    return rows.find((r) => r.metric === 'cep')?.cells[1]?.tooFew ?? false
  })
  expect(tooFew).toEqual([true, false])
})

it('with velocities too, 35 shots each are not too few for any value, with 30 they are, and every language says 35', () => {
  const tooFew = [30, 35].map((shots) => {
    const same = groupSummary(group(shots, 0.01, true))
    return compare([same, same]).flatMap((r) => (r.cells[1]?.tooFew ? [r.metric] : []))
  })
  expect(tooFew).toEqual([['velocitySd'], []])
  for (const { guides: own } of Object.values(guides))
    expect(own.compare.steps[0]?.text.match(/\d+/g)).toEqual(['15', '20', '35'])
})

/** The range the app shows for `n` velocities with an SD of 10. */
const rangeOf = (n: number) => {
  const raw = times(n, normal)
  const m = mean(raw)
  const sd = Math.sqrt(raw.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1))
  const velocities = raw.map((x) => ({ velocity: si<'velocity'>(800 + (10 * (x - m)) / sd) }))
  const range = groupStats({ id: 'g', name: 'G', aim: { x: si(0), y: si(0) }, shots: [], velocities }).velocity
    ?.standardDeviationInterval
  return [Math.round(range?.lower ?? 0), Math.round(range?.upper ?? 0)]
}

it('an SD of 10 stands for 6 to 29 from 5 velocities and for 8 to 15 from 20', () => {
  expect([rangeOf(5), rangeOf(20)]).toEqual([
    [6, 29],
    [8, 15],
  ])
})
