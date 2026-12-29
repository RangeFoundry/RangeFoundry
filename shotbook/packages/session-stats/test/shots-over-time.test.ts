import type { Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { shotsOverTime } from '../src/index.ts'

const zero = si<'length'>(0)
const at = { x: zero, y: zero }
const session = (date: string, shots: number, excluded = 0): Session => ({
  id: date,
  date,
  groups: [
    {
      id: 'g',
      name: '',
      aim: at,
      misses: 1,
      shots: Array.from({ length: shots }, (_, i) => ({ ...at, ...(i < excluded && { excluded: true }) })),
    },
  ],
})
const sum = (bars: readonly { shots: number }[]) => bars.reduce((n, b) => n + b.shots, 0)

it.each([
  ['2026-12-28', '2025-12-28', '2025-12-29', ['2025-12', '2026-12']],
  // the 31st day before a month without one
  ['2026-03-31', '2025-03-31', '2025-04-01', ['2025-03', '2026-03']],
])('has 13 months for the 12 up to %s, which add up to the shots of the period', (day, after, first, ends) => {
  const sessions = [session(day, 9), session(first, 4, 2), session('2026-01-31', 2), session('2026-01-01', 1)]
  const bars = shotsOverTime(sessions, 'month', { after, day })
  expect(bars).toHaveLength(13)
  expect([bars[0]?.at, bars.at(-1)?.at]).toEqual(ends)
  // with the misses and the excluded shots, as everywhere
  expect(sum(bars)).toBe(9 + 4 + 2 + 1 + 4)
  expect(bars.find((b) => b.at === '2026-01')).toEqual({ at: '2026-01', sessions: 2, shots: 5 })
})

it('has every day after the one before the period, also where that is none, as 31 February', () => {
  const days = shotsOverTime([session('2026-03-01', 4)], 'day', { after: '2026-02-31', day: '2026-03-31' })
  expect([days.length, days[0]]).toEqual([31, { at: '2026-03-01', sessions: 1, shots: 5 }])
  expect(shotsOverTime([], 'day', { after: '2026-02-24', day: '2026-03-03' })).toHaveLength(7)
})

it('goes by year from the first session to the last, also one dated later, and counts none without a shot', () => {
  const empty: Session = { id: 'e', date: '2020-01-01', groups: [] }
  const bars = shotsOverTime([session('2027-05-01', 2), session('2024-05-01', 1), empty], 'year', {
    after: undefined,
    day: '2026-12-28',
  })
  expect(bars.map((b) => [b.at, b.sessions, b.shots])).toEqual([
    ['2024', 1, 2],
    ['2025', 0, 0],
    ['2026', 0, 0],
    ['2027', 1, 3],
  ])
})
