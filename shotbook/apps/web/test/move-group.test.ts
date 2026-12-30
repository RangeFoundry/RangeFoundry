import { type Group, newGroup, newSession, type Session, type ShotbookFile } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { withMoved } from '../src/move-group.ts'

const nameOf = (n: number) => `Group ${n}`
const full: Group = {
  ...newGroup('g', 'Group 1'),
  shots: [],
  misses: 2,
  cartridgeId: 'c',
  weaponId: 'w',
}
const session = (id: string, ...groups: Group[]): Session => ({ ...newSession(id, '2026-12-28'), groups })
const fileOf = (...sessions: Session[]): ShotbookFile => ({ format: 'shotbook', version: 11, sessions })
const about = { notes: 'new barrel', place: 'Club range', conditions: { temperature: si<'temperature'>(280) } }

it('takes all of the group along, under a name and an id that are free there, and leaves the others', () => {
  const [from, to] = [
    { ...session('a', full, newGroup('h', 'Group 2')), notes: 'windy' },
    session('b', { ...newGroup('g', 'Group 1') }),
  ]
  const move = { from: 'a', groupId: 'g', to, isNew: false, newId: 'free', nameOf }
  const after = withMoved(fileOf(from, to), move).sessions
  expect(after.map((s) => s.groups.map((g) => g.id))).toEqual([['h'], ['g', 'free']])
  expect(after[1]?.groups[1]).toEqual({ ...full, id: 'free', name: 'Group 2' })
  // the note is about the groups that stay
  expect(after.map((s) => s.notes)).toEqual(['windy', undefined])
  // one of the two sessions deleted meanwhile does not come back
  expect(withMoved(fileOf(from), move)).toEqual(fileOf(from))
})

it('goes with what the session says of its only group: all of it to a new one, the note to one that is there', () => {
  const from = { ...session('a', full), ...about }
  const there = { ...session('b'), place: 'At home' }
  const move = { from: 'a', groupId: 'g', newId: 'g', nameOf }
  const [left, added] = withMoved(fileOf(from), { ...move, to: session('new'), isNew: true }).sessions
  expect(left).toEqual(session('a'))
  expect(added).toMatchObject({ id: 'new', groups: [full], ...about })
  const [rest, joined] = withMoved(fileOf(from, there), { ...move, to: there, isNew: false }).sessions
  expect(rest).toEqual({ ...from, groups: [], notes: undefined })
  expect(joined).toMatchObject({ place: 'At home', notes: 'new barrel' })
  expect(joined?.conditions).toBeUndefined()
})
