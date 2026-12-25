import {
  decimalMark,
  formatNumber,
  formatQuantity,
  plainNumber,
  type Quantity,
  type UnitSystem,
} from '@rangefoundry/locale-format'
import type { RingScore, Score } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { parseNumber } from '@rangefoundry/units'

/** How every component writes numbers: the display units and the language. */
export interface Display {
  units: UnitSystem
  language: string
}

/** An SI value in the display unit of `q`, with its symbol; a distance that is no whole number of them has one decimal: 25 yd is 22.9 m. */
export function shown(q: Quantity, d: Display, si: number): string {
  if (q === 'range') {
    const tenths = Math.round(d.units.range.fromSi(si) * 10)
    return shownTo(q, d, si, tenths % 10 === 0 ? 0 : 1)
  }
  return `${formatQuantity(q, d.units, si, d.language)} ${d.units[q].symbol}`
}

/** Two SI values in the display unit of `q`, the symbol once: "10.00 × 12.50 mm". */
export const shownPair = (q: Quantity, d: Display, a: number, b: number): string =>
  `${formatQuantity(q, d.units, a, d.language)} × ${shown(q, d, b)}`

/** An SI value in the display unit of `q` with `digits` decimals, with its symbol. */
export const shownTo = (q: Quantity, d: Display, si: number, digits: number): string =>
  `${formatNumber(d.units[q].fromSi(si), digits, d.language)} ${d.units[q].symbol}`

/** `d` for the size of a group: inches to 3 decimals, as holes cannot be measured finer. */
export const forSizes = (d: Display): Display => ({
  ...d,
  units: { ...d.units, length: { ...d.units.length, decimals: Math.min(3, d.units.length.decimals) } },
})

/** The text of a change with its sign: "+1.20", "−0.50", "0.00". */
export const signed = (text: string): string =>
  text.startsWith('−') || /^0(?:[.,]0*)?$/.test(text) ? text : `+${text}`

/** A bull of a sheet in words: "bull 3", "sighting bull 1". */
export const bullName = ({ number, sighter }: { number: number; sighter: boolean }, t: Translate): string =>
  t(sighter ? 'bull.sighting' : 'bull.scoring', { n: number })

/** Degrees with at most one decimal: "40°", "56.3°". */
export const shownAngle = (degrees: number, language: string): string =>
  `${plainNumber(Number(degrees.toFixed(1)), language)}°`.replace('-', '−')

/** Where a point is from the centre, in words: "4.00 mm right, 6.00 mm up". */
export function shownPlace(p: { x: number; y: number }, d: Display, t: Translate): string {
  const side = t(p.x < 0 ? 'place.left' : 'place.right', { length: shown('length', d, Math.abs(p.x)) })
  return `${side}, ${t(p.y < 0 ? 'place.down' : 'place.up', { length: shown('length', d, Math.abs(p.y)) })}`
}

/** A score: with its tenth on a decimal face (`tenths`), else whole. */
export const scoreText = (x: number, d: Display, tenths: boolean = !Number.isInteger(x)): string =>
  formatNumber(x, tenths ? 1 : 0, d.language)

/** A score as its discipline counts it, and the tenths beside it where that is whole rings and the face can do tenths. */
export const scoreTexts = (
  { rings, tenths, countsTenths }: Score,
  d: Display,
): { counted: string; tenths?: string } => {
  if (tenths === undefined) return { counted: scoreText(rings, d) }
  const inTenths = scoreText(tenths, d, true)
  return countsTenths ? { counted: inTenths } : { counted: scoreText(rings, d), tenths: inTenths }
}

/** Whether a shot is an inner ten: the best ring of some faces is a 5. */
export const isX = ({ value, innerTen }: RingScore): boolean => innerTen && value === 10

/** A shot's score as its discipline counts it, with X for the inner ten and * for the inner ring of a face without a 10, and the tenths beside it where whole rings count. */
export function ringTexts(shot: RingScore, countsTenths: boolean, d: Display): ReturnType<typeof scoreTexts> {
  const texts = scoreTexts({ rings: shot.value, tenths: shot.decimal, countsTenths }, d)
  const mark = isX(shot) ? '\u00a0X' : '\u00a0*'
  return { ...texts, counted: `${texts.counted}${shot.innerTen ? mark : ''}` }
}

/** The value of `text` typed in `language` with either decimal mark, or undefined when it is empty, no number or ambiguous (`twoReadings`). */
export function readNumber(text: string, language: string): number | undefined {
  const parsed = parseNumber(text, decimalMark(language))
  return parsed.kind === 'number' ? parsed.value : undefined
}

/** What to type instead of `text` when it can be read as two numbers, such as "1,000" in English; undefined for any other text. */
export function twoReadings(text: string, language: string, t: Translate): string | undefined {
  const parsed = parseNumber(text, decimalMark(language))
  if (parsed.kind !== 'ambiguous') return undefined
  return t('field.twoReadings', {
    grouped: formatNumber(parsed.grouped, 0, language),
    decimal: formatNumber(parsed.decimal, 3, language),
  })
}
