import type { Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { setupRuns } from '../src/index.ts'

const origin = { x: si<'length'>(0), y: si<'length'>(0) }
const names = { idNow: (id: string) => id, ammunition: [{ id: 'A', name: 'A', kind: 'load' as const, lot: 'old' }] }
const shot = (date: string, over: Partial<Session['groups'][number]> = {}, test?: Session['test']): Session => ({
  id: date,
  date,
  ...(test && { test }),
  groups: [{ id: 'g', name: '1', aim: origin, shots: [origin], weaponId: 'w', ...over }],
})
const runs = (...sessions: Session[]) =>
  setupRuns(sessions, 'w', names).map(({ kind, first, was, now }) => [kind, first.date, was, now])
const a = { ammunitionId: 'A' }
const b = { ammunitionId: 'B' }

it('takes no borrowed box and no ladder for a change, and starts one with its first session, however late that is entered', () => {
  const before = [shot('2026-01-01', a), shot('2026-01-02', a)]
  expect(runs(...before, shot('2026-01-03', b), shot('2026-01-04', a), shot('2026-01-05', a))).toEqual([])
  expect(runs(...before, shot('2026-02-01', b, 'ammunition'), shot('2026-02-02', b, 'ammunition'))).toEqual([])
  const after = [shot('2026-03-02', b), shot('2026-03-03', b)]
  expect(runs(...after, ...before)).toEqual([['ammunition', '2026-03-02', 'A', 'B']])
  expect(runs(...after, ...before, shot('2026-02-20', b))).toEqual([['ammunition', '2026-02-20', 'A', 'B']])
})

it('finds a new lot of the same load, after groups that name none, and none where the load is another one', () => {
  const lot = (date: string, name: string, of = a) => shot(date, { ...of, lot: name })
  const first = [shot('2026-01-01', a), shot('2026-01-02', a)]
  expect(runs(...first, lot('2026-02-01', 'May'), lot('2026-02-02', 'may '))).toEqual([
    ['lot', '2026-02-01', 'old', 'May'],
  ])
  expect(runs(...first, lot('2026-02-01', '1', b), lot('2026-02-02', '1', b)).map(([kind]) => kind)).toEqual([
    'ammunition',
  ])
})

it('takes a position filled in later for no other one', () => {
  const prone = { position: 'prone' }
  const known = [shot('2026-02-01', prone), shot('2026-02-02', { ...prone, rest: 'bipod' }), shot('2026-02-03', prone)]
  expect(runs(shot('2026-01-01'), shot('2026-01-02'), ...known)).toEqual([])
  const sitting = [shot('2026-03-01', { position: 'sitting' }), shot('2026-03-02', { position: 'sitting' })]
  expect(runs(...known, ...sitting)).toEqual([
    ['position', '2026-03-01', { position: 'prone', rest: 'bipod' }, { position: 'sitting', rest: undefined }],
  ])
})
