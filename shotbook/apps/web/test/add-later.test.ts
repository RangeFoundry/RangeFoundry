import { loadCartridgeRules, loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import { emptyShotbookFile, type Group, type Session, withDiscipline } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { laterEffect, laterNeeds, laterRows, showsLine, usualOf, withoutDiscipline } from '../src/add-later.ts'

const catalog = {
  cartridges: await loadCartridges(),
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  rules: await loadCartridgeRules(),
}
const [rifle, pistol, air] = ['issf-50m-rifle', 'issf-25m-precision-50m-pistol', 'issf-10m-air-rifle']
const [m, id] = [(x: number) => si<'length'>(x), 'dsb-25m-grosskaliber-38']
const at50 = { faceId: rifle, distance: m(50) }
const at25 = { faceId: pistol, distance: m(25) }
/** A session of `n` targets with 10 shots each. */
const session = (name: string, n: number, own: Partial<Group>, rest: Partial<Session> = {}): Session => ({
  id: name,
  date: '2026-12-01',
  ...rest,
  groups: Array.from({ length: n }, (_, i) => ({
    id: `${name}${i}`,
    name: `Group ${i + 1}`,
    aim: { x: m(0), y: m(0) },
    shots: Array.from({ length: 10 }, () => ({ x: m(0.026), y: m(0) })),
    ...own,
  })),
})
const known = (...sessions: Session[]) => ({ file: { ...emptyShotbookFile(), sessions }, catalog })
const ids = (sessions: readonly Session[]) => sessions.map((s) => s.id)

it('makes one row for each face and distance, the one with the most sessions first', () => {
  const [one, both] = [session('c', 1, at25, { date: '2026-12-02' }), session('d', 1, at25)]
  const { file } = known(
    session('a', 4, at50),
    session('b', 2, at50, { date: '2026-12-03' }),
    one,
    // of two faces: a programme of its own
    { ...both, groups: [...both.groups, ...session('e', 1, at50).groups] },
    // these are not asked for: they have one, are a test, or have a target without a face
    withDiscipline(session('f', 1, at50), 'dsb-kk-sportgewehr-50m-3x20'),
    session('g', 1, at50, { test: 'ladder' }),
    { ...one, id: 'h', groups: [...one.groups, ...session('i', 1, {}).groups] },
  )
  const rows = laterRows(withoutDiscipline(file, catalog))
  expect(rows.map((r) => [r.faceIds, r.distances, ids(r.sessions)])).toEqual([
    [[rifle], [50], ['b', 'a']],
    [[pistol], [25], ['c']],
    [[pistol, rifle].toSorted(), [25, 50], ['d']],
  ])
})

it('leaves out what speaks against the answer, says why, and replaces nothing', () => {
  // 25 m, 50 m and one without: nothing says which that was
  const [near, far, open] = session('several', 3, { faceId: pistol }).groups
  const several = {
    ...session('several', 0, {}),
    groups: [{ ...near, distance: m(25) }, { ...far, distance: m(50) }, open] as Group[],
  }
  const shot = [
    session('fits', 2, at25),
    session('own', 2, { ...at25, cartridgeId: '38-special' }),
    // more shots than its 20 on this face
    session('long', 3, at25),
    session('small', 2, { ...at25, holeFromPhoto: m(0.0057) }),
    session('other', 2, { ...at25, cartridgeId: '22-long-rifle' }),
    // the user has said another cartridge for the next target
    session('next', 2, at25, { cartridgeId: '9-mm-luger' }),
    session('far', 2, { ...at25, distance: m(100) }),
    several,
  ]
  const { set, out } = laterEffect(shot, id, { cartridgeId: '38-special' }, known(...shot))
  expect(ids(set)).toEqual(['fits', 'own'])
  expect(out.map(({ session: s, why }) => [s.id, why])).toEqual([
    ['long', { shots: 30, of: 20 }],
    ['small', 'holes'],
    ['other', { cartridgeId: '22-long-rifle' }],
    ['next', { cartridgeId: '9-mm-luger' }],
    ['far', { distance: 100 }],
    ['several', 'distances'],
  ])
  for (const { groups } of set)
    for (const g of groups) expect(g).toMatchObject({ disciplineId: id, cartridgeId: '38-special', distance: 25 })
  // the kept photo of a session says its holes too
  const bullets = new Map([['fits', new Map([['fits0', 0.0057]])]])
  expect(laterEffect(shot, id, { cartridgeId: '38-special' }, { ...known(...shot), bullets }).set).toHaveLength(1)
  // photos that are not read may say other holes, but not where the cartridge is known
  const effect = laterEffect(
    shot.slice(0, 2),
    id,
    { cartridgeId: '38-special' },
    { ...known(...shot), bullets: new Map() },
  )
  expect([ids(effect.set), effect.out.map(({ why }) => why)]).toEqual([['own'], ['photo']])
})

const near = (x: number) => ({ ...at25, shots: [{ x: m(x), y: m(0) }] })

it('counts the sessions whose rings change', () => {
  // 0.1 mm outside the 9 with the smallest usual hole, and in it with that of the cartridge
  const shot = [session('edge', 1, near(0.0545)), session('middle', 1, near(0))]
  expect(laterEffect(shot, id, { cartridgeId: '38-special' }, known(...shot)).changed).toBe(1)
  // whole rings before, tenths then
  const tenths = [session('tenths', 1, { faceId: air, distance: m(10), shots: [{ x: m(0.004), y: m(0) }] })]
  const isTenths = catalog.disciplines.find((d) => d.tenths && d.targets.some((t) => t.faceId === air && !t.choice))
  expect(laterEffect(tenths, isTenths?.id ?? '', {}, known(...tenths)).changed).toBe(1)
})

const needs = (own: Partial<Group>, values = {}) => {
  const sessions = [session('a', 2, own)]
  const usual = usualOf(sessions, known(...sessions))
  return usual && laterNeeds({ sessions, usual }, values, known(...sessions))
}

it('asks for the distance and the cartridge only where a discipline needs them', () => {
  expect(needs({ faceId: air })).toEqual([])
  expect(needs(at50)).toEqual([])
  expect(needs({ faceId: pistol })).toEqual(['distance'])
  expect(needs({ faceId: pistol }, { distance: m(25) })).toEqual(['distance', 'cartridgeId'])
  // as a photo saved without them leaves it
  expect(needs({ faceId: pistol, leftOpen: ['cartridgeId', 'distance', 'disciplineId'] })).toEqual(['distance'])
  expect(needs(at25)).toEqual(['cartridgeId'])
})

it('brings the line back with the fifth session after it was closed', () => {
  expect([1, 2].map((n) => showsLine(n, undefined))).toEqual([false, true])
  expect([12, 16, 17].map((n) => showsLine(n, 12))).toEqual([false, false, true])
  expect(showsLine(1, 0)).toBe(false)
})
