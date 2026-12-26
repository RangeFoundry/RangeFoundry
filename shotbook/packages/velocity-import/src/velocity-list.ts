import { decimalMark } from '@rangefoundry/locale-format'
import {
  blanksBeforeUnit,
  isLikelyVelocity,
  numberIn,
  unitAfterNumber,
  type VelocityUnit,
  velocityRanges,
} from './velocity-cells.ts'

/** The velocities in `text`, in its order and in `unit`, parted by spaces, commas, semicolons or lines; `unread` is the first word that is no likely velocity, such as "810815", and `unended` says that it may become one, as nothing follows it: "8", but not "abc" or "810815". */
export function readVelocityList(
  text: string,
  language: string,
  unit: VelocityUnit,
): { values: number[]; unread?: string; unended?: boolean } {
  const own = decimalMark(language)
  // the language's own mark first, else the other one; a number with the other unit is none
  const valueOf = (part: string) =>
    (unitAfterNumber(part) ?? unit) === unit
      ? (numberIn(part, own) ?? numberIn(part, own === '.' ? ',' : '.'))
      : undefined
  const mayGrow = (part: string) =>
    /^\d[\d.,'’]*[a-z/]*$/i.test(part) && (valueOf(part) ?? 0) <= velocityRanges[unit][1]
  const values: number[] = []
  const words = text.replaceAll(blanksBeforeUnit, '').split(/[\s;]+/)
  for (const [i, word] of words.entries()) {
    // a comma before three digits or at the end parts: no velocity has three decimals; before fewer it is a decimal mark
    const parts = word.split(/,(?=\d{3}|$)/).filter(Boolean)
    const read = parts.map((part) => valueOf(part) ?? 0)
    const bad = read.findIndex((v) => !isLikelyVelocity(v, unit))
    const isLast = i === words.length - 1 && bad === parts.length - 1
    if (bad >= 0) return { values, unread: word, unended: isLast && mayGrow(parts[bad] ?? '') }
    // no spread: a long paste without spaces would overflow the stack
    for (const v of read) values.push(v)
  }
  return { values }
}
