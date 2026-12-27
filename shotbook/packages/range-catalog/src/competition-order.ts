/** The default order of federations, disciplines and target faces in every list; a discipline's key reads its code the way its federation prints it, as federations number their disciplines their own way. */
import type { Discipline, Federation, TargetFace } from './catalog.ts'
import { isOwnDiscipline, isOwnFace } from './own-face.ts'

const collator = new Intl.Collator('en', { numeric: true })

/** Names alphabetical, numbers in numeric order (25 before 100). */
export const compareNames = (a: string, b: string): number => collator.compare(a, b)

/** Federations by abbreviation. */
export const compareFederations = (a: Pick<Federation, 'abbreviation'>, b: Pick<Federation, 'abbreviation'>): number =>
  compareNames(a.abbreviation, b.abbreviation)

/** What the discipline order reads: the federation, the code, the firearm, the distance and the name. */
export type DisciplineKey = Pick<Discipline, 'federation' | 'name' | 'number' | 'firearm' | 'distance'>

/** The text before the digits, the numeric segments and the text after them; `x` in BDS group codes (`73xx`) stands for a digit and reads as 0, so `73xx` is 7300, after `4110`. */
function codeParts(number: string) {
  const first = number.split('/')[0] ?? ''
  // Three anchored steps: one pattern with `\D*` and a trailing `.*` backtracks quadratically.
  const prefix = /^\D*/.exec(first)?.[0] ?? ''
  const afterPrefix = first.slice(prefix.length)
  const digits = /^\d+(?:\.\d+)*/.exec(afterPrefix)?.[0] ?? ''
  const rest = afterPrefix.slice(digits.length)
  const pad = digits && /^x+$/i.test(rest.trim()) ? rest.trim().length : 0
  return {
    prefix: prefix.trim(),
    segments: digits ? `${digits}${'0'.repeat(pad)}`.split('.').map(Number) : [],
    rest: pad ? '' : rest.trim(),
  }
}

/** Numeric segments in order, a shorter list first where the rest is equal. */
const compareSegments = (a: number[], b: number[]) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0)
    if (d) return d
  }
  return a.length - b.length
}

const firearms: Discipline['firearm'][] = ['pistol', 'rifle', undefined]

/**
 * Disciplines, the user's own first, by federation, then the federation's own code: the first of several codes, numeric
 * segments in numeric order (`1.9` before `1.10`), a text prefix before its number (DSU, BDMP,
 * VdRBw: `LDG 2`, `G-H 6`), the BDS group codes padded (`73xx` after `4110`). A discipline without
 * a number follows the numbered ones. Ties by firearm, pistols first, then distance, then name.
 */
export function compareDisciplines(a: DisciplineKey, b: DisciplineKey): number {
  const byOwner = Number(isOwnDiscipline(b)) - Number(isOwnDiscipline(a))
  if (byOwner) return byOwner
  const byFederation = compareNames(a.federation, b.federation)
  if (byFederation) return byFederation
  if (!a.number !== !b.number) return a.number ? -1 : 1
  const byCode = a.number && b.number ? compareCodes(a.number, b.number) : 0
  const byFirearm = firearms.indexOf(a.firearm) - firearms.indexOf(b.firearm)
  return byCode || byFirearm || a.distance.value - b.distance.value || compareNames(a.name, b.name)
}

/** Two codes of one federation: text prefix, numeric segments, then the rest. */
function compareCodes(a: string, b: string): number {
  const x = codeParts(a)
  const y = codeParts(b)
  return compareNames(x.prefix, y.prefix) || compareSegments(x.segments, y.segments) || compareNames(x.rest, y.rest)
}

/** The code a BDS face name ends with (`(Z18)`). */
const faceCode = (name: string) => /\(Z(\d+)\)$/.exec(name)?.[1]

/**
 * Target faces, the user's own first, by federation id, then the code the federation prints in the name (BDS: `(Z4)`
 * before `(Z18)`; faces with a code come first), then name.
 */
export function compareTargetFaces(
  a: Pick<TargetFace, 'federation' | 'name'>,
  b: Pick<TargetFace, 'federation' | 'name'>,
): number {
  const x = faceCode(a.name)
  const y = faceCode(b.name)
  const byOwner = Number(isOwnFace(b)) - Number(isOwnFace(a))
  return byOwner || compareNames(a.federation, b.federation) || compareFaceCodes(x, y) || compareNames(a.name, b.name)
}

/** Faces with a code before faces without, codes in numeric order. */
function compareFaceCodes(x: string | undefined, y: string | undefined): number {
  if (x === undefined) return y === undefined ? 0 : 1
  if (y === undefined) return -1
  return Number(x) - Number(y)
}
