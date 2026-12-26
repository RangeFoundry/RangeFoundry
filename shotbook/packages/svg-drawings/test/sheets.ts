import { readFileSync } from 'node:fs'
import type { Figure, Side } from '../src/cartridge/figures.ts'
import type { ShoulderCurve } from '../src/cartridge/profile.ts'
import type { SpecValue } from '../src/core/types.ts'

/** A cartridge record as `recordFigures` reads it: `id` is its C.I.P. sheet id. */
export interface SpecRecord {
  id: string
  standard: string
  table?: string | undefined
  values: (SpecValue & { side?: Side })[]
  shoulder?: Partial<Record<Side, ShoulderCurve>>
}

const file = new URL('fixtures/cip-records.json', import.meta.url)

/** Every cartridge record of a sheet, in the order of its sheet id. */
export const sheets: SpecRecord[] = (JSON.parse(readFileSync(file, 'utf8')) as Omit<SpecRecord, 'standard'>[]).map(
  (r) => ({ ...r, standard: 'CIP' }),
)

/** The record of a sheet id. */
export function sheet(id: string) {
  const record = sheets.find((r) => r.id === id)
  if (!record) throw new Error(`no record for sheet ${id}`)
  return record
}

/** The stored values the figures of a record do not dimension, a side not drawn included. */
export function undimensionedValues<V extends SpecValue>(values: V[], list: Figure[]) {
  const drawn = new Set<SpecValue>()
  for (const { drawn: sides } of list)
    for (const { p } of sides) {
      const { dimensions, angles, radii } = p.annotation
      for (const d of [...dimensions, ...angles, ...radii]) if (d.stored) drawn.add(d.stored)
    }
  return new Set(values.filter((v) => v.side && !drawn.has(v)))
}
