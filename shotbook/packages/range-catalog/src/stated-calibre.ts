/** Whether a cartridge lies within a calibre as a rule states it in words, such as "≤ 9 mm (.38)" or ".22 lr, .30–.38". */
import type { Cartridge } from './catalog.ts'
import { wordsOf } from './search.ts'

/** mm. Bullets are up to this much wider than the calibre they are named after, or narrower: 8,15 x 46 R has 8.38 mm. */
const slack = 0.4

/** The sizes a text names, in mm: one that starts with a point is in inches, and what follows × is no calibre. */
const sizesIn = (text: string): number[] =>
  [...text.replace(/×.*/, '').matchAll(/\d+(?:\.\d+)?|\.\d+/g)].map(([n]) => Number(n) * (n.startsWith('.') ? 25.4 : 1))

const isLimit = (part: string) => /^(?:Magnum |Zentralfeuer |… × )?[<>≤≥]/.test(part)

/** Of two sizes for one limit, such as 9 mm and .38, the one that takes in more counts. */
function withinLimit(part: string, c: Cartridge): boolean {
  const ofCase = part.startsWith('… × ')
  const size = (ofCase ? c.caseLength : c.bulletDiameter)?.value
  if (size === undefined) return true
  const sizes = sizesIn(part.replace('… × ', ''))
  if (ofCase && part.includes('<')) return size < Math.max(...sizes)
  if (/[<≤]/.test(part)) return size <= Math.max(...sizes) + (ofCase ? 0 : slack)
  // "> 7 mm" is not met by a calibre just below it
  const below = part.includes('>') ? 0.1 : slack
  return size >= Math.min(...sizes) - (ofCase ? 0 : below)
}

/** A range, a bare calibre, or the name of a cartridge. */
function withinPart(part: string, c: Cartridge): boolean {
  const size = c.bulletDiameter?.value
  const [first = '', ...rest] = part.split('–')
  if (rest.length > 0)
    return (
      size === undefined ||
      (size >= Math.min(...sizesIn(first)) - slack && size <= Math.max(...rest.flatMap(sizesIn)) + slack)
    )
  if (/^[\d.]+(?: mm)?(?: [/(].*)?$/.test(part))
    return size === undefined || sizesIn(part).some((s) => Math.abs(size - s) <= slack)
  const name = `${wordsOf(part).join(' ')} `
  return [c.name, ...(c.aliases ?? [])].some((n) => `${wordsOf(n).join(' ')} `.startsWith(name))
}

/** Whether `c` lies within `calibre`; true also where its size is unknown. Limits hold together, all else is a choice. */
export function withinStated(calibre: string, c: Cartridge): boolean {
  const parts = calibre.split(', ')
  const limits = parts.filter(isLimit)
  return (
    (limits.length > 0 && limits.every((p) => withinLimit(p, c))) || parts.some((p) => !isLimit(p) && withinPart(p, c))
  )
}
