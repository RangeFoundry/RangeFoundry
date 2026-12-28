import { type Group, newGroup, newSession, type Session, type ShotbookFile } from '@rangefoundry/session-model'
import { expect, it } from 'vitest'
import { groupFor, withMoved } from '../src/move-group.ts'

const nameOf = (n: number) => `Group ${n}`
const full: Group = {
  ...newGroup('g', 'Group 1'),
  shots: [],
  misses: 2,
  cartridgeId: 'c',
  weaponId: 'w',
}
const session = (id: string, ...groups: Group[]): Session => ({ ...newSession(id, '2026-12-28'), groups })
const fileOf = (...sessions: Session[]): ShotbookFile => ({ format: 'shotbook', version: 7, sessions })
const move = (file: ShotbookFile, from: Session, to: Session) => {
  const moved = groupFor(to, full, from, nameOf)
  return { moved, after: withMoved(file, { from, group: full, to, moved }).sessions }
}

it('takes all of the group along, under a name and an id that are free there, and leaves the others', () => {
  const [from, to] = [
    { ...session('a', full, newGroup('h', 'Group 2')), notes: 'windy' },
    session('b', { ...newGroup('g', 'Group 1') }),
  ]
  const { moved, after } = move(fileOf(from, to), from, to)
  expect(moved).toEqual({ ...full, id: moved.id, name: 'Group 2' })
  expect(moved.id).not.toBe('g')
  expect(after.map((s) => s.groups.map((g) => g.id))).toEqual([['h'], ['g', moved.id]])
  // the note is about the groups that stay
  expect(after.map((s) => s.notes)).toEqual(['windy', undefined])
})

it('goes to a new session, with the note of the session where it was alone', () => {
  const from = { ...session('a', full), notes: 'new barrel' }
  const { after } = move(fileOf(from), from, session('new'))
  expect(after.map((s) => [s.id, s.groups.map((g) => g.id), s.notes])).toEqual([
    ['a', [], undefined],
    ['new', ['g'], 'new barrel'],
  ])
})
