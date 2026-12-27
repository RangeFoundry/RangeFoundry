import { describe, expect, it } from 'vitest'
import {
  bandOf,
  compareBands,
  disciplinesOn,
  distanceText,
  faceFederations,
  faceIn,
  faceWidth,
  findById,
  ignitionOf,
  loadCartridges,
  loadDisciplines,
  loadTargetFaces,
  ringShapes,
  scoringOf,
  search,
} from '../src/index.ts'

const [cartridges, faces, disciplines] = await Promise.all([loadCartridges(), loadTargetFaces(), loadDisciplines()])

function get<T extends { id: string }>(records: readonly T[], id: string): T {
  const found = findById(records, id)
  if (!found) throw new Error(`no record ${id}`)
  return found
}

it.each([
  ['22-long-rifle', 'rimfire'],
  ['308-win', 'centrefire'],
  ['12', 'shotshell'],
  ['50-gi', undefined],
  ['5-7-mm-ucc-voere', undefined],
  ['4-5-mm-diabolo', 'air'],
])('reads the ignition of %s from its table: %s', (id, ignition) => {
  expect(ignitionOf(get(cartridges, id))).toBe(ignition)
})

it('reads the shapes and the width of a face from its rings', () => {
  expect(ringShapes(get(faces, 'issf-50m-rifle'))).toEqual(['round'])
  expect(ringShapes(get(faces, 'bdmp-1500'))).toEqual(['oval'])
  expect(ringShapes(get(faces, 'dcra-tr-300-m'))).toContain('rectangular')
  expect(faceWidth(get(faces, 'issf-50m-rifle'))).toEqual({ value: 154.4 })
  // no rings: its sheet
  expect(faceWidth(get(faces, 'bds-z6-50m-symbol')).value).toBe(550)
})

describe('bandOf', () => {
  it('holds its lower edge and not its upper one, and is open at the ends', () => {
    expect([4.99, 5, 5.99, 6, 12, 15].map((v) => bandOf(v, [5, 6, 12]))).toEqual([
      '-5',
      '5-6',
      '5-6',
      '6-12',
      '12-',
      '12-',
    ])
  })

  it('sorts by the lower edge', () => {
    expect(['12-', '6-12', '-5', '5-6'].toSorted(compareBands)).toEqual(['-5', '5-6', '6-12', '12-'])
  })
})

it('writes a distance as its rule book does', () => {
  expect(distanceText({ value: 15_240, unit: 'yd' })).toBe('50 ft')
  expect(distanceText({ value: 18_288, unit: 'yd' })).toBe('20 yd')
  expect(distanceText({ value: 50_000, unit: 'm/yd' })).toBe('50 m/yd')
  // none is rounded to another distance
  const rounded = disciplines.filter(({ distance }) => {
    const units = distance.value / (distance.unit === 'yd' ? 304.8 : 1000)
    return Math.abs(units - Math.round(units)) > 1e-6
  })
  expect(rounded).toEqual([])
})

it('has the firearm that the rule book states', () => {
  // a pistol with a shoulder stock is a handgun: BDS Sporthandbuch L-66 and A-30, BKV Schießsportordnung p. 140
  const pistols = ['bds-4821', 'bds-4822', 'bkv-4821', 'bkv-4822']
  expect(pistols.map((id) => findById(disciplines, id)?.firearm)).toEqual(pistols.map(() => 'pistol'))
  expect(findById(disciplines, 'cmp-m1-carbine')?.firearm).toBe('rifle')
})

it('says how a discipline is scored, from the events of its faces', () => {
  const byId = new Map(faces.map((f) => [f.id, f]))
  const all = disciplines.map((d) => scoringOf(d, byId))
  expect(all.every((s) => s.length > 0 && new Set(s).size === s.length)).toBe(true)
  expect(new Set(all.flat())).toEqual(new Set(['touch', 'centre', 'outward']))
})

it('links faces, disciplines and federations both ways', () => {
  const on = disciplinesOn('issf-50m-rifle', disciplines)
  expect(on.map((d) => d.id)).toContain('issf-50m-rifle-prone')
  const by = faceFederations(faces, disciplines)
  // its own federation comes first, then those that shoot on it
  expect(by.get('issf-50m-rifle')?.[0]).toBe('issf')
  expect(by.get('issf-50m-rifle')).toContain('dsb')
  expect([...by.values()].some((f) => f.includes('bkv'))).toBe(true)
  // an event of the face is enough, also without a discipline
  expect(by.get('issf-25m-precision-50m-pistol')).toEqual(expect.arrayContaining(['bds', 'dsb', 'bsb']))
})

it('names a face as a federation of the language does, and finds it by its other names too', () => {
  const german = faces.map((f) => faceIn(f, 'de'))
  const id = 'issf-25m-precision-50m-pistol'
  expect(get(german, id).name).toBe('DSB Nr. 4, 25 m Präzision')
  for (const query of ['dsb 4', 'scheibe nr. 4 100 m gewehr', '25m precision', '50 m pistole'])
    expect(search(german, query)[0]?.id, query).toBe(id)
  // no book of the Italian federation names it
  expect(faceIn(get(faces, id), 'it').name).toBe('25m Precision and 50m Pistol Target')
})
