/** The time that the statistics and the hits over several sessions are looked at in, counted back from today. */
import { useState } from 'react'
import { readStored, writeStored } from './stored.ts'

/** From the shortest to the longest. */
const periods = ['week', 'month', 'months3', 'months6', 'year', 'years5', 'decade', 'all'] as const
export type Period = (typeof periods)[number]

export const isPeriod = (x: unknown): x is Period => periods.some((p) => p === x)

const periodKey = 'shotbook.period'

/** The period chosen last on this device, or a year, and the way to choose another. */
export function useStoredPeriod(): [Period, (period: Period) => void] {
  const [wanted, setWanted] = useState((): Period => {
    const stored = readStored(periodKey)
    return isPeriod(stored) ? stored : 'year'
  })
  return [
    wanted,
    (period) => {
      setWanted(period)
      writeStored(periodKey, period)
    },
  ]
}

interface Dated {
  date: string
}

const months = { month: 1, months3: 3, months6: 6, year: 12, years5: 60, decade: 120 } as const

const pad = (n: number, digits: number) => String(n).padStart(digits, '0')

/** The day before `period`, which ends on `day`: "2026-02-31" stands behind the last of February, as days are compared as texts. */
export function dayBefore(period: Exclude<Period, 'all'>, day: string): string {
  if (period === 'week') return new Date(Date.parse(day) - 7 * 86_400_000).toISOString().slice(0, 10)
  const all = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 - months[period]
  return `${pad(Math.floor(all / 12), 4)}-${pad((all % 12) + 1, 2)}${day.slice(7)}`
}

/** Those of `sessions` in the `period` up to `day`; one dated later is only among all. */
export function inPeriod<T extends Dated>(sessions: readonly T[], period: Period, day: string): T[] {
  if (period === 'all') return [...sessions]
  const before = dayBefore(period, day)
  return sessions.filter(({ date }) => date > before && date <= day)
}

/** The periods with some of `sessions`, and more than in the next shorter one. */
export function periodsWith(sessions: readonly Dated[], day: string): Period[] {
  let shorter = 0
  return periods.filter((period) => {
    const { length } = inPeriod(sessions, period, day)
    if (length === shorter) return false
    shorter = length
    return true
  })
}

/** The `wanted` period, or the next longer one with some of `sessions`; all without any. */
export const periodHeld = (wanted: Period, sessions: readonly Dated[], day: string): Period =>
  periods.slice(periods.indexOf(wanted)).find((p) => inPeriod(sessions, p, day).length > 0) ?? 'all'

/** `offered` with `period` among them, from the shortest to the longest. */
export const withPeriod = (offered: readonly Period[], period: Period): Period[] =>
  periods.filter((p) => p === period || offered.includes(p))
