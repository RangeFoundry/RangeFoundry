/** How much was shot in each day, month or year. */
import { type Session, shotsFired } from '@rangefoundry/session-model'

export type BarStep = 'day' | 'month' | 'year'

/** What was shot in one step of time. */
export interface ShotBar {
  /** The day, the month or the year: "2026-12-28", "2026-12" or "2026". */
  at: string
  /** Those with a shot. */
  sessions: number
  shots: number
}

/** So much of a date names a step. */
const lengths = { day: 10, month: 7, year: 4 } as const

const pad = (n: number, digits: number) => String(n).padStart(digits, '0')

/** The step before `at`. */
function before(at: string, step: BarStep): string {
  if (step === 'day') return new Date(Date.parse(at) - 86_400_000).toISOString().slice(0, 10)
  const year = Number(at.slice(0, 4))
  if (step === 'year') return pad(year - 1, 4)
  const month = Number(at.slice(5))
  return month === 1 ? `${pad(year - 1, 4)}-12` : `${pad(year, 4)}-${pad(month - 1, 2)}`
}

/** The shots of `sessions` in every `step` up to `day`, or to the last session where that is dated later, the oldest first, also those without any. They begin after the day `after`, by month or year with the one it is in: 12 months take 13. Without it they begin with the first session. */
export function shotsOverTime(
  sessions: readonly Session[],
  step: BarStep,
  { after, day }: { after: string | undefined; day: string },
): ShotBar[] {
  const by = Map.groupBy(
    sessions
      .map(({ date, groups }) => ({ date, shots: groups.reduce((n, g) => n + shotsFired(g), 0) }))
      .filter((s) => s.shots > 0),
    (s) => s.date.slice(0, lengths[step]),
  )
  const dates = [day, ...by.keys()].map((x) => x.slice(0, lengths[step])).toSorted()
  const first = after?.slice(0, lengths[step]) ?? dates[0] ?? day
  const bars: ShotBar[] = []
  for (let at = dates.at(-1) ?? day; at > first || (at === first && at !== after); at = before(at, step)) {
    const its = by.get(at) ?? []
    bars.push({ at, sessions: its.length, shots: its.reduce((n, s) => n + s.shots, 0) })
  }
  return bars.toReversed()
}
