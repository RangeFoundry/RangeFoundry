import { decimalMark } from '@rangefoundry/locale-format'
import { isLikelyVelocity, numberIn, unitAfterNumber, type VelocityUnit } from './velocity-cells.ts'

/** The velocities in `text`, in its order and in `unit`, parted by spaces, commas, semicolons or lines; `unread` is the first word that is no likely velocity, such as "810815", and `unended` says that nothing follows it, so it may still be being typed. */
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
  const values: number[] = []
  const words = text.split(/[\s;]+/)
  for (const [i, word] of words.entries()) {
    // a comma before three digits or at the end parts: no velocity has three decimals; before fewer it is a decimal mark
    const parts = word.split(/,(?=\d{3}|$)/).filter(Boolean)
    const read = parts.map((part) => valueOf(part) ?? 0)
    if (!read.every((v) => isLikelyVelocity(v, unit))) return { values, unread: word, unended: i === words.length - 1 }
    // no spread: a long paste without spaces would overflow the stack
    for (const v of read) values.push(v)
  }
  return { values }
}
