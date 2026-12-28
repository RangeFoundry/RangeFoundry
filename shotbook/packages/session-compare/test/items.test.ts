import { emptyShotbookFile, type Group, type Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { compareSearch } from '../src/address.ts'
import { chosenOf, itemsOf, summaryOf, withPick } from '../src/index.ts'

const group = (id: string, over: Partial<Group> = {}): Group => ({
  id,
  name: id,
  aim: { x: si(0), y: si(0) },
  shots: [0, 0.01].map((x) => ({ x: si(x), y: si(0) })),
  ...over,
})
const session = (id: string, date: string, ...groups: Group[]): Session => ({ id, date, distance: si(100), groups })
const file = {
  ...emptyShotbookFile(),
  sessions: [session('old', '2026-01-02', group('a')), session('new', '2026-05-01', group('a'), group('b'))],
}

describe('the address of the compare screen', () => {
  it.each([
    [{}, undefined, undefined],
    [{ kind: 'groups', pick: 5 }, undefined, undefined],
    [{ kind: 'sessions', pick: { a: 1 } }, 'sessions', undefined],
    [{ kind: ['sessions'], pick: ['a', 1, null, 'a', 'b'] }, undefined, ['a', 'b']],
  ])('%j is read as %s and %j', (search, kind, pick) => {
    // both keys are there: the router would keep the raw value of one left out
    expect(Object.entries(compareSearch(search))).toEqual([
      ['kind', kind],
      ['pick', pick],
    ])
  })
})

/** A bull `x` mm right of the middle. */
const bull = (x: number, sighter?: true) => ({ x: { value: x }, y: { value: 0 }, ...(sighter && { sighter }) })

const sameDay = (id: string, over: Partial<Session> = {}): Session => ({
  ...session(id, '2026-05-01', group('a')),
  ...over,
})

it('numbers the sessions that would read the same: one day, one name, one place', () => {
  const sessions = [
    sameDay('1'),
    sameDay('2', { name: 'Load A' }),
    sameDay('3'),
    sameDay('4', { place: 'Hall' }),
    sameDay('5', { name: ' ' }),
  ]
  const nthOf = (kind: 'groups' | 'sessions') => itemsOf({ ...file, sessions }, kind).map((i) => i.nth)
  expect(nthOf('sessions')).toEqual([3, undefined, 2, undefined, 1])
  expect(nthOf('groups')).toEqual(nthOf('sessions'))
  expect(itemsOf(file, 'groups').map((i) => i.nth)).toEqual([undefined, undefined, undefined])
})

describe('the picks', () => {
  const items = itemsOf(file, 'groups')

  it('come from the newest session first, a group by its session', () => {
    expect(items.map((i) => i.id)).toEqual(['new/a', 'new/b', 'old/a'])
    expect(itemsOf(file, 'sessions').map((i) => i.id)).toEqual(['new', 'old'])
  })

  it('keep their order, leave out what is gone, and are four at most', () => {
    expect(chosenOf(items, ['old/a', 'gone', 'new/a']).map((i) => i.id)).toEqual(['old/a', 'new/a'])
    const many = itemsOf(
      { ...file, sessions: [session('s', '2026-01-01', ...['a', 'b', 'c', 'd', 'e'].map((x) => group(x)))] },
      'groups',
    )
    expect(
      chosenOf(
        many,
        many.map((i) => i.id),
      ),
    ).toHaveLength(4)
  })

  it('have the sizes at the distance of their group', () => {
    const [item] = itemsOf(
      { ...file, sessions: [session('s', '2026-01-01', group('g', { distance: si(50) }))] },
      'groups',
    )
    expect(item && summaryOf(item, undefined).extremeSpread?.onTarget).toEqual({ length: 0.01, distance: 50 })
  })

  it('count each shot of a sheet of several bulls from its own bull, and no sighting shot', () => {
    const faces = [{ id: 'sheet', bulls: [bull(0), bull(100), bull(200, true)] }]
    const shots = [-0.001, 0.101, 0.23].map((x) => ({ x: si<'length'>(x), y: si<'length'>(0) }))
    const g = group('g', { faceId: 'sheet', distance: si(100), shots })
    const sheet = { ...file, sessions: [session('s', '2026-01-01', g)] }
    for (const kind of ['groups', 'sessions'] as const) {
      const [item] = itemsOf(sheet, kind)
      const summary = item && summaryOf(item, faces, { score: { value: si(19) } })
      expect(summary?.shotCount.value).toBe(2)
      expect(summary?.score?.value).toBe(19)
      expect(summary?.extremeSpread?.onTarget?.length).toBeCloseTo(0.002, 12)
    }
  })
})

it('puts a new pick before the first that is newer, and leaves the order of the others', () => {
  const items = itemsOf(file, 'groups')
  expect(withPick(items, ['new/a'], 'old/a')).toEqual(['old/a', 'new/a'])
  expect(withPick(items, ['new/b'], 'new/a')).toEqual(['new/a', 'new/b'])
  expect(withPick(items, ['new/a'], 'new/b')).toEqual(['new/a', 'new/b'])
  // a stored link with the newer one first
  expect(withPick(items, ['new/a', 'old/a'], 'new/b')).toEqual(['new/a', 'old/a', 'new/b'])
})
