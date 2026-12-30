import { loadCartridgeRules, loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { type Group, newGroup, newSession, type Session, type Setup } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { fitting, suggestionsIn } from '../src/suggestions.ts'

const catalog = {
  cartridges: await loadCartridges(),
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  rules: await loadCartridgeRules(),
}
const at = (m: number) => ({ distance: si<'length'>(m) })
const of = (suggested: Setup, set: Setup = {}) => fitting(suggested, set, catalog, { sessions: [] })

const [prone, rifle] = [{ disciplineId: 'issf-50m-rifle-prone' }, { faceId: 'issf-50m-rifle' }]

it('keeps suggestions that fit each other', () => {
  const all = { ...rifle, cartridgeId: '22-long-rifle', ...at(50), ...prone }
  expect(of(all)).toEqual(all)
})

it('keeps a cartridge that stands for the ball with a discipline for loose powder', () => {
  const loose = { cartridgeId: '45-colt', disciplineId: 'bds-6141' }
  expect(of(loose)).toEqual(loose)
})

it.each([
  ['cartridge', { cartridgeId: '308-win' }],
  ['face', { faceId: 'issf-300m-rifle' }],
  ['distance', at(300)],
])('offers no discipline that is not shot with the %s', (_, other) => {
  expect(of({ ...other, ...prone })).toEqual(other)
  expect(of(prone, other)).toEqual({})
  // set, it counts: then the other is not offered
  expect(of(other, prone)).toEqual({})
})

it('takes the distances of the stages, and of "50 m/yd" both', () => {
  const both = catalog.disciplines.find((d) => d.distance.unit === 'm/yd')
  if (!both) throw new Error('no discipline at m/yd')
  const metres = both.distance.value / 1000
  for (const m of [metres, metres * 0.9144])
    expect(of({ disciplineId: both.id }, at(m))).toEqual({ disciplineId: both.id })
  const staged = catalog.disciplines.flatMap((d) =>
    d.targets.flatMap(({ faceId, eventId }) => {
      const event = catalog.faces.find((f) => f.id === faceId)?.events.find((e) => e.id === eventId)
      return event && event.distance.value !== d.distance.value ? [{ id: d.id, m: event.distance.value / 1000 }] : []
    }),
  )
  expect(staged.length).toBeGreaterThan(0)
  for (const { id, m } of staged) expect(of({ disciplineId: id }, at(m))).toEqual({ disciplineId: id })
})

it('offers a distance or a cartridge the face on a photo is not shot with only where a group was shot so before', () => {
  const odd = { cartridgeId: '9-mm-luger', ...at(300) }
  const seen = (suggested: Setup, sessions: readonly Session[] = []) =>
    fitting(suggested, rifle, catalog, { ...rifle, sessions })
  expect(seen(odd)).toEqual({})
  const before = { ...newSession('s'), groups: [{ ...newGroup('g', 'G'), ...rifle, ...odd }] }
  expect(seen(odd, [before])).toEqual(odd)
  // yards beside metres are the same range
  expect(seen(at(50 * 0.9144))).toEqual(at(50 * 0.9144))
  // without a photo the user may have set them for the next target, on the face of the last one
  expect(of({ ...odd, ...rifle })).toEqual({ ...odd, ...rifle })
})

it('offers the face a photo shows whatever else is set, and no discipline before the catalogue is loaded', () => {
  expect(fitting(rifle, at(300), catalog, { ...rifle, sessions: [] })).toEqual(rifle)
  expect(fitting({ ...at(300), ...prone }, rifle, undefined, { sessions: [] })).toEqual(at(300))
})

const group = (id: string, own: Partial<Group> = {}) => ({ ...newGroup(id, id), ...own })
/** What the last group of `now` is offered. */
const suggest = (now: Session, ...older: Session[]) =>
  suggestionsIn({ format: 'shotbook', version: 11, sessions: [...older, now] }, now, now.groups.at(-1), {
    disciplines: catalog.disciplines,
    catalog,
  })

it('takes the face away with the discipline it comes from, and offers that of the group before instead', () => {
  const rifle300 = { cartridgeId: '308-win', faceId: 'issf-300m-rifle', ...at(300) }
  const { cartridgeId, distance } = rifle300
  // the user has set another cartridge and distance on the group itself
  const own = group('b', { cartridgeId, distance })
  const now = { ...newSession('s'), ...prone, groups: [group('a', rifle300), own] }
  expect(suggest(now)).toMatchObject({ suggested: { faceId: rifle300.faceId }, from: { faceId: 'before' } })
  expect(suggest(now).suggested).not.toHaveProperty('disciplineId')
  // shot in an older session
  const older = { ...newSession('o'), date: '2020-01-01', groups: [group('a', { ...rifle, ...prone })] }
  const today = { ...newSession('s'), cartridgeId, distance, groups: [group('b')] }
  expect(suggest(today, older).suggested).toEqual({ cartridgeId, distance })
  // where it fits it stays
  const fits = { ...newSession('s'), ...prone, groups: [group('b')] }
  expect(suggest(fits)).toEqual({
    suggested: { ...rifle, ...prone, ...at(50) },
    from: { faceId: 'discipline', disciplineId: 'session', distance: 'discipline' },
  })
})

it('always offers the discipline the user set for the next target: what was taken over gives way', () => {
  const taken = { cartridgeId: '22-long-rifle', ...at(300) }
  const pistol = { disciplineId: 'bdmp-dp-1' }
  const offers = (now: Partial<Session>, ...older: Session[]) =>
    suggest({ ...newSession('s'), groups: [group('b')], ...now }, ...older)
  const alone = offers(pistol)
  expect(alone).toMatchObject({ suggested: pistol, from: { disciplineId: 'session' } })
  // from an older session
  const older = { ...newSession('o'), date: '2020-01-01', groups: [group('a', taken)] }
  expect(offers(pistol, older).suggested).toEqual(alone.suggested)
  // from the target before, which leaves its values with the session
  expect(offers({ ...taken, ...pistol, groups: [group('a', taken), group('b')] }).suggested).toEqual(alone.suggested)
  // only the one that does not fit: the rules exclude no cartridge of a calibre they allow
  const cartridge = { cartridgeId: '308-win' }
  const before = [group('a', { ...cartridge, ...at(300) }), group('b')]
  expect(offers({ ...cartridge, ...at(300), ...pistol, groups: before }).suggested).toEqual({
    ...alone.suggested,
    ...cartridge,
  })
  // all of it set by the user
  expect(offers({ ...taken, ...pistol }).suggested).toMatchObject({ ...taken, ...pistol })
})

it('does not offer the face the user has cleared again', () => {
  const cleared = group('g', { suggestedFaceId: rifle.faceId, leftOpen: ['faceId'] })
  expect(suggest({ ...newSession('s'), ...at(300), groups: [cleared] }).suggested).toEqual(at(300))
})

it('offers the distance of the next stage of a discipline with several, not that of the session', () => {
  const mehrdistanz = { disciplineId: 'bds-1201' }
  const five = Array.from({ length: 5 }, () => ({ x: si<'length'>(0), y: si<'length'>(0) }))
  const first = group('a', { ...mehrdistanz, ...at(5), shots: five })
  const offered = (own: Partial<Group>) =>
    suggest({ ...newSession('s'), ...mehrdistanz, ...at(25), groups: [first, group('b', { ...mehrdistanz, ...own })] })
  expect(offered({})).toMatchObject({ suggested: at(10), from: { distance: 'discipline' } })
  // the user has said that the target has several
  expect(offered({ leftOpen: ['distance'] }).suggested).not.toHaveProperty('distance')
})

it('offers the distance of the next stage on the face it offers', () => {
  const match = { disciplineId: 'nra-pistol-900' }
  const first = group('a', { ...match, ...at(22.86), faceId: 'nra-b-8' })
  const { suggested } = suggest({ ...newSession('s'), ...match, ...at(22.86), groups: [first, group('b', match)] })
  expect(suggested).toMatchObject({ faceId: 'nra-b-8', ...at(22.86) })
})

it('offers no weapon of another kind or calibre than the discipline, or without one than the cartridge', () => {
  const weapons = [
    { id: 'pistol', name: 'Pistol', cartridgeId: '9-mm-luger' },
    { id: 'rimfire', name: 'Rifle', cartridgeId: '22-long-rifle' },
    { id: 'revolver', name: 'Revolver', cartridgeId: '357-magnum' },
    { id: 'plain', name: 'No cartridge' },
  ]
  const own = {
    id: 'own',
    name: 'Own',
    federation: 'own',
    distance: { value: 10_000, unit: 'm' as const },
    targets: [],
  }
  const disciplines = [...catalog.disciplines, own]
  const offer = (weaponId: string, set: Partial<Group>, now: Partial<Session> = {}, shot: Partial<Group> = {}) => {
    const older = { ...newSession('o'), date: '2020-01-01', groups: [group('a', { weaponId, ...shot })] }
    const session = { ...newSession('s'), ...now, groups: [group('b', set)] }
    const file = { format: 'shotbook' as const, version: 11 as const, sessions: [older, session], weapons }
    return suggestionsIn(file, session, session.groups[0], { disciplines, catalog: { ...catalog, disciplines } })
      .suggested.weaponId
  }
  const air = { disciplineId: 'issf-10m-air-rifle' }
  expect(offer('pistol', air)).toBeUndefined()
  expect(offer('pistol', prone)).toBeUndefined()
  expect(offer('rimfire', prone)).toBe('rimfire')
  // nothing says what it fires
  expect(offer('plain', air)).toBe('plain')
  expect(offer('pistol', { cartridgeId: '22-long-rifle' })).toBeUndefined()
  expect(offer('revolver', { cartridgeId: '38-special' })).toBe('revolver')
  // set by the user for the next target
  expect(offer('rimfire', air, { weaponId: 'pistol' })).toBe('pistol')
  // shot so before: a conversion kit, and a lever action for a handgun cartridge
  const [kit, lever] = [{ cartridgeId: '22-long-rifle' }, { disciplineId: 'bdmp-lar-1' }]
  expect(offer('pistol', kit, {}, kit)).toBe('pistol')
  expect(offer('revolver', lever, {}, lever)).toBe('revolver')
  expect(offer('pistol', air, {}, kit)).toBeUndefined()
  // the catalogue has no size for it
  expect(offer('revolver', { cartridgeId: '357-magnum-carb' })).toBe('revolver')
  // a discipline of the user's own says nothing of the weapon, the cartridge does
  expect(offer('pistol', { disciplineId: 'own', cartridgeId: '4-5-mm-diabolo' })).toBeUndefined()
  expect(offer('pistol', { disciplineId: 'own' })).toBe('pistol')
})
