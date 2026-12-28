import type { PlacedGroup } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { inPeriod, nearestPeriod, type Period, periodsFor } from '../src/period.ts'

const shotOn = (date: string, spot = 'a'): PlacedGroup => ({
  session: { id: date, date, groups: [] },
  group: { id: 'g', name: '', aim: { x: si(0), y: si(0) }, shots: [] },
  faceId: spot,
  isMixed: false,
  spot,
})

it.each<[Period, string, string, string]>([
  ['week', '2026-03-03', '2026-02-24', '2026-02-25'],
  ['month', '2026-12-28', '2026-11-28', '2026-11-29'],
  // there is no 31 February
  ['month', '2026-03-31', '2026-02-28', '2026-03-01'],
  ['months3', '2026-01-15', '2025-10-15', '2025-10-16'],
  ['months6', '2026-06-30', '2025-12-30', '2025-12-31'],
  ['year', '2028-02-29', '2027-02-28', '2027-03-01'],
  ['years5', '2026-12-28', '2021-12-28', '2021-12-29'],
  ['decade', '2026-12-28', '2016-12-28', '2016-12-29'],
])('%s up to %s leaves out %s and what is dated later, and begins on %s', (period, day, out, first) => {
  const dates = [day, first, out, '2029-01-01'].map((d) => shotOn(d))
  expect(inPeriod(dates, period, day).map((p) => p.session.date)).toEqual([day, first])
  expect(inPeriod(dates, 'all', day)).toHaveLength(4)
})

it('offers only periods that show more than the next shorter one, and none before two sessions on one target', () => {
  const day = '2026-12-28'
  const last = [shotOn('2026-12-27'), shotOn('2026-12-26', 'b')]
  expect(periodsFor(last, day)).toEqual([])
  expect(periodsFor([...last, shotOn('2026-12-01')], day)).toEqual(['month'])
  const offered = periodsFor([...last, shotOn('2026-12-01'), shotOn('2024-05-01'), shotOn('2010-05-01')], day)
  expect(offered).toEqual(['month', 'years5', 'all'])
  // a year shows what the month does
  expect(nearestPeriod('year', offered)).toBe('month')
  expect(nearestPeriod('decade', offered)).toBe('years5')
  // and without two sessions in a year it is the next longer one
  expect(nearestPeriod('year', ['years5', 'all'])).toBe('years5')
})
