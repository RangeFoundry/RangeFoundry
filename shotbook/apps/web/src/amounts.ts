/** Sizes typed in one of the units people name them in, and kept as one number in SI. */
import { formatNumber, plainNumber } from '@rangefoundry/locale-format'
import { type Display, rounded } from '@rangefoundry/range-ui'
import { conversions } from '@rangefoundry/units'

/** A unit by its name, and its size in SI. */
export interface AmountUnit {
  name: string
  factor: number
}

/** A size as typed. */
export interface TypedAmount {
  text: string
  unit: string
}

const mm = { name: 'mm', factor: conversions.mm.factor }
const inch = { name: 'in', factor: conversions.in.factor }

/** The units of each size to type; the first one stands there until another is chosen. */
export const amountUnits = {
  mass: [
    { name: 'gr', factor: conversions.gr.factor },
    { name: 'g', factor: conversions.g.factor },
  ],
  headSize: [mm],
} as const satisfies Record<string, readonly AmountUnit[]>

/** For what is named in inches almost everywhere: the calibre of bullets, the twist of barrels. */
export const inchesFirst: readonly AmountUnit[] = [inch, mm]

/** Millimetres and inches, first the one of the settings for `q`. */
export const lengthUnits = ({ units }: Display, q: 'length' | 'barrelLength'): readonly AmountUnit[] =>
  units[q].symbol === 'in' ? [inch, mm] : [mm, inch]

/** The weight that pulls a trigger; US shooters say it in ounces. */
export const triggerUnits = ({ units }: Display): readonly AmountUnit[] => {
  const all = [
    { name: 'g', factor: conversions.g.factor },
    { name: 'oz', factor: conversions.oz.factor },
  ]
  return units.length.symbol === 'in' ? all.toReversed() : all
}

/** Metres and yards, first the one of the settings. */
export const rangeUnits = ({ units }: Display): readonly AmountUnit[] => {
  const all = [
    { name: 'm', factor: 1 },
    { name: 'yd', factor: conversions.yd.factor },
  ]
  return units.range.symbol === 'yd' ? all.toReversed() : all
}

/** The first of `units` in which `si` needs no more than 3 decimals: it was typed in that one. */
function unitOf(si: number, units: readonly AmountUnit[]): AmountUnit | undefined {
  const isShort = ({ factor }: AmountUnit) => Math.abs(si / factor - rounded(si / factor, 3)) < 1e-6
  return units.find(isShort) ?? units[0]
}

/** `si` in the first of `units` in which it is short, or in the one called `name`. */
export function typedAmount(
  si: number | undefined,
  units: readonly AmountUnit[],
  language: string,
  name?: string,
): TypedAmount {
  const unit = units.find((u) => u.name === name) ?? (si === undefined ? units[0] : unitOf(si, units))
  const text = si === undefined || !unit ? '' : plainNumber(rounded(si / unit.factor, 4), language)
  return { text, unit: unit?.name ?? '' }
}

/** "42.3 gr". */
export function amountText(si: number, units: readonly AmountUnit[], language: string): string {
  const { text, unit } = typedAmount(si, units, language)
  return `${text} ${unit}`
}

/** `sizes` in the one of `units` in which they need the fewest decimals, all with the same: `texts` in their order, without the unit. */
export function amountsIn(sizes: readonly number[], units: readonly AmountUnit[], language: string) {
  const texts = (unit: AmountUnit) => sizes.map((si) => String(rounded(si / unit.factor, 4)))
  const decimals = (unit: AmountUnit) => Math.max(0, ...texts(unit).map((x) => x.split('.')[1]?.length ?? 0))
  const [unit] = units.toSorted((a, b) => decimals(a) - decimals(b))
  if (!unit) return { texts: [], unit: '' }
  return { texts: sizes.map((si) => formatNumber(si / unit.factor, decimals(unit), language)), unit: unit.name }
}
