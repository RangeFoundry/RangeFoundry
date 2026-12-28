import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  distanceOf,
  followingIn,
  givenIn,
  newGroup,
  type Session,
  sharedOf,
  withDistance,
  withGroupSetup,
  withNextSetup,
  withOthers,
  withShared,
} from '../src/index.ts'

const m = (x: number) => si<'length'>(x)
/** A session at `own` with a group at each of `distances`. */
const at = (own: number | undefined, ...distances: (number | undefined)[]): Session => ({
  id: 's',
  date: '2026-12-26',
  ...(own !== undefined && { distance: m(own) }),
  groups: distances.map((d, i) => ({ ...newGroup(`g${i}`, ''), ...(d !== undefined && { distance: m(d) }) })),
})
const distancesIn = (s: Session) => [s.distance, ...s.groups.map((g) => g.distance)]

it('a session without a distance is shot at the one most of its groups have, the first of several', () => {
  expect([at(50, 25), at(undefined, 10, 25, 25), at(undefined, 25, 10), at(undefined)].map(distanceOf)).toEqual([
    50,
    25,
    25,
    undefined,
  ])
})

describe('another distance of the session', () => {
  it('goes to the groups at the old one and to those without one, and not to those with their own', () => {
    expect(distancesIn(withDistance(at(25, 25, 10, undefined), m(50)))).toEqual([50, 50, 10, 50])
    // read from a table, a session says none itself
    expect(distancesIn(withDistance(at(undefined, 25, 25, 10), m(50)))).toEqual([50, 50, 50, 10])
  })

  it('leaves a group shot at several distances without one', () => {
    const several = at(25, 25, undefined)
    expect(distancesIn(withDistance(several, m(50), (g) => g.id === 'g1'))).toEqual([50, 50, undefined])
  })

  it('is no longer left open in a group whose photo did not say it', () => {
    const { groups, ...session } = at(25, undefined)
    const open = groups.map((g) => withGroupSetup(g, { distance: undefined }))
    expect(withDistance({ ...session, groups: open }, m(50)).groups[0]).not.toHaveProperty('leftOpen')
  })
})

/** That of the session once its last group is at `d`. */
const distanceAfter = (before: Session, d: number) => {
  const groups = before.groups.map((g, i) => (i === before.groups.length - 1 ? { ...g, distance: m(d) } : g))
  return withNextSetup(before, { ...before, groups }).distance
}

describe('another distance of the last group', () => {
  it.each([
    ['is its own while another group is at that of the session', at(25, 25, 25), 25],
    ['is its own where the session had said another before', at(25, undefined), 25],
    ['is its own where the session goes by most of its groups', at(undefined, 25, 25, 25), 25],
    ['is that of the session where it alone was at it', at(25, 25), 10],
    ['is that of the session where that has none', at(undefined, undefined), 10],
  ])('%s', (_, before, expected) => {
    expect(distanceAfter(before, 10)).toBe(expected)
  })
})

/** A session with the cartridge `own` and a group with each of `ids`. */
const loaded = (own: string | undefined, ...ids: (string | undefined)[]): Session => ({
  ...at(undefined),
  ...(own && { cartridgeId: own }),
  groups: ids.map((id, i) => ({ ...newGroup(`g${i}`, ''), ...(id && { cartridgeId: id }) })),
})
const idsAfter = (s: Session) => withShared(s, 'cartridgeId', 'new').groups.map((g) => g.cartridgeId)

it('another cartridge of the session goes to the groups that have none of their own', () => {
  // the session itself has that of its last group
  const mixed = loaded('b', 'a', 'a', undefined, 'b')
  expect(sharedOf(mixed, 'cartridgeId')).toBe('a')
  expect(idsAfter(mixed)).toEqual(['new', 'new', 'new', 'b'])
  expect(idsAfter(loaded('a', undefined))).toEqual(['new'])
  // one of two is enough, but one of many speaks for itself alone, also once the others are cleared
  expect(idsAfter(loaded('a', 'a', undefined))).toEqual(['new', 'new'])
  const alone = loaded('b', undefined, undefined, 'b')
  expect(sharedOf(alone, 'cartridgeId')).toBeUndefined()
  expect(idsAfter(alone)).toEqual(['new', 'new', 'b'])
  const cleared = withShared(loaded('a', 'a', 'a', 'a', 'b', undefined), 'cartridgeId', undefined)
  expect(sharedOf(cleared, 'cartridgeId')).toBeUndefined()
  expect(idsAfter(cleared)).toEqual(['new', 'new', 'new', 'b', 'new'])
  // of as many with each, those with the other one keep it too, as long as the sheet is open
  const tied = loaded('a', 'a', 'b')
  const none = withShared(tied, 'cartridgeId', undefined, tied)
  expect(sharedOf(followingIn(none, tied, 'cartridgeId'), 'cartridgeId')).toBeUndefined()
  expect(withShared(none, 'cartridgeId', 'new', tied).groups.map((g) => g.cartridgeId)).toEqual(['new', 'b'])
  const apart = at(25, 25, 50)
  const open = withDistance(apart, undefined, undefined, apart)
  expect(distanceOf(followingIn(open, apart, 'distance'))).toBeUndefined()
  expect(distancesIn(withDistance(open, m(10), undefined, apart))).toEqual([10, 10, 50])
})

const change = (before: Session, values: Parameters<typeof withGroupSetup>[1]) => {
  const groups = before.groups.map((g, i) => (i === 0 ? withGroupSetup(g, values) : g))
  const after = { ...before, groups }
  return { after, given: givenIn(before, after, 'g0') }
}

describe('what one group is given, for the others too', () => {
  it('goes to those that go with the session, and not to those with their own, though the first one had the same', () => {
    const { after, given } = change(at(100, 50, 50, 100, 100, 100), { distance: m(25) })
    if (!given) throw new Error('nothing given')
    const { session, n } = withOthers(after, given)
    expect(distancesIn(session)).toEqual([25, 25, 50, 25, 25, 25])
    expect(n).toBe(3)
  })

  it('goes to those without it and those that had that of the session', () => {
    const { after, given } = change(loaded('a', 'a', 'a', undefined, 'own'), { cartridgeId: 'b' })
    if (!given) throw new Error('nothing given')
    const { session, n } = withOthers(after, given)
    expect(session.groups.map((g) => g.cartridgeId)).toEqual(['b', 'b', 'b', 'own'])
    expect(n).toBe(2)
    expect(withOthers(session, given).n).toBe(0)
  })

  it('takes the session to the distance none of its groups is at any more, and leaves one shot at several alone', () => {
    const { after, given } = change(at(25, 25, 25, undefined), { distance: m(50) })
    if (!given) throw new Error('nothing given')
    expect(distancesIn(withOthers(after, given, (g) => g.id === 'g2').session)).toEqual([50, 50, 50, undefined])
  })

  it('is no offer for a value taken away, nor once the group has another again', () => {
    const before = loaded('a', 'a', 'a')
    expect(change(before, { cartridgeId: undefined }).given).toBeUndefined()
    const { given } = change(before, { cartridgeId: 'b' })
    expect(given && withOthers(before, given).n).toBe(0)
  })
})
