/** The time that the hits over several sessions are looked at in, counted back from today. */
import { type PlacedGroup, type ShotGroup, spotsOf } from '@rangefoundry/session-stats'

/** From the shortest to the longest. */
const periods = ['week', 'month', 'months3', 'months6', 'year', 'years5', 'decade', 'all'] as const
export type Period = (typeof periods)[number]

export const isPeriod = (x: unknown): x is Period => periods.some((p) => p === x)

const months = { month: 1, months3: 3, months6: 6, year: 12, years5: 60, decade: 120 } as const

const pad = (n: number, digits: number) => String(n).padStart(digits, '0')

/** The day before `period`, which ends on `day`: "2026-02-31" stands behind the last of February, as days are compared as texts. */
function dayBefore(period: Exclude<Period, 'all'>, day: string): string {
  if (period === 'week') return new Date(Date.parse(day) - 7 * 86_400_000).toISOString().slice(0, 10)
  const all = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 - months[period]
  return `${pad(Math.floor(all / 12), 4)}-${pad((all % 12) + 1, 2)}${day.slice(7)}`
}

/** Those of `groups` shot in the `period` up to `day`; one dated later is only among all. */
export function inPeriod<T extends ShotGroup>(groups: readonly T[], period: Period, day: string): T[] {
  if (period === 'all') return [...groups]
  const before = dayBefore(period, day)
  return groups.filter(({ session: { date } }) => date > before && date <= day)
}

/** The periods that say something of the `placed` groups: two sessions on one spot, and more than the next shorter one. */
export function periodsFor(placed: readonly PlacedGroup[], day: string): Period[] {
  let shorter = 0
  return periods.filter((period) => {
    const its = inPeriod(placed, period, day)
    if (its.length === shorter || spotsOf(its).length === 0) return false
    shorter = its.length
    return true
  })
}

/** The one of the `offered` periods that shows what `wanted` does, else the next longer one. */
export const nearestPeriod = (wanted: Period, offered: readonly Period[]): Period | undefined =>
  offered.findLast((p) => periods.indexOf(p) <= periods.indexOf(wanted)) ?? offered[0]
