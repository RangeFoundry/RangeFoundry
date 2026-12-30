import { toSi } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import type { Group } from '../src/index.ts'
import {
  disciplineOf,
  measuredFaceId,
  nextDiscipline,
  offered,
  recent,
  type Session,
  shotFaceId,
  suggestionsFor,
  testOf,
  withDiscipline,
  withGroupSetup,
  withNextSetup,
  withPhotoFace,
  withSetupAt,
  withSetupOf,
  withTest,
} from '../src/index.ts'

const m = (metres: number) => toSi('length', metres * 1000)
const session = (id: string, date: string, over: Partial<Session>): Session => ({ id, date, groups: [], ...over })

it('offers what was used lately, newest session first, each once', () => {
  const file = {
    format: 'shotbook' as const,
    version: 10 as const,
    sessions: [
      session('a', '2026-05-01', { cartridgeId: 'old' }),
      session('b', '2026-06-01', { cartridgeId: 'x' }),
      session('c', '2026-06-01', { cartridgeId: 'y' }),
      session('d', '2026-04-01', { cartridgeId: 'x' }),
      session('e', '2026-07-01', {}),
    ],
  }
  expect(recent(file, (s) => [s.cartridgeId])).toEqual(['y', 'x', 'old'])
})

const group = (id: string, setup: Partial<Group> = {}): Group => ({
  id,
  name: id,
  aim: { x: m(0), y: m(0) },
  shots: [],
  ...setup,
})

describe('suggestions', () => {
  const last = session('last', '2026-06-01', {
    cartridgeId: 'said',
    distance: m(300),
    groups: [group('a', { cartridgeId: 'older', faceId: 'f-last' }), group('b', { cartridgeId: 'last' })],
  })
  const older = session('older', '2026-05-01', { disciplineId: 'd-older' })
  const suggest = (now: Session, id?: string) => {
    const file = { format: 'shotbook' as const, version: 10 as const, sessions: [now, older, last] }
    return suggestionsFor(
      file,
      now,
      now.groups.find((g) => g.id === id),
    )
  }

  it('take the photo, then the group before, the session and the last session, value by value', () => {
    const now = session('now', '2026-07-01', {
      distance: m(50),
      disciplineId: 'd-session',
      groups: [group('g1', { distance: m(25) }), group('g2'), group('g3', { distance: m(10) })],
    })
    const expected = { cartridgeId: 'last', faceId: 'f-last', distance: 25, disciplineId: 'd-session' }
    expect(suggest(now, 'g2')).toEqual(expected)
    const photo = { ...now, groups: now.groups.map((g) => withPhotoFace(g, 'f-photo')) }
    expect(suggest(photo, 'g2')).toEqual({ ...expected, faceId: 'f-photo' })
    // nothing from the groups after it
    expect(suggest(now, 'g1')).toEqual({ cartridgeId: 'last', faceId: 'f-last', disciplineId: 'd-session' })
  })

  it('leave out what is set, and the face of a session', () => {
    const now = session('now', '2026-07-01', { distance: m(50) })
    // the last session has no discipline: the one before it says one
    expect(suggest(now)).toEqual({ cartridgeId: 'last', disciplineId: 'd-older' })
    const full = { cartridgeId: 'c', faceId: 'f', distance: m(1), disciplineId: 'd' }
    expect(suggest({ ...now, groups: [group('g', full)] }, 'g')).toEqual({})
  })

  it('skip an empty session', () => {
    const file = { format: 'shotbook' as const, version: 10 as const }
    const [empty, now] = [session('empty', '2026-07-01', {}), session('now', '2026-07-01', {})]
    expect(suggestionsFor({ ...file, sessions: [older, last, empty, now] }, now)).toEqual({
      cartridgeId: 'last',
      distance: 300,
      disciplineId: 'd-older',
    })
  })

  it('come from the session before in time, not from a later one', () => {
    expect(suggest(session('now', '2026-05-15', {}))).toEqual({ disciplineId: 'd-older' })
    expect(suggest(session('now', '2026-04-15', {}))).toEqual({})
  })
})

it('suggests the present face of a discipline, not the one it had before', () => {
  const disciplines = [{ id: 'd', targets: [{ faceId: 'new' }], earlier: [{ faceId: 'old' }] }]
  const before = group('g1', { disciplineId: 'd', faceId: 'old' })
  const faceFor = (next: Group) => {
    const now = session('now', '2026-07-01', { groups: [before, next] })
    return suggestionsFor({ format: 'shotbook', version: 10, sessions: [now] }, now, next, disciplines).faceId
  }
  expect(faceFor(group('g2'))).toBe('new')
  expect(faceFor(group('g2', { disciplineId: 'd' }))).toBe('new')
  // another discipline may use the old face still
  expect(faceFor(group('g2', { disciplineId: 'other' }))).toBe('old')
  // what a photo shows is what was shot
  expect(faceFor(withPhotoFace(group('g2'), 'old'))).toBe('old')
})

it('suggests no discipline that is hidden, but what else was used with it', () => {
  const before = group('g1', { disciplineId: 'd', cartridgeId: 'c', faceId: 'f' })
  const now = session('now', '2026-07-01', { disciplineId: 'd', groups: [before, group('g2')] })
  const file = { format: 'shotbook' as const, version: 10 as const, sessions: [now] }
  const hidden = [{ id: 'd', targets: [{ faceId: 'f' }], hidden: true }]
  expect(suggestionsFor(file, now, now.groups[1], hidden)).toEqual({ cartridgeId: 'c', faceId: 'f' })
  const next = session('next', '2026-07-02', {})
  expect(suggestionsFor({ ...file, sessions: [now, next] }, next, undefined, hidden)).toEqual({ cartridgeId: 'c' })
})

describe('what a group says about its values', () => {
  it('stay in the picker for a value that was cleared, until one is set', () => {
    const cleared = withGroupSetup(group('g', { cartridgeId: 'c', distance: m(1) }), { cartridgeId: undefined })
    expect(cleared).toEqual(group('g', { distance: m(1), leftOpen: ['cartridgeId'] }))
    const suggested = { cartridgeId: 'c', faceId: 'f' }
    expect(offered(suggested, cleared)).toEqual({ faceId: 'f' })
    expect(offered(suggested)).toEqual(suggested)
    expect(withGroupSetup(cleared, { cartridgeId: 'd' })).toEqual(group('g', { cartridgeId: 'd', distance: m(1) }))
  })

  it('keep a cleared face for the places of the shots, but neither shown nor offered', () => {
    const shots = [{ x: m(0), y: m(0) }]
    const cleared = withGroupSetup(group('g', { shots, faceId: 'f' }), { faceId: undefined })
    expect(cleared).toEqual(group('g', { shots, suggestedFaceId: 'f', leftOpen: ['faceId'] }))
    expect([shotFaceId(cleared), measuredFaceId(cleared)]).toEqual([undefined, 'f'])
    expect(offered({ faceId: 'f' }, cleared)).toEqual({})
    expect(withGroupSetup(cleared, { distance: m(1), faceId: undefined })).toEqual({ ...cleared, distance: m(1) })
    expect(withGroupSetup(cleared, { faceId: 'x' })).toEqual(group('g', { shots, faceId: 'x' }))
    expect(withGroupSetup(group('g', { faceId: 'f' }), { faceId: undefined })).toEqual(
      group('g', { leftOpen: ['faceId'] }),
    )
  })

  it('keep the face of a photo until the user says one, and never over a face that is set', () => {
    const photo = withPhotoFace(group('g', { leftOpen: ['faceId', 'distance'] }), 'f')
    expect(photo).toEqual(group('g', { suggestedFaceId: 'f', leftOpen: ['distance'] }))
    expect(withGroupSetup(photo, { distance: m(1) })).toEqual(group('g', { suggestedFaceId: 'f', distance: m(1) }))
    expect(withGroupSetup(photo, { faceId: 'x' })).toEqual(group('g', { faceId: 'x', leftOpen: ['distance'] }))
    expect(withPhotoFace(group('g', { faceId: 'x' }), 'f')).toEqual(group('g', { faceId: 'x' }))
    expect(withPhotoFace(photo, undefined)).toBe(photo)
  })

  it('keep the face of the first photo once shots count from it, and take the next while there are none', () => {
    const photo = withPhotoFace(group('g'), 'f')
    expect(withPhotoFace(photo, 'other')).toEqual(group('g', { suggestedFaceId: 'other' }))
    const shots = [{ x: m(0), y: m(0) }]
    expect(withPhotoFace({ ...photo, shots }, 'other')).toEqual({ ...photo, shots })
    expect(withPhotoFace(group('g', { shots }), 'f')).toEqual(group('g', { shots, suggestedFaceId: 'f' }))
  })
})

describe('the face of a chosen discipline', () => {
  const older = session('older', '2026-05-01', { groups: [group('o', { faceId: 'f-older' })] })
  const faceOf = (faces: string[], over: Partial<Session> = {}) => {
    const now = session('now', '2026-07-01', { disciplineId: 'd', groups: [group('g')], ...over })
    const file = { format: 'shotbook' as const, version: 10 as const, sessions: [now, older] }
    const disciplines = [{ id: 'd', targets: faces.map((faceId) => ({ faceId })) }]
    return suggestionsFor(file, now, now.groups.at(-1), disciplines).faceId
  }

  it('is suggested to a group of its session where there is only one, before that of an earlier group or an older session', () => {
    expect(faceOf(['f-d'])).toBe('f-d')
    expect(faceOf(['f-d'], { groups: [group('g', { suggestedFaceId: 'f-photo' })] })).toBe('f-photo')
    expect(faceOf(['f-d'], { groups: [group('a', { faceId: 'f-said' }), group('g')] })).toBe('f-d')
  })

  it('is left open where there are several, also when an older session was shot on one of them', () => {
    expect(faceOf(['f-1', 'f-older'])).toBeUndefined()
  })

  it('of several is not taken from an earlier group once there are shots: they are asked for', () => {
    const before = group('a', { faceId: 'f-1' })
    const shots = [{ x: m(0), y: m(0) }]
    expect(faceOf(['f-1', 'f-2'], { groups: [before, group('g')] })).toBe('f-1')
    expect(faceOf(['f-1', 'f-2'], { groups: [before, group('g', { shots })] })).toBeUndefined()
    // without a discipline it still is
    expect(faceOf([], { groups: [before, group('g', { shots })] })).toBe('f-1')
  })

  it('comes from the discipline of the group or its session, not from that of an earlier group or an older session', () => {
    const before = group('a', { disciplineId: 'd' })
    expect(faceOf(['f-d'], { disciplineId: 'other', groups: [group('g', { disciplineId: 'd' })] })).toBe('f-d')
    expect(faceOf(['f-d'], { disciplineId: 'other', groups: [before, group('g')] })).toBe('f-older')
    expect(faceOf(['f-d'], { groups: [group('g', { leftOpen: ['disciplineId'] })] })).toBe('f-older')
  })
})

it('the last group takes the values of a group before it out of what is next, but for the distance of the session, and not what was only said for the next', () => {
  const pistol = group('a', { cartridgeId: '9', distance: m(25), disciplineId: 'd' })
  const [empty, rifle] = [group('b'), group('b', { cartridgeId: '308' })]
  const after = (over: Partial<Session>) => {
    const before = session('s', '2026-07-01', { ...over, groups: [pistol, empty] })
    const { id: _, date: __, groups, ...next } = withNextSetup(before, { ...before, groups: [pistol, rifle] })
    return next
  }
  expect(after({ cartridgeId: '9', distance: m(25), disciplineId: 'd' })).toEqual({ cartridgeId: '308', distance: 25 })
  expect(after({ cartridgeId: '9', distance: m(300) })).toEqual({ cartridgeId: '308', distance: 300 })
})

it('what the session says goes to the next group and the last one, and what the groups before say to one in between', () => {
  const groups = [group('g1', { distance: m(25) }), group('g2'), group('g3')]
  const now = session('now', '2026-07-01', { distance: m(50), groups })
  const file = { format: 'shotbook' as const, version: 10 as const, sessions: [now] }
  expect(suggestionsFor(file, now, groups[2]).distance).toBe(50)
  expect(suggestionsFor(file, now, groups[1]).distance).toBe(25)
  expect(suggestionsFor(file, session('now', now.date, { groups })).distance).toBe(25)
})

it('a change of the last group is what the next one is offered; one of another group, a new or a removed group is not', () => {
  const [a, b] = [group('a'), group('b', { cartridgeId: 'c' })]
  const before = session('s', '2026-07-01', { groups: [a, b] })
  const next = (...groups: Group[]) => withNextSetup(before, { ...before, groups })
  expect(next(a, { ...b, distance: m(100) })).toMatchObject({ distance: 100, cartridgeId: 'c' })
  for (const groups of [
    [{ ...a, distance: m(100) }, b],
    [a, b, group('n', { distance: m(100) })],
    [{ ...a, distance: m(100) }],
    [a, { ...b, faceId: 'f' }],
    [a, group('b')],
  ])
    expect(next(...groups)).toEqual({ ...before, groups })
})

const disciplinesOf = (s: Session) => [s.disciplineId, ...s.groups.map((g) => g.disciplineId)]
/** A session of `disciplineId` with a group of each of `groups`. */
const now = (disciplineId: string | undefined, ...groups: (string | undefined)[]) =>
  session('s', '2026-07-01', {
    ...(disciplineId !== undefined && { disciplineId }),
    groups: groups.map((d, i) => group(`g${i}`, d === undefined ? {} : { disciplineId: d })),
  })

describe('the discipline of a session', () => {
  it('is that of all its groups', () => {
    expect(disciplineOf(now('a'))).toBe('a')
    expect(disciplineOf(now('b', 'a', 'a'))).toBe('a')
    expect(disciplineOf(now('a', 'a', 'b'))).toBeUndefined()
    expect(disciplineOf(now('a', 'a', undefined))).toBeUndefined()
  })

  it('is set and cleared on all groups, from the session or from one of them', () => {
    expect(disciplinesOf(withDiscipline(now('a', 'a', undefined), 'b'))).toEqual(['b', 'b', 'b'])
    expect(disciplinesOf(withSetupAt(now(undefined, 'a', undefined), 'g1', { disciplineId: 'b' }))).toEqual([
      'b',
      'b',
      'b',
    ])
    expect(disciplinesOf(withSetupAt(now('a', 'a', 'a'), 'g0', { disciplineId: undefined }))).toEqual([
      undefined,
      undefined,
      undefined,
    ])
  })

  it('stays apart in a session of several, until it is set for the whole of it', () => {
    const several = now('b', 'a', 'b', undefined)
    expect(disciplinesOf(withSetupAt(several, 'g0', { disciplineId: 'c' }))).toEqual(['c', 'c', 'b', undefined])
    expect(disciplinesOf(withDiscipline(several, 'c'))).toEqual(['c', 'c', 'c', 'c'])
  })

  it('ends what the session tested, which has no rings, and leaves that where none is set', () => {
    const ladder: Session = { ...now(undefined, undefined), test: 'ladder' }
    expect(withDiscipline(ladder, 'a')).not.toHaveProperty('test')
    expect(withDiscipline(ladder, undefined).test).toBe('ladder')
    const tested = withTest(now('b', 'a', 'b'), 'ladder')
    expect([testOf(tested), ...disciplinesOf(tested)]).toEqual(['ladder', undefined, undefined, undefined])
    expect(testOf({ ...now(undefined, 'a'), test: 'ladder' })).toBeUndefined()
    // Undo of a change goes back whichever way it was
    const all = [now('b', 'b', 'b'), tested, withTest(tested, 'ammunition')]
    for (const was of all) for (const is of all) expect(withSetupOf(is, was)).toEqual(was)
  })

  it('goes to a new group, also where only the groups have one', () => {
    expect(nextDiscipline(now('b', 'a'))).toBe('a')
    expect(nextDiscipline(now('b', 'a', 'c'), [])).toBe('b')
    // while the catalogue loads, not one that no target may have
    expect(nextDiscipline(now('b', 'a', 'c'))).toBeUndefined()
    expect(nextDiscipline(now(undefined, 'a'))).toBe('a')
    expect(nextDiscipline(now(undefined))).toBeUndefined()
    expect(nextDiscipline(now('a', 'a'), [{ id: 'a', targets: [], hidden: true }])).toBeUndefined()
  })
})
