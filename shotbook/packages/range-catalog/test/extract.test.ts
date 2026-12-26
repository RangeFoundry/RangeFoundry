import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { extract, fileText, merged, withDimensions } from '../scripts/extract.ts'

/** A records folder holding `records` (kind to records). */
function folderWith(records: Record<string, { id: string; [key: string]: unknown }[]>): string {
  const root = mkdtempSync(join(tmpdir(), 'catalogue-'))
  for (const [kind, list] of Object.entries(records)) {
    mkdirSync(join(root, kind))
    for (const r of list) writeFileSync(join(root, kind, `${r.id}.json`), JSON.stringify(r))
  }
  return root
}

const provenance = { kind: 'published', sources: [{ url: 'https://example.org/x.pdf', publisher: 'P' }] }

/** One record of each kind, with fields the extract drops. */
const records = {
  cartridges: [
    {
      id: 'c',
      name: 'C 7x57',
      aliases: [],
      country: 'X',
      table: 'II',
      values: [
        { side: 'cartridge', symbol: 'G1', value: 7.2, raw: '7,20' },
        { side: 'chamber', symbol: 'L3', value: 57.1 },
        { side: 'cartridge', symbol: 'L3', value: 57 },
        { side: 'cartridge', symbol: 'L6', value: 80, variant: 'b' },
      ],
      provenance,
    },
  ],
  'target-faces': [
    {
      id: 'f',
      name: 'F',
      federation: 'fed',
      note: 'n',
      photoSearch: false,
      rings: [{ value: 10, diameter: { value: 10, raw: '1 cm' } }],
      blackDiameter: { value: 10 },
      events: [{ id: 'e', name: 'E', distance: { value: 10000, raw: '10 m' }, scoring: 'touch', section: 's' }],
      provenance,
    },
  ],
  disciplines: [
    {
      id: 'd',
      name: 'D',
      federation: 'fed',
      page: 'p. 1',
      distance: { value: 10000, raw: '10 m', unit: 'm' },
      rules: { sighters: 'unlimited', firearm: 'long-gun' },
      provenance,
    },
  ],
  'target-mappings': [{ id: 'm', discipline: 'd', face: 'f', event: 'e', shotCount: 20, provenance }],
  federations: [
    { id: 'fed', name: 'Fed', abbreviation: 'FED', country: 'DE', website: 'https://example.org', provenance },
  ],
}

const kept = {
  cartridges: [
    {
      id: 'c',
      name: 'C 7x57',
      kind: 'rifle',
      bulletDiameter: { value: 7.2 },
      caseLength: { value: 57 },
      sheet: { table: 'II', values: {} },
    },
  ],
  'target-faces': [
    {
      id: 'f',
      name: 'F',
      federation: 'fed',
      rings: [{ value: 10, diameter: { value: 10 } }],
      blackDiameter: { value: 10 },
      photoSearch: false,
      events: [{ id: 'e', name: 'E', distance: { value: 10000 }, scoring: 'touch' }],
    },
  ],
  disciplines: [
    {
      id: 'd',
      name: 'D',
      federation: 'fed',
      firearm: 'rifle',
      distance: { value: 10000, unit: 'm' },
      sighters: 'unlimited',
      targets: [{ faceId: 'f', eventId: 'e', shots: 20 }],
    },
  ],
  federations: [{ id: 'fed', name: 'Fed', abbreviation: 'FED', country: 'DE', website: 'https://example.org' }],
}

it('keeps the fields the app needs and drops the rest', () => {
  expect(extract(folderWith(records))).toEqual(kept)
})

const sheet = (id: string, table: string, values: Record<string, number>) => ({
  id,
  name: id,
  table,
  values: Object.entries(values).map(([symbol, value]) => ({ side: 'cartridge', symbol, value })),
})

const none = { 'target-faces': [], disciplines: [], 'target-mappings': [], federations: [] }

it('reads the case dimensions by the symbols of the table', () => {
  const { cartridges } = extract(
    folderWith({
      ...none,
      cartridges: [
        // 300 Win. Mag.
        sheet('belted', 'III', { R: 1.27, R1: 13.51, e: 0.94, E: 5.59, E1: 12.07, R3: 13.51, delta: 35, P1: 13.03 }),
        sheet('caseless', 'XI', { L3: 26.1, R1: 9 }),
        sheet('shotshell', 'VII', { l: 44.5, g: 11.4, t: 1.4, d: 9.85, h: 9.65 }),
      ],
    }),
  )
  expect(cartridges).toEqual([
    {
      id: 'belted',
      name: 'belted',
      kind: 'rifle',
      sheet: {
        table: 'III',
        values: { R1: 13.51, R: 1.27, E: 5.59, E1: 12.07, e: 0.94, delta: 35, R3: 13.51, P1: 13.03 },
      },
    },
    { id: 'caseless', name: 'caseless', caseLength: { value: 26.1 }, sheet: { table: 'XI', values: { R1: 9 } } },
    {
      id: 'shotshell',
      name: 'shotshell',
      kind: 'shot',
      caseLength: { value: 44.5 },
      sheet: { table: 'VII', values: { g: 11.4, t: 1.4, d: 9.85, h: 9.65 } },
    },
  ])
})

const length = (variant: string, value: number) => ({ side: 'cartridge', symbol: 'l', value, variant })

it('keeps the lengths of a shotshell by name and marks a front closed past the chamber', () => {
  const { cartridges } = extract(
    folderWith({
      ...none,
      cartridges: [
        { id: '12', name: '12', table: 'VII', values: [length('12/65', 65), length('12/70', 69.8)] },
        {
          ...sheet('shot', 'V', { L3: 22.4 }),
          values: [
            { side: 'cartridge', symbol: 'L3', value: 22.4 },
            { side: 'chamber', symbol: 'L3', value: 20 },
            { side: 'chamber', symbol: 'h', value: 2 },
          ],
        },
      ],
    }),
  )
  expect(cartridges.map((c) => c.sheet)).toEqual([
    { table: 'VII', values: {}, lengths: { '12/65': 65, '12/70': 69.8 } },
    { table: 'V', values: {}, closedFront: true },
  ])
})

const value = (symbol: string, basis: string) => ({ side: 'cartridge', symbol, value: 9, basis })

it('says where the sizes of a cartridge come from that is not of C.I.P., and which no source gives', () => {
  const { cartridges } = extract(
    folderWith({
      ...none,
      cartridges: [
        { ...sheet('a', 'I', {}), kind: 'saami', values: [value('R1', 'saami drawing')] },
        { ...sheet('b', 'I', {}), kind: 'wildcat', values: [value('P1', 'parent'), value('alpha', 'chamber print')] },
      ],
    }),
  )
  expect(cartridges.map((c) => c.origin)).toEqual([
    { by: 'saami' },
    { by: 'wildcat', from: 'chamber', estimates: ['P1'] },
  ])
})

it('replaces records by id and keeps those the source lacks', () => {
  const now = [
    { id: 'a', n: 1 },
    { id: 'own', n: 1 },
  ]
  const next = [
    { id: 'new', n: 2 },
    { id: 'a', n: 2 },
  ]
  expect(merged(now, next)).toEqual([
    { id: 'a', n: 2 },
    { id: 'own', n: 1 },
    { id: 'new', n: 2 },
  ])
})

it('gives a cartridge new dimensions and keeps its names and marks', () => {
  const now = {
    id: 'a',
    name: 'A',
    aliases: ['own'],
    kind: 'rifle',
    common: 1,
    caseLength: { value: 1 },
    overallLength: { value: 1 },
  }
  const own = { table: 'I', values: { R1: 12 } }
  const next = { id: 'a', name: 'B', aliases: ['b'], caseLength: { value: 2 }, sheet: own }
  expect(withDimensions(now, next)).toEqual({
    id: 'a',
    name: 'A',
    aliases: ['own'],
    kind: 'rifle',
    common: 1,
    caseLength: { value: 2 },
    sheet: own,
  })
})

it('refuses a record the schemas do not allow', () => {
  const source = folderWith({
    cartridges: [],
    'target-faces': [],
    disciplines: [],
    'target-mappings': [],
    federations: [{ id: 'fed', name: 'Fed' }],
  })
  expect(() => extract(source)).toThrow(/abbreviation/)
})

it('writes one record a line', () => {
  expect(fileText([{ a: 1 }, { b: 'ü' }])).toBe('[\n{"a":1},\n{"b":"ü"}\n]\n')
})
