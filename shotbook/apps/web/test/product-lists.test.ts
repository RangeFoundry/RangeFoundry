import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadCartridges } from '@rangefoundry/range-catalog'
import { conversions } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { loadListedAmmunition, loadListedBullets } from '../src/product-lists.ts'

type Row = Partial<Record<string, string | number | string[] | number[]>>
const folder = join(import.meta.dirname, '../src/lists/names')
const files = readdirSync(folder).filter((f) => f.endsWith('.json'))
const tables: { file: string; name: string; rows: Row[] }[] = files.flatMap((file) =>
  Object.entries<Row[]>(JSON.parse(readFileSync(join(folder, file), 'utf8'))).map(([name, rows]) => ({
    file,
    name,
    rows,
  })),
)
const rowsOf = (name: string) => tables.filter((t) => t.name === name).flatMap((t) => t.rows)
const doubles = (ids: readonly unknown[]) => ids.filter((id, i) => ids.indexOf(id) !== i)

/** The id of a variant, by the rule of the README of the lists. */
const variantId = ({ ammunitionId, cartridgeId, bulletWeight, bulletType }: Row) =>
  [
    ammunitionId,
    cartridgeId,
    bulletWeight && `${Math.round(Number(bulletWeight) * 1e6)}mg`,
    typeof bulletType === 'string' && bulletType.toLowerCase(),
  ]
    .filter(Boolean)
    .join('-')

const isRight = (id: unknown) => typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)

it('has each id once, and each only in small letters, digits and hyphens', () => {
  for (const name of ['makers', 'ammunition', 'bullets', 'powders']) {
    const ids = rowsOf(name).map((r) => r['id'])
    expect(ids.length).toBeGreaterThan(0)
    expect(doubles(ids)).toEqual([])
    expect(ids.filter((id) => !isRight(id))).toEqual([])
  }
  expect(doubles(rowsOf('ammunitionVariants').map(variantId))).toEqual([])
})

it('refers only to what there is, and has a variant of each ammunition in its file', async () => {
  const known = {
    makerId: new Set(rowsOf('makers').map((r) => r['id'])),
    cartridgeId: new Set<unknown>((await loadCartridges()).map((c) => c.id)),
  }
  for (const [key, ids] of Object.entries(known)) {
    const named = tables.flatMap((t) => t.rows).flatMap((r) => r[key] ?? [])
    expect(named.filter((id) => !ids.has(id))).toEqual([])
  }
  for (const file of files.filter((f) => f.startsWith('ammunition-'))) {
    const idsIn = (name: string, key: string) =>
      new Set(tables.find((t) => t.file === file && t.name === name)?.rows.map((r) => r[key]))
    expect(idsIn('ammunitionVariants', 'ammunitionId')).toEqual(idsIn('ammunition', 'id'))
  }
})

/** Empty, or no size in kilograms or metres. */
const isWrong = (value: unknown): boolean => {
  if (Array.isArray(value)) return value.length === 0 || value.some(isWrong)
  if (typeof value === 'number') return !(value > 0 && value < 0.1)
  return typeof value !== 'string' || value.trim() === ''
}

it('has no empty field, and sizes in kilograms and metres', () => {
  expect(tables.flatMap((t) => t.rows).filter((r) => Object.values(r).some(isWrong))).toEqual([])
})

const isShort = (x: number) => Math.abs(x - Math.round(x * 1000) / 1000) < 1e-6

const offWhole = (kg: number) => Math.abs(kg / conversions.gr.factor - Math.round(kg / conversions.gr.factor))

it('gives weights in whole or short grains or grams', async () => {
  const weights = [
    ...(await loadListedAmmunition()).map((a) => a.bulletWeight ?? 0),
    ...(await loadListedBullets()).map((b) => b.weight),
  ]
  expect(weights.filter((kg) => !isShort(kg / conversions.gr.factor) && !isShort(kg * 1000))).toEqual([])
  expect(weights.filter((kg) => offWhole(kg) < 2e-3 && offWhole(kg) > 1e-9)).toEqual([])
})
