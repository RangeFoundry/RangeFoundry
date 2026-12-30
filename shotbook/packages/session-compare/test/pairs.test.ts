import { loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { type CompareKind, itemsOf, pairsOf, partnersOf } from '../src/index.ts'

const group = (id: string, over: Partial<Group> = {}): Group => ({
  id,
  name: id,
  aim: { x: si(0), y: si(0) },
  cartridgeId: 'c',
  faceId: 'f',
  distance: si(100),
  shots: [0, 0.01].map((x) => ({ x: si(x), y: si(0) })),
  ...over,
})
const session = (id: string, date: string, ...groups: Group[]): Session => ({ id, date, groups })
const pairs = (kind: CompareKind, ...sessions: Session[]) =>
  pairsOf(itemsOf({ format: 'shotbook', version: 11, sessions }, kind)).map((p) => [
    p.reason,
    ...p.items.map((i) => i.id),
  ])

describe('the pairs to offer', () => {
  it('are the newest for each reason, the older one as the baseline', () => {
    const old = session('old', '2026-01-01', group('a'), group('far', { distance: si(300) }))
    const mid = session('mid', '2026-02-01', group('a'))
    const fresh = session('new', '2026-03-01', group('a'), group('b'), group('c'))
    expect(pairs('groups', old, mid, fresh)).toEqual([
      ['sameSetup', 'mid/a', 'new/c'],
      ['oneSession', 'new/b', 'new/c'],
      ['otherDistance', 'old/far', 'new/c'],
    ])
  })

  it('take the later one in the file as the newer one of a day', () => {
    const [morning, evening] = ['morning', 'evening'].map((id) => session(id, '2026-01-01', group('a')))
    if (!morning || !evening) throw new Error('no sessions')
    expect(pairs('groups', session('old', '2025-01-01', group('a')), morning, evening)).toEqual([
      ['sameSetup', 'morning/a', 'evening/a'],
    ])
  })

  it('have the setup they name', () => {
    const { faceId: _, ...noFace } = group('a')
    const two = (a: Group, b: Group) => pairs('groups', session('s', '2026-01-01', a), session('t', '2026-02-01', b))
    expect(two(group('a'), group('a'))).toHaveLength(1)
    expect(two(group('a'), group('a', { faceId: 'other' }))).toEqual([])
    expect(two(noFace, noFace)).toEqual([])
    // one session, but two distances and two cartridges
    const far = group('b', { distance: si(300), cartridgeId: 'd' })
    expect(pairs('groups', session('s', '2026-01-01', group('a'), far))).toEqual([])
    // an excluded shot leaves one, which has no size
    const one = group('b', { shots: group('b').shots.map((s, i) => ({ ...s, excluded: i === 0 })) })
    expect(pairs('groups', session('s', '2026-01-01', group('a'), one))).toEqual([])
  })

  it('leave out what has no size to compare, and an unknown cartridge is none', () => {
    const none = { shots: [] }
    const { distance: _, ...nowhere } = group('n')
    expect(pairs('groups', session('s', '2026-01-01', group('a'), group('b', none), nowhere))).toEqual([])
    const { cartridgeId: _c, ...open } = group('a')
    expect(pairs('groups', session('s', '2026-01-01', open), session('t', '2026-02-01', open))).toEqual([])
  })

  it('take a session as one when all its groups have one setup', () => {
    const mixed = session('m', '2026-04-01', group('a'), group('b', { cartridgeId: 'd' }))
    const [a, b] = [session('a', '2026-01-01', group('a')), session('b', '2026-02-01', group('a'), group('b'))]
    expect(pairs('sessions', a, b, mixed)).toEqual([['sameSetup', 'a', 'b']])
  })
})

describe('the pairs of a rifle and a pistol', () => {
  it('are not offered, as far as that is known', async () => {
    const [disciplines, faces] = await Promise.all([loadDisciplines(), loadTargetFaces()])
    const reasons = (a: Partial<Group>, b: Partial<Group>) => {
      const sessions = [session('s', '2026-01-01', group('a', a)), session('t', '2026-02-01', group('a', b))]
      return pairsOf(itemsOf({ format: 'shotbook', version: 11, sessions }, 'groups'), disciplines, faces).map(
        (p) => p.reason,
      )
    }
    const pistol: Partial<Group> = {
      faceId: 'issf-25m-rapid-fire-pistol',
      distance: si(25),
      disciplineId: 'dsb-25m-pistole',
    }
    // no discipline, but at this distance the face is for rifles alone
    const rifle: Partial<Group> = { faceId: 'issf-10m-air-rifle', distance: si(10) }
    expect(reasons(pistol, rifle)).toEqual([])
    expect(reasons(pistol, { faceId: 'no such face', distance: si(50) })).toEqual(['otherDistance'])
    // here some disciplines name no kind
    expect(reasons(pistol, { faceId: 'issf-50m-rifle', distance: si(50) })).toEqual(['otherDistance'])
    // nor does one that has this distance as a later stage
    const later: Partial<Group> = { faceId: 'bdmp-pp1', distance: si(15) }
    expect(reasons({ disciplineId: 'issf-50m-rifle-prone', distance: si(50) }, later)).toEqual(['otherDistance'])
    // its weapon, on a target that does not tell, is the rifle of another group
    const ownFace = group('own', { faceId: 'no such face', distance: si(50), weaponId: 'w' })
    const known = session(
      'k',
      '2026-01-01',
      ownFace,
      group('r', { disciplineId: 'issf-50m-rifle-prone', distance: si(50), cartridgeId: 'other', weaponId: 'w' }),
    )
    const items = itemsOf(
      { format: 'shotbook', version: 11, sessions: [known, session('p', '2026-02-01', group('p', pistol))] },
      'groups',
    )
    expect(pairsOf(items, disciplines, faces).map((p) => p.reason)).toEqual(['oneSession'])
    // a known pistol stays one on the target of a rifle
    const other = { ...pistol, cartridgeId: 'other', weaponId: 'w' }
    const sessions = [
      session('k', '2026-01-01', group('o', other)),
      session('p', '2026-02-01', group('p', { ...pistol, weaponId: 'v' })),
      session('r', '2026-03-01', group('r', { ...rifle, weaponId: 'w' })),
    ]
    const onRifles = itemsOf({ format: 'shotbook', version: 11, sessions }, 'groups')
    expect(pairsOf(onRifles, disciplines, faces).map((p) => p.reason)).toEqual(['otherDistance'])
    // one weapon is of one kind, whatever the target is for
    expect(reasons({ ...pistol, weaponId: 'w' }, { ...rifle, weaponId: 'w' })).toEqual(['otherDistance'])
  })
})

const two = (a: Partial<Group>, b: Partial<Group>) =>
  pairs('groups', session('s', '2026-01-01', group('a', a)), session('t', '2026-02-01', group('b', b))).map(([r]) => r)

it('offers no pair of two weapons as one setup, and one weapon with other ammunition', () => {
  expect(two({ weaponId: 'v' }, { weaponId: 'w' })).toEqual([])
  expect(two({ weaponId: 'w' }, {})).toEqual([])
  expect(two({ weaponId: 'w' }, { weaponId: 'w', ammunitionId: 'n' })).toEqual(['sameSetup'])
  expect(two({ weaponId: 'w', ammunitionId: 'm' }, { weaponId: 'w', ammunitionId: 'n' })).toEqual(['otherAmmunition'])
  expect(two({ weaponId: 'v', ammunitionId: 'm' }, { weaponId: 'w', ammunitionId: 'n' })).toEqual([])
  // one load, with another charge
  const loaded = { weaponId: 'w', ammunitionId: 'm' }
  expect(two(loaded, { ...loaded, loadChange: { charge: si(0.0027) } })).toEqual(['otherAmmunition'])
  // one of the list, of two lots
  const listed = { weaponId: 'w', ammunitionId: 'list:m', lot: 'A' }
  expect(two(listed, { ...listed, lot: 'B' })).toEqual(['otherAmmunition'])
  expect(two(listed, { ...listed, lot: 'a ' })).toEqual(['sameSetup'])
})

it('partners of one group are the others of its session, then those elsewhere of the first reason that has any', () => {
  const old = session('old', '2026-01-01', group('a'))
  const mid = session('mid', '2026-02-01', group('a'), group('far', { distance: si(300) }), group('one', { shots: [] }))
  const items = itemsOf({ format: 'shotbook', version: 11, sessions: [old, mid] }, 'groups')
  const of = (id: string) => {
    const { inSession, elsewhere } = partnersOf(id, items)
    return [inSession.map((i) => i.id), elsewhere?.reason, elsewhere?.items.map((i) => i.id)]
  }
  expect(of('old/a')).toEqual([[], 'sameSetup', ['mid/a']])
  expect(of('mid/a')).toEqual([['mid/far', 'mid/one'], 'sameSetup', ['old/a']])
  // the one in its session at that distance too stands there alone
  expect(of('mid/far')).toEqual([['mid/a', 'mid/one'], 'otherDistance', ['old/a']])
  // without a size to compare it has at least its session
  expect(of('mid/one')).toEqual([['mid/a', 'mid/far'], undefined, undefined])
  expect(of('gone')).toEqual([[], undefined, undefined])
})
