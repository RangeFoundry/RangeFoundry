// Copies a catalogue: reads the record folders below the given folder (cartridges, target-faces, disciplines,
// target-mappings, federations), keeps only the fields the app needs and updates src/data/<kind>.json of the
// kinds named. A record that only src/data/ holds stays as it is. A cartridge gets new dimensions and
// keeps its names; a record of another kind is replaced, with the changes made to it here.
// The records are not published.
// Usage: node scripts/extract.ts <records folder> <kind>...
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { z } from 'zod'
import {
  type CartridgeKind,
  type CartridgeOrigin,
  cartridgeSchema,
  disciplineSchema,
  federationSchema,
  targetFaceSchema,
} from '../src/catalog.ts'

// oxlint-disable-next-line typescript/no-explicit-any -- source records are untyped JSON; the output is validated
type Source = any

const read = (source: string, kind: string): Source[] =>
  readdirSync(join(source, kind))
    .filter((f) => f.endsWith('.json'))
    .toSorted()
    .map((f) => JSON.parse(readFileSync(join(source, kind, f), 'utf8')))

/** Keeps the value of a length and drops how the source spelled it. */
const len = (l: Source) => (l == null ? undefined : { value: l.value })

/** A dimension of a C.I.P. sheet by its symbol, on the cartridge side unless given. */
const dimension = (r: Source, symbol: string, side = 'cartridge') =>
  len(r.values?.find((v: Source) => v.side === side && v.symbol === symbol && v.variant == null))

/** The symbols the drawing reads but those with a field of their own: rifles, handguns and rimfire, then shotshells. */
const symbols = [
  'R1',
  'R',
  'E',
  'E1',
  'e',
  'delta',
  'R3',
  'f',
  'beta',
  'r0',
  'P1',
  'P0',
  'L0',
  'P2',
  'L1',
  'L2',
  'H1',
  'alpha',
  'S',
  'r1',
  'r2',
  'H2',
]
const shotshellSymbols = ['g', 't', 'd', 'h', 'l1', 'l2', 'd2', 'alpha']

/** Shoulders the sheet lists point by point beside its drawing, which the records lack: length from the head and diameter, mm. */
const shoulders: Record<string, Record<'cartridge' | 'chamber', [number, number][]>> = {
  '5-mm-35-smc': {
    cartridge: [
      [27.51, 11.6],
      [27.99, 11.15],
      [28.52, 10.62],
      [29.03, 10.02],
      [29.54, 9.23],
      [30.05, 8.6],
      [30.56, 7.73],
      [31.06, 6.66],
      [31.57, 5.97],
      [31.72, 5.92],
    ],
    chamber: [
      [27.51, 11.63],
      [27.99, 11.15],
      [28.52, 10.62],
      [29.03, 10.02],
      [29.54, 9.23],
      [30.05, 8.6],
      [30.56, 7.73],
      [31.06, 6.66],
      [31.57, 5.97],
      [31.72, 5.95],
    ],
  },
}

/** Cartridges whose sheets draw an open mouth, though the case is longer than the chamber. */
const openFronts: readonly string[] = [
  '9mm-flobert-plombs-carton',
  '9mm-flobert-plombs-metal',
  // a polymer case, 0.33 mm longer than the chamber's shoulder in SAAMI's own drawings
  '6-8-true-velocity-composite',
]

/** Whether the case ends over 0.3 mm past the chamber's mouth: its front is closed or crimped. */
function closedFront(r: Source): true | undefined {
  if (openFronts.includes(r.id)) return undefined
  const [own, chamber] = [dimension(r, 'L3'), dimension(r, 'L3', 'chamber')]
  const end = (chamber?.value ?? Infinity) + (dimension(r, 'h', 'chamber')?.value ?? 0)
  return own && own.value > end + 0.3 ? true : undefined
}

/** The case of a sheet. */
function sheet(r: Source) {
  const values = (r.table === 'VII' ? shotshellSymbols : symbols).flatMap((s) => {
    const value = dimension(r, s)?.value
    return value === undefined ? [] : [[s, value]]
  })
  const lengths = r.values.filter((v: Source) => v.side === 'cartridge' && v.symbol === 'l' && v.variant != null)
  return {
    table: r.table,
    values: Object.fromEntries(values),
    lengths: lengths.length > 0 ? Object.fromEntries(lengths.map((v: Source) => [v.variant, v.value])) : undefined,
    shoulder: shoulders[r.id],
    closedFront: closedFront(r),
  }
}

/** The kind of cartridge by the table of its sheet; the others mix kinds, so `src/data/` has theirs set by hand. */
const kindOfTable: Record<string, CartridgeKind> = {
  I: 'rifle',
  II: 'rifle',
  III: 'rifle',
  IV: 'handgun',
  V: 'rimfire',
  VII: 'shot',
}

/** The words a record uses for a size that no source gives for the cartridge itself. */
const estimated = new Set(['chamber print less clearance', 'parent', 'our record', 'computed', 'estimate'])

/** What the sizes of a maker's cartridge or a wildcat were read from. */
function drawnFrom(bases: string[]) {
  if (bases.includes('maker drawing')) return 'case'
  return bases.some((b) => b.startsWith('chamber print')) ? 'chamber' : 'figures'
}

/** Where the sizes come from, on a record that is not of C.I.P. */
function origin(r: Source): Partial<CartridgeOrigin> | undefined {
  if (!['saami', 'maker', 'wildcat'].includes(r.kind)) return undefined
  const own = r.values.filter((v: Source) => v.side === 'cartridge')
  const estimates = own.filter((v: Source) => estimated.has(v.basis)).map((v: Source) => v.symbol)
  return {
    by: r.kind,
    ...(r.kind !== 'saami' && { from: drawnFrom(own.map((v: Source) => v.basis)) }),
    ...(estimates.length > 0 && { estimates }),
  }
}

const cartridge = (r: Source) => ({
  id: r.id,
  name: r.name,
  aliases: r.aliases?.length ? r.aliases : undefined,
  kind: kindOfTable[r.table],
  origin: origin(r),
  bulletDiameter: dimension(r, 'G1'),
  caseLength: dimension(r, r.table === 'VII' ? 'l' : 'L3'),
  overallLength: dimension(r, 'L6'),
  sheet: r.table ? sheet(r) : undefined,
})

const targetFace = (r: Source) => ({
  id: r.id,
  name: r.name,
  federation: r.federation,
  rings: r.rings.map((g: Source) => ({
    value: g.value,
    diameter: len(g.diameter),
    height: len(g.height),
    shape: g.shape,
    fill: g.fill,
    line: g.line,
  })),
  innerTen: r.innerTen && {
    diameter: len(r.innerTen.diameter),
    height: len(r.innerTen.height),
    rule: r.innerTen.rule,
    fill: r.innerTen.fill,
  },
  blackDiameter: len(r.blackDiameter),
  blackHeight: len(r.blackHeight),
  decimal: r.decimal,
  numerals: r.numerals,
  photoSearch: r.photoSearch,
  bulls: r.bulls?.map((b: Source) => ({ x: len(b.x), y: len(b.y), zone: b.zone, sighter: b.sighter })),
  marks: r.marks?.map((m: Source) => ({
    x: len(m.x),
    y: len(m.y),
    width: len(m.width),
    height: len(m.height),
    shape: m.shape,
    fill: m.fill,
  })),
  shotsPerBull: r.shotsPerBull,
  oneOfSeveral: r.oneOfSeveral,
  paper: r.paper && {
    format: r.paper.format,
    width: len(r.paper.width),
    height: len(r.paper.height),
    x: len(r.paper.x),
    y: len(r.paper.y),
  },
  events: r.events.map((e: Source) => ({
    id: e.id,
    name: e.name,
    federation: e.federation,
    distance: len(e.distance),
    scoring: e.scoring,
    gauge: len(e.gauge),
  })),
})

const firearms: Record<string, string> = { 'long-gun': 'rifle', 'short-gun': 'pistol' }

const discipline = (r: Source, mappings: Source[]) => ({
  id: r.id,
  name: r.name,
  federation: r.federation,
  number: r.number,
  firearm: firearms[r.rules?.firearm],
  distance: { value: r.distance.value, unit: r.distance.unit },
  seriesShots: r.rules?.seriesShots,
  sighters: r.rules?.sighters,
  targets: mappings
    .filter((m) => m.discipline === r.id)
    .map((m) => ({
      faceId: m.face,
      eventId: m.event,
      stage: m.stage,
      shots: m.shotCount,
      seriesShots: m.seriesShots,
      sighters: m.sighters,
    })),
})

const federation = (r: Source) => ({
  id: r.id,
  name: r.name,
  abbreviation: r.abbreviation,
  country: r.country,
  website: r.website,
})

/** The JSON round trip drops the fields a record lacks, as the files will. */
const plain = (records: unknown[]): unknown[] => JSON.parse(JSON.stringify(records))

const kb = (n: number) => `${(n / 1024).toFixed(1)} KiB`

/** The catalogue of the records below `source`, as written: missing fields left out, every record validated. */
export function extract(source: string) {
  const mappings = read(source, 'target-mappings')
  return {
    cartridges: z.array(cartridgeSchema).parse(plain(read(source, 'cartridges').map(cartridge))),
    'target-faces': z.array(targetFaceSchema).parse(plain(read(source, 'target-faces').map(targetFace))),
    disciplines: z
      .array(disciplineSchema)
      .parse(plain(read(source, 'disciplines').map((r) => discipline(r, mappings)))),
    federations: z.array(federationSchema).parse(plain(read(source, 'federations').map(federation))),
  }
}

type Row = { id: string; [field: string]: unknown }

/** `now` with the records of `next` in place of those with their id; a new record goes to the end. */
export function merged(now: readonly Row[], next: readonly Row[], update = (_: Row, own: Row): Row => own): Row[] {
  const left = new Map(next.map((r) => [r.id, r]))
  const updated = now.map((r) => {
    const own = left.get(r.id)
    left.delete(r.id)
    return own ? update(r, own) : r
  })
  return [...updated, ...left.values()]
}

const isDimension = ([key, v]: [string, unknown]) =>
  key === 'sheet' || key === 'origin' || (typeof v === 'object' && v !== null && 'value' in v)

/** `now` with the dimensions of `next`: the names and other marks of a cartridge are kept here, not in the source. */
export function withDimensions(now: Row, next: Row): Row {
  const fields = [
    ...Object.entries(now).filter((f) => !isDimension(f)),
    ...Object.entries(next).filter((f) => isDimension(f)),
  ]
  return { ...Object.fromEntries(fields), id: now.id }
}

/** One record a line, so a change shows as a line in a diff. */
export const fileText = (records: readonly unknown[]): string =>
  `[\n${records.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`

if (import.meta.main) {
  const [source, ...kinds] = process.argv.slice(2)
  const all: Record<string, readonly unknown[]> = source === undefined ? {} : extract(resolve(source))
  if (source === undefined || kinds.length === 0 || kinds.some((k) => !(k in all))) {
    console.error(
      'usage: node scripts/extract.ts <records folder> <cartridges|target-faces|disciplines|federations>...',
    )
    process.exit(2)
  }
  for (const [kind, extracted] of Object.entries(all)) {
    if (!kinds.includes(kind)) continue
    const file = resolve(import.meta.dirname, '../src/data', `${kind}.json`)
    const now: Row[] = JSON.parse(readFileSync(file, 'utf8'))
    const next: Row[] = JSON.parse(JSON.stringify(extracted))
    const records = merged(now, next, kind === 'cartridges' ? withDimensions : undefined)
    const text = fileText(records)
    writeFileSync(file, text)
    console.log(`${kind}: ${records.length} records, ${kb(Buffer.byteLength(text))}, gzip ${kb(gzipSync(text).length)}`)
  }
}
