/** The time that the statistics and the hits over several sessions are looked at in, counted back from today. */
import { type PlacedGroup, spotsOf } from '@rangefoundry/session-stats'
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

/** What has the day of its session. */
interface Dated {
  session: { date: string }
}

const months = { month: 1, months3: 3, months6: 6, year: 12, years5: 60, decade: 120 } as const

const pad = (n: number, digits: number) => String(n).padStart(digits, '0')

/** The day before `period`, which ends on `day`: "2026-02-31" stands behind the last of February, as days are compared as texts. */
export function dayBefore(period: Exclude<Period, 'all'>, day: string): string {
  if (period === 'week') return new Date(Date.parse(day) - 7 * 86_400_000).toISOString().slice(0, 10)
  const all = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 - months[period]
  return `${pad(Math.floor(all / 12), 4)}-${pad((all % 12) + 1, 2)}${day.slice(7)}`
}

/** Those of `groups` shot in the `period` up to `day`; one dated later is only among all. */
export function inPeriod<T extends Dated>(groups: readonly T[], period: Period, day: string): T[] {
  if (period === 'all') return [...groups]
  const before = dayBefore(period, day)
  return groups.filter(({ session: { date } }) => date > before && date <= day)
}

/** The periods in which there is something of `groups` that `says` anything, and more than in the next shorter one. */
export function periodsWith<T extends Dated>(
  groups: readonly T[],
  day: string,
  says: (its: readonly T[]) => boolean = (its) => its.length > 0,
): Period[] {
  let shorter = 0
  return periods.filter((period) => {
    const its = inPeriod(groups, period, day)
    if (its.length === shorter || !says(its)) return false
    shorter = its.length
    return true
  })
}

/** The periods that say something of the `placed` groups: two sessions on one spot. */
export const periodsFor = (placed: readonly PlacedGroup[], day: string): Period[] =>
  periodsWith(placed, day, (its) => spotsOf(its).length > 0)

/** The `wanted` period, or the next longer one with some of `groups`; all without any. */
export const periodHeld = (wanted: Period, groups: readonly Dated[], day: string): Period =>
  periods.slice(periods.indexOf(wanted)).find((p) => inPeriod(groups, p, day).length > 0) ?? 'all'

/** `offered` with `period` among them, from the shortest to the longest. */
export const withPeriod = (offered: readonly Period[], period: Period): Period[] =>
  periods.filter((p) => p === period || offered.includes(p))

/** The one of the `offered` periods that shows what `wanted` does, else the next longer one. */
export const nearestPeriod = (wanted: Period, offered: readonly Period[]): Period | undefined =>
  offered.findLast((p) => periods.indexOf(p) <= periods.indexOf(wanted)) ?? offered[0]
