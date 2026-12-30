import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { findById, loadCartridges, search } from '@rangefoundry/range-catalog'
import { maxNameLength, type ShotbookFile } from '@rangefoundry/session-model'
import { conversions, si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { withOneId } from '../src/listed-ammunition.ts'
import { gunTypes, loadListedGuns } from '../src/listed-guns.ts'
import {
  type ListedBullet,
  loadListedAmmunition,
  loadListedBullets,
  loadListedCases,
  loadListedOptics,
  loadListedPrimers,
  stepsFrom,
} from '../src/product-lists.ts'

interface Click {
  click: number
  unit: string
  across?: number
}
type Row = Partial<Record<string, string | number | boolean | string[] | number[] | Click[]>>
const folder = join(import.meta.dirname, '../src/lists')
const files = ['names', 'guns'].flatMap((list) =>
  readdirSync(join(folder, list)).flatMap((f) => (f.endsWith('.json') ? [`${list}/${f}`] : [])),
)
const tables: { file: string; name: string; rows: Row[] }[] = files.flatMap((file) =>
  Object.entries<Row[]>(JSON.parse(readFileSync(join(folder, file), 'utf8'))).map(([name, rows]) => ({
    file,
    name,
    rows,
  })),
)
const rowsOf = (name: string) => tables.filter((t) => t.name === name).flatMap((t) => t.rows)
const doubles = (ids: readonly unknown[]) => ids.filter((id, i) => ids.indexOf(id) !== i)

const isRight = (id: unknown) => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)

it('has each id once, and each only in small letters, digits and hyphens', () => {
  for (const { name, rows } of tables) {
    if (name === 'ammunitionVariants') continue
    // a kind of ammunition has a file of its own
    const ids = (name === 'ammunition' ? rowsOf(name) : rows).map((r) => r['id'])
    expect(ids.length).toBeGreaterThan(0)
    expect(doubles(ids)).toEqual([])
    expect(ids.filter((id) => !isRight(id))).toEqual([])
  }
})

const session = (date: string, ...ids: string[]) => ({
  id: date,
  date,
  groups: ids.map((ammunitionId) => ({
    id: ammunitionId,
    name: '',
    aim: { x: si<'length'>(0), y: si<'length'>(0) },
    shots: [],
    ammunitionId,
  })),
})
const namedIn = (f: ShotbookFile) => f.sessions.flatMap((s) => s.groups.map((g) => g.ammunitionId))

it('takes ammunition of the list for one, whichever of its ids a file has', () => {
  const sessions = [session('2026-05-01', 'list:new', 'mine'), session('2026-06-01', 'list:old', 'list:other')]
  const file: ShotbookFile = { format: 'shotbook', version: 10, sessions }
  const records = [{ id: 'list:new', formerIds: ['list:old'] }]
  // that of the newest session stands for both, as the file has a copy of it
  expect(namedIn(withOneId(file, records))).toEqual(['list:old', 'mine', 'list:old', 'list:other'])
  expect(namedIn(withOneId(file, records, 'list:new'))).toEqual(['list:new', 'mine', 'list:new', 'list:other'])
  expect(withOneId(file, [])).toBe(file)
})

// the files of users hold them
it('has every id of ammunition ever released, or one that stands in for it, each once', async () => {
  const released = readFileSync(join(import.meta.dirname, 'released-ammunition.txt'), 'utf8')
    .trim()
    .split('\n')
  const listed = await loadListedAmmunition()
  const ids = listed.flatMap((a) => [a.id, ...(a.formerIds ?? [])])
  expect(doubles(ids)).toEqual([])
  expect(ids.filter((id) => !id.startsWith('list:') || !isRight(id.slice(5)))).toEqual([])
  const known = new Set(ids)
  expect(released.filter((id) => !known.has(id))).toEqual([])
  // a new one goes into the file as well, to be missed from then on
  const kept = new Set(released)
  expect(ids.filter((id) => !kept.has(id))).toEqual([])
})

it('has every id of the other products ever released', () => {
  const released = readFileSync(join(import.meta.dirname, 'released-products.txt'), 'utf8')
    .trim()
    .split('\n')
  const products = tables.filter((t) => t.file.startsWith('names/') && !t.name.startsWith('ammunition'))
  const ids = products.flatMap((t) => t.rows.map((r) => `${t.name}/${r['id'] as string}`))
  // a new one goes into the file as well, to be missed from then on
  expect(ids.toSorted()).toEqual(released)
})

it('has no address in a file', () => {
  const address = /https?:|www\.|@|\.(?:com|org|net|de)\b|\/(?:Users|home)\//i
  expect(files.filter((f) => address.test(readFileSync(join(folder, f), 'utf8')))).toEqual([])
})

it('refers only to what there is, and has a variant of each ammunition in its file', async () => {
  const known: Record<string, ReadonlySet<unknown>> = {
    makerId: new Set(rowsOf('makers').map((r) => r['id'])),
    cartridgeId: new Set((await loadCartridges()).map((c) => c.id)),
    cartridgeIds: new Set((await loadCartridges()).map((c) => c.id)),
    gunId: new Set(rowsOf('guns').map((r) => r['id'])),
  }
  for (const [key, ids] of Object.entries(known)) {
    const named = tables.flatMap((t) => t.rows).flatMap<unknown>((r) => r[key] ?? [])
    expect(named.filter((id) => !ids.has(id))).toEqual([])
  }
  for (const file of files.filter((f) => f.startsWith('names/ammunition-'))) {
    const idsIn = (name: string, key: string) =>
      new Set(tables.find((t) => t.file === file && t.name === name)?.rows.map((r) => r[key]))
    expect(idsIn('ammunitionVariants', 'ammunitionId')).toEqual(idsIn('ammunition', 'id'))
  }
})

/** Empty, or no size in kilograms or metres. */
const isWrong = (value: unknown, key: string): boolean => {
  if (Array.isArray(value)) return value.length === 0 || value.some((v) => isWrong(v, key))
  if (typeof value === 'object' && value) return Object.entries(value).some(([k, v]) => isWrong(v, k))
  if (typeof value === 'number') return !(value > 0 && value < (key === 'barrelLength' ? 1.5 : 0.1))
  // what is not so is left out
  if (typeof value === 'boolean') return !value
  return typeof value !== 'string' || value.trim() === ''
}

it('has no empty field, and sizes in kilograms and metres', () => {
  expect(
    tables.flatMap((t) => t.rows).filter((r) => Object.entries(r).some(([key, value]) => isWrong(value, key))),
  ).toEqual([])
})

const isShort = (x: number) => Math.abs(x - Math.round(x * 1000) / 1000) < 1e-6

const offWhole = (kg: number) => Math.abs(kg / conversions.gr.factor - Math.round(kg / conversions.gr.factor))

it('gives weights in whole or short grains or grams', async () => {
  const weights = [
    ...(await loadListedAmmunition()).map((a) => a.bulletWeight ?? 0),
    ...(await loadListedBullets()).map((b) => b.weight ?? 0),
  ]
  expect(weights.filter((kg) => !isShort(kg / conversions.gr.factor) && !isShort(kg * 1000))).toEqual([])
  expect(weights.filter((kg) => offWhole(kg) < 2e-3 && offWhole(kg) > 1e-9)).toEqual([])
})

const isAngle = (rad: number) => rad >= 1e-5 && rad <= 1e-3
const units = ['MOA', 'mrad', 'mm / 100 m', 'cm / 100 m', 'in / 100 yd']

// their click depends on the length of the sight line
it('gives no diopter or iron sight a click, and each other click as an angle a sight can have', () => {
  const optics = rowsOf('optics')
  expect(optics.filter((o) => (o['type'] === 'diopter' || o['type'] === 'iron') && o['clicks'])).toEqual([])
  const clicks = optics.flatMap((o) => (o['clicks'] ?? []) as Click[])
  expect(clicks.length).toBeGreaterThan(0)
  expect(clicks.filter((c) => !isAngle(c.click) || !isAngle(c.across ?? c.click) || !units.includes(c.unit))).toEqual(
    [],
  )
})

it('names primers, cases and optics with their maker, and keeps what the lists say of them', async () => {
  const [primers, cases, optics] = [await loadListedPrimers(), await loadListedCases(), await loadListedOptics()]
  const named = [...primers, ...cases, ...optics]
  expect(named).toHaveLength(['primers', 'cases', 'headStamps', 'optics'].flatMap(rowsOf).length)
  expect(named.filter((p) => !p.maker || !p.name.startsWith(p.maker) || p.name !== p.name.trim())).toEqual([])
  expect(findById(primers, 'alcan-large-rifle-magnum')).toMatchObject({ size: 'large-rifle', kind: 'magnum' })
  expect(findById(cases, 'adg-28-nosler')).toMatchObject({ name: 'ADG', cartridgeIds: ['28-nosler'] })
  expect(findById(cases, 'head-stamp-lake-city')?.cartridgeIds).toBeUndefined()
  expect(optics.filter((o) => (o.clicks?.length ?? 0) > 1).length).toBeGreaterThan(0)
})

it('offers a bullet without a diameter after those that fit, and before those of another calibre', async () => {
  const bullets = (await loadListedBullets()).filter((b) => b.name === 'Hornady InterLock SP')
  const [first] = bullets
  if (!first) throw new Error('no such bullet')
  const { diameter: _, ...unknown } = first
  const steps = search<ListedBullet>([unknown, ...bullets], 'hornady interlock sp', (b) =>
    stepsFrom(7.85e-3, b.diameter),
  ).map((b) => (b.diameter === undefined ? 'unknown' : b.diameter.toFixed(6)))
  expect([...new Set(steps)].slice(0, 3)).toEqual(['0.007823', 'unknown', '0.007925'])
})

it('names one maker alike in both lists', () => {
  const names = Map.groupBy(rowsOf('makers'), (r) => r['id'])
  expect([...names.values()].filter((rows) => new Set(rows.map((r) => r['name'])).size > 1)).toEqual([])
})

it('gives each gun a known type, a name that fits its field, and each barrel once', async () => {
  const guns = await loadListedGuns()
  expect(guns.filter((g) => !g.type || !gunTypes.includes(g.type) || g.name.length > maxNameLength)).toEqual([])
  expect(guns.filter((g) => doubles(g.variants.map((v) => v.barrelLength)).length > 0)).toEqual([])
})
