import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { sessionStats, testRows } from '../src/index.ts'

const mm = (x: number) => si<'length'>(x / 1000)
/** A group of two shots `wide` mm apart. */
const group = (id: string, wide: number, own: Partial<Group> = {}): Group => ({
  id,
  name: '',
  aim: { x: mm(0), y: mm(0) },
  shots: [
    { x: mm(0), y: mm(0) },
    { x: mm(wide), y: mm(0) },
  ],
  ...own,
})
const charge = (mg: number): Partial<Group> => ({ loadChange: { charge: si<'mass'>(mg / 1e6) } })
const rowsOf = (test: Session['test'], groups: Group[]) => {
  const session: Session = { id: 's', date: '2026-12-29', groups, ...(test && { test }) }
  const ammunition = [{ id: 'own', name: 'Own', kind: 'load' as const, load: { charge: si<'mass'>(75 / 1e6) } }]
  return testRows({ ammunition }, session, sessionStats(session).groups).map((r) => r.group.id)
}

it('sorts a ladder by load: one that the ammunition says among them, equal ones as shot, none last', () => {
  const groups = [
    group('none', 1),
    group('90', 9, charge(90)),
    group('own', 5, { ammunitionId: 'own' }),
    group('70a', 30, charge(70)),
    group('none too', 1),
    group('70b', 2, charge(70)),
  ]
  expect(rowsOf('ladder', groups)).toEqual(['70a', '70b', 'own', '90', 'none', 'none too'])
})

it('keeps an ammunition test in the order it was shot, whatever the results and the loads are', () => {
  expect(rowsOf('ammunition', [group('wide', 40, charge(90)), group('tight', 3, charge(70))])).toEqual([
    'wide',
    'tight',
  ])
})
