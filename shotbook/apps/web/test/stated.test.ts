import {
  compareDisciplines,
  type Discipline,
  disciplineChoice,
  findById,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  search,
} from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { offeredFaces, statedFaces } from '../src/alike-faces.ts'
import { loadSaid, statedShots } from '../src/photo/stated.ts'
import { federationsFirst, usedFederations } from '../src/photo/used-federations.ts'

const catalog = {
  faces: await loadTargetFaces(),
  disciplines: await loadDisciplines(),
  federations: await loadFederations(),
  region: undefined,
}
const group = (faceId?: string): Group => ({
  id: 'g',
  name: 'Group',
  aim: { x: si(0), y: si(0) },
  shots: [],
  ...(faceId !== undefined && { faceId }),
})
const session = (date: string, more: Partial<Session> = {}): Session => ({
  id: date,
  date,
  groups: [],
  ...more,
})
const ofTwoFaces = (d: Discipline) => new Set(d.targets.map((t) => t.faceId)).size === 2

it("states the group's face, else those of its discipline, else none", () => {
  const discipline = catalog.disciplines.find(ofTwoFaces)
  if (!discipline) throw new Error('no discipline with two faces')
  const of = { disciplineId: discipline.id }
  const ids = (g: Group) => statedFaces(g, catalog).map((f) => f.id)
  expect(ids({ ...group('issf-50m-rifle'), ...of })).toEqual(['issf-50m-rifle'])
  expect(ids({ ...group(), ...of }).toSorted()).toEqual(
    [...new Set(discipline.targets.map((t) => t.faceId))].toSorted(),
  )
  expect(ids({ ...group('a-face-of-a-later-version'), ...of })).toHaveLength(2)
  expect(ids(group())).toEqual([])
})

const used = (sessions: Session[]) => usedFederations({ format: 'shotbook', version: 11, sessions }, catalog)

it('names the federations the user shot with, the last one first', () => {
  const nra = session('2026-01-01', { groups: [group('nra-a-51')] })
  const issf = session('2026-02-01', { groups: [group('issf-50m-rifle')] })
  expect(used([nra, issf])).toEqual(['issf', 'nra'])
  expect(used([issf, { ...nra, date: '2026-03-01' }])).toEqual(['nra', 'issf'])
})

it('leads a search to the federations shot by, then to those of the country, its member of the ISSF before the larger ones', () => {
  const found = (query: string, ...sessions: Session[]) => {
    const places = federationsFirst({ format: 'shotbook', version: 11, sessions }, catalog, 'DE')
    const order = places.map((f) => f.id)
    const choices = catalog.disciplines
      .toSorted((a, b) => order.indexOf(a.federation) - order.indexOf(b.federation) || compareDisciplines(a, b))
      .map((d) => ({ ...disciplineChoice(d, d.federation), near: places[order.indexOf(d.federation)]?.near ?? 0 }))
    return search(choices, query, (d) => d.near).map((d) => d.id)
  }
  expect(found('1101').slice(0, 2)).toEqual(['bds-1101', 'bkv-1101'])
  expect(found('1101', session('2026-01-01', { disciplineId: 'bkv-5101' }))[0]).toBe('bkv-1101')
  const kombi = found('bds kombi')
  expect([kombi[0], kombi.at(-1)]).toEqual(['bds-1101', 'bds-2814'])
  // not to the "Kombinationswettbewerb" of the DSB
  expect(found('kombi')[0]).toBe('bds-1101')
  for (const query of ['gewehr', 'luftgewehr']) expect(found(query)[0]).toMatch(/^dsb-/)
  // the start of a German word, which stands alone only in names of the NRA and of Norway
  const german = new Set(catalog.federations.filter((f) => f.country === 'DE').map((f) => f.id))
  const federationOf = (id: string | undefined) => findById(catalog.disciplines, id ?? '')?.federation ?? ''
  const dsb = session('2026-01-01', { groups: [group('dsb-nr2-15m-rifle')] })
  for (const query of ['sport', 'luftpistol']) {
    expect(german).toContain(federationOf(found(query)[0]))
    expect(german).toContain(federationOf(found(query, dsb)[0]))
  }
  // "Steinschloss-Dienstgewehr" of the BDMP holds the word whole, "Steinschlossgewehr" of the DSB does not
  expect(federationOf(found('steinschloss')[0])).toBe('bdmp')
  expect(federationOf(found('steinschloss', dsb)[0])).toBe('dsb')
  const nra = session('2026-01-01', { groups: [group('nra-a-51')] })
  const places = federationsFirst({ format: 'shotbook', version: 11, sessions: [nra] }, catalog, 'DE')
  expect(places.slice(0, 3).map((f) => f.id)).toEqual(['nra', 'dsb', 'bds'])
  const nearOf = new Map(places.map((f) => [f.id, f.near]))
  expect(['nra', 'dsb', 'issf', 'oesb'].map((id) => nearOf.get(id))).toEqual([0, 1, 2, 3])
})

it('tells the search the favourites and the common faces, of two as common the one with more rings first', async () => {
  for (const region of ['DE', undefined]) {
    const said = await loadSaid({ group: group(), favourites: ['nra-a-51'], chosen: false, region, language: 'de' })
    expect(said.prefer).toEqual(['nra-a-51'])
    const next = await loadSaid({
      group: group(),
      before: 'dsb',
      favourites: ['nra-a-51'],
      chosen: false,
      region,
      language: 'de',
    })
    expect(next.prefer).toEqual(['dsb', 'nra-a-51'])
    const alike = ['issf-25m-precision-50m-pistol', 'bds-z9-25m-kurzwaffe', 'bds-z21-25m-buechse']
    expect(said.common.filter((id) => alike.includes(id))).toEqual(alike)
  }
})

it('lets the search know the targets the user entered, a replaced one only for a group that has it', async () => {
  const face = {
    name: 'Club',
    rings: [{ value: 10, diameter: si<'length'>(0.036) }],
    blackDiameter: si<'length'>(0.12),
  }
  const own = [
    { ...face, id: 'old', retired: { next: 'new' } },
    { ...face, id: 'new' },
  ]
  const known = async (g: Group) => {
    const { faces } = await loadSaid({
      group: g,
      own,
      favourites: [],
      chosen: false,
      region: undefined,
      language: 'de',
    })
    return faces.map((f) => f.id).filter((id) => id === 'old' || id === 'new')
  }
  expect(await known(group())).toEqual(['new'])
  expect(await known(group('old'))).toEqual(['old', 'new'])
})

const wideFor = async (disciplineId?: string) => {
  const from = { favourites: [], chosen: false, region: undefined, language: 'de' } as const
  return (await loadSaid({ ...from, group: { ...group(), ...(disciplineId && { disciplineId }) } })).wide
}

it('expects holes wider than those of a bullet on the faces of a discipline for muskets, else only on faces shot by no other', async () => {
  const musket = catalog.disciplines.find((d) => /musk/i.test(d.name))
  expect((await wideFor(musket?.id)).length).toBe(catalog.faces.length)
  expect(await wideFor('issf-25m-pistol')).toEqual([])
  const always = await wideFor()
  expect(always).toContain('dsb-nr6-musket-50m')
  expect(always).not.toContain('issf-25m-precision-50m-pistol')
})

const shotsFor = (g: Group, disciplineId: string) => statedShots({ ...g, disciplineId }, catalog.disciplines)

it('expects as many shots as velocities, else the series stated for its face, else no count', () => {
  const velocities = [{ velocity: si<'velocity'>(800) }, { velocity: si<'velocity'>(810) }]
  const measured = { ...group('nra-b-6'), velocities }
  expect(shotsFor(measured, 'cmp-pistol-900')).toBe(2)
  // a new photo replaces the shots, and the velocities stay
  expect(shotsFor({ ...measured, shots: [{ x: si<'length'>(0), y: si<'length'>(0) }] }, 'cmp-pistol-900')).toBe(2)
  expect(shotsFor(group('nra-b-6'), 'cmp-pistol-900')).toBe(10)
  // stages of 3 and of 5 shots on one face
  expect(shotsFor(group('ssaa-rimfire'), 'ssaa-field-rifle-rimfire')).toBeUndefined()
  // a series of 30 for the whole discipline
  expect(shotsFor(group('issf-10m-moving-target'), 'issf-10m-moving-target')).toBeUndefined()
  expect(shotsFor(group('nra-b-6'), 'unknown')).toBeUndefined()
})

it('offers the faces the user is likely to shoot first, then the common ones, those kept out of the search last', () => {
  const ids = ['nsra-pistol-pl12', 'bds-z21-25m-buechse', 'issf-25m-precision-50m-pistol', 'nra-a-51']
  const faces = ids.flatMap((id) => catalog.faces.filter((f) => f.id === id))
  const order = (likely: string[]) => offeredFaces(faces, likely, catalog).map((f) => f.id)
  expect(order([]).slice(0, 2)).toEqual(['issf-25m-precision-50m-pistol', 'bds-z21-25m-buechse'])
  expect(order(['nra-a-51', 'bds-z21-25m-buechse']).slice(0, 3)).toEqual([
    'nra-a-51',
    'bds-z21-25m-buechse',
    'issf-25m-precision-50m-pistol',
  ])
})

it('offers a face as large as the suggested one before the others', () => {
  const [issf, z21, nr5] = ['issf-25m-precision-50m-pistol', 'bds-z21-25m-buechse', 'bdmp-nr5'].map((id) =>
    catalog.faces.find((f) => f.id === id),
  )
  if (!issf || !z21 || !nr5) throw new Error('a face is missing')
  expect(offeredFaces([nr5, z21], [], catalog, issf)).toEqual([z21, nr5])
})

it('offers the face with the same rings as the suggested one next, also to a BDS shooter', () => {
  const seen = catalog.faces.find((f) => f.id === 'bds-z9-25m-kurzwaffe')
  const others = catalog.faces.filter((f) => f !== seen)
  const bds = catalog.faces.filter((f) => f.federation === 'bds').map((f) => f.id)
  expect(offeredFaces(others, bds, catalog, seen)[0]?.id).toBe('issf-25m-precision-50m-pistol')
})

it("counts the federations of the user's country first, then all", () => {
  const ids = [
    'dsb-nr6-musket-50m',
    'dsu-french-military-200m',
    'issf-25m-precision-50m-pistol',
    'bds-z20-25m-intervall',
  ]
  const faces = catalog.faces.filter((f) => ids.includes(f.id))
  const order = (region?: string) => offeredFaces(faces, [], { ...catalog, region }).map((f) => f.id)
  const [nr6, french, issf, z20] = ids
  expect(order('DE')).toEqual([issf, nr6, french, z20])
  for (const region of ['FR', 'JP', undefined]) expect(order(region)).toEqual([issf, french, nr6, z20])
})
