import {
  disciplinesFor,
  type FacetSelection,
  facetOptions,
  facetRows,
  loadCartridgeRules,
  loadCartridges,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
  search,
} from '@rangefoundry/range-catalog'
import { english } from '@rangefoundry/shotbook-texts'
import { describe, expect, it } from 'vitest'
import { cartridgeList, disciplineList, faceList, federationList, type Listed, type ListKind } from '../src/index.ts'
import { metric, us } from './render.tsx'

const [rules, cartridges, faces, disciplines, federations] = await Promise.all([
  loadCartridgeRules(),
  loadCartridges(),
  loadTargetFaces(),
  loadDisciplines(),
  loadFederations(),
])
const catalogue = { faces, disciplines, federations }

const rowsOf = <T extends Listed>(list: ListKind<T>, chosen: FacetSelection) =>
  facetRows(list.records, list.facets, chosen)
const optionsOf = <T extends Listed>(list: ListKind<T>, key: string) =>
  facetOptions(list.records, list.records, list.facets, {}).get(key) ?? []
const textsOf = <T extends Listed>(list: ListKind<T>, key: string) => optionsOf(list, key).map((o) => o.text)
const sorted = <T extends Listed>(list: ListKind<T>, by: string) => {
  const sort = list.sorts.find((s) => s.value === by)
  return sort ? list.records.toSorted(sort.compare) : []
}

describe('the cartridges', () => {
  const list = cartridgeList(cartridges, metric, english)

  it('are filtered by the bullet diameter, with those that state none last', () => {
    const six = rowsOf(list, { bullet: ['6-7'] })
    expect(six.map((c) => c.id)).toContain('6-5-creedmoor')
    expect(six.every((c) => c.bulletDiameter && c.bulletDiameter.value >= 6 && c.bulletDiameter.value < 7)).toBe(true)
    expect(textsOf(list, 'bullet').slice(0, 2)).toEqual(['< 5 mm', '5 mm – 6 mm'])
    const rows = rowsOf(list, { bullet: ['none'] })
    expect(rows).toHaveLength(cartridges.filter((c) => !c.bulletDiameter).length)
    expect(textsOf(list, 'bullet').at(-1)).toBe('Not stated')
  })

  it('have the bands in the units of the settings', () => {
    expect(textsOf(cartridgeList(cartridges, us, english), 'bullet')[0]).toBe('< 0.20 in')
  })

  it('are filtered by the ignition', () => {
    const rimfire = rowsOf(list, { ignition: ['rimfire'] }).map((c) => c.id)
    expect(rimfire).toContain('22-long-rifle')
    expect(rimfire).not.toContain('308-win')
    expect(textsOf(list, 'ignition')).toEqual(['Air gun', 'Centrefire', 'Rimfire', 'Shotshell', 'Not stated'])
    expect(rowsOf(list, { ignition: ['air'] }).map((c) => c.id)).toEqual(['4-5-mm-diabolo', '5-5-mm-diabolo'])
  })

  it('are sorted by a length, those without it last', () => {
    const rows = sorted(list, 'bullet')
    expect(rows.at(0)?.bulletDiameter?.value).toBe(
      Math.min(...cartridges.flatMap((c) => (c.bulletDiameter ? [c.bulletDiameter.value] : []))),
    )
    expect(rows.at(-1)?.bulletDiameter).toBeUndefined()
  })
})

describe('the target faces', () => {
  const list = faceList(catalogue, metric, english)

  it('are filtered by the federation, its own faces and those its disciplines use', () => {
    const dsb = rowsOf(list, { federation: ['dsb'] })
    expect(dsb.some((f) => f.federation === 'dsb')).toBe(true)
    expect(dsb.some((f) => f.federation === 'issf')).toBe(true)
  })

  it('are filtered by the shape of the rings and by the width', () => {
    expect(rowsOf(list, { shape: ['oval'] }).every((f) => f.rings.some((r) => r.height))).toBe(true)
    expect(rowsOf(list, { width: ['-50'] }).map((f) => f.id)).toContain('issf-10m-air-rifle')
    expect(textsOf(list, 'shape')).toEqual(['Oval', 'Rectangular', 'Round'])
  })

  it('are found by their federation, as in the pickers', () => {
    expect(search(list.records, 'issf 10m').map((f) => f.id)).toContain('issf-10m-air-rifle')
  })
})

describe('the disciplines', () => {
  const list = disciplineList(catalogue, english)

  it('are filtered by the distance, those stated in both units under each', () => {
    const at50 = rowsOf(list, { distance: ['50 m'] }).map((d) => d.distance.unit)
    expect(new Set(at50)).toEqual(new Set(['m', 'm/yd']))
    const yards = rowsOf(list, { distance: ['50 yd'] }).map((d) => d.distance.unit)
    expect(new Set(yards)).toEqual(new Set(['yd', 'm/yd']))
    expect(textsOf(list, 'distance').slice(0, 3)).toEqual(['5 m', '10 m', '12 m'])
    expect(textsOf(list, 'distance').some((d) => d.includes('/'))).toBe(false)
    // 50 ft is 15.24 m
    expect(textsOf(list, 'distance').slice(3, 6)).toEqual(['15 m', '50 ft', '20 yd'])
    expect(rowsOf(list, { distance: ['50 ft'] })).toHaveLength(7)
  })

  it('are filtered by federation, country, firearm, scoring and face', () => {
    expect(rowsOf(list, { federation: ['bds'] }).every((d) => d.federation === 'bds')).toBe(true)
    expect(new Set(rowsOf(list, { country: ['DE'] }).map((d) => d.federation)).has('dsb')).toBe(true)
    expect(rowsOf(list, { country: ['DE'] }).some((d) => d.federation === 'issf')).toBe(false)
    expect(rowsOf(list, { firearm: ['pistol'] }).every((d) => d.firearm === 'pistol')).toBe(true)
    expect(rowsOf(list, { firearm: ['none'] }).every((d) => d.firearm === undefined)).toBe(true)
    const face = 'issf-10m-air-rifle'
    expect(rowsOf(list, { face: [face] }).every((d) => d.targets.some((t) => t.faceId === face))).toBe(true)
  })

  it('lose no row to a filter: every value is an option', () => {
    for (const f of list.facets) {
      const every = optionsOf(list, f.key).map((o) => o.value)
      expect(rowsOf(list, { [f.key]: every })).toHaveLength(disciplines.length)
    }
  })

  it('are found by federation and distance, as in the pickers', () => {
    expect(search(list.records, 'dsb 1.10').length).toBeGreaterThan(0)
    expect(search(list.records, 'issf 10m').length).toBeGreaterThan(0)
  })
})

describe('the disciplines of a cartridge', () => {
  const cartridge = cartridges.find((c) => c.id === '9-mm-luger')
  if (!cartridge) throw new Error('no 9 mm Luger')
  const list = disciplineList(catalogue, english, {
    cartridge,
    fits: disciplinesFor(cartridge, { ...catalogue, cartridges, rules }),
  })
  const of = { cartridge: ['9-mm-luger'] }

  it('are filtered by what the rules say, and by federation with the number for each', () => {
    const allowed = rowsOf(list, { ...of, rules: ['allowed'] })
    const check = rowsOf(list, { ...of, rules: ['check'] })
    expect(allowed.length + check.length).toBe(rowsOf(list, of).length)
    expect(textsOf(list, 'rules')).toEqual(['Allowed by the rules', 'Check the rule book first'])
  })

  it('say what the rules ask for besides the calibre', () => {
    const open = /only|own calibres|also limit|not checked/
    for (const d of rowsOf(list, { ...of, rules: ['check'] })) expect(list.facts(d)).toMatch(open)
    for (const d of rowsOf(list, { ...of, rules: ['allowed'] })) expect(list.facts(d)).not.toMatch(open)
  })
})

describe('the federations', () => {
  const list = federationList(catalogue, english)

  it('are filtered by the country, named in the language of the screen', () => {
    expect(rowsOf(list, { country: ['international'] }).map((f) => f.id)).toContain('issf')
    expect(textsOf(list, 'country')).toEqual(expect.arrayContaining(['Germany', 'International']))
  })
})
