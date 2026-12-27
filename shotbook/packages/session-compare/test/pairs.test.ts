import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { type CompareKind, itemsOf, pairsOf } from '../src/index.ts'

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
  pairsOf(itemsOf({ format: 'shotbook', version: 7, sessions }, kind)).map((p) => [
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
