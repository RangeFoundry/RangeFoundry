import {
  decimalMark,
  formatNumber,
  formatQuantity,
  plainNumber,
  type Quantity,
  type UnitSystem,
} from '@rangefoundry/locale-format'
import {
  countedShots,
  type DisciplineResult,
  type GroupStats,
  isMeasured,
  type Score,
  type ShotScore,
  type StageResult,
} from '@rangefoundry/session-stats'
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

/** `d` for the size of a group: inches to 3 decimals, as holes cannot be measured finer; with `measured` shots one decimal less, 0.1 mm or 0.01 in, as a photo gives no more. */
export const forSizes = (d: Display, measured = false): Display => ({
  ...d,
  units: {
    ...d.units,
    length: { ...d.units.length, decimals: Math.min(3, d.units.length.decimals) - (measured ? 1 : 0) },
  },
})

/** `d` for the place `p` of a shot: a typed one as it was typed. */
export const forPlace = (d: Display, p: { x: number; y: number }): Display => (isMeasured(p) ? forSizes(d, true) : d)

/** `text`, a value that counts from places some of which are `estimated`: "≈ 6.1 mm". */
export const aboutText = (text: string, estimated: number | boolean | undefined): string =>
  estimated ? `≈\u202f${text}` : text

/** `text` with each unit beside its number and each dot beside what it follows, where the line breaks. */
export const unbroken = (text: string): string => text.replaceAll(/(?<=\d) (?=\p{L})| (?=·)/gu, '\u00a0')

/** `name` with a length in it beside its unit; its other words may break, as names are long. */
export const unbrokenName = (name: string): string =>
  name.replaceAll(/(?<=\d) (?=(?:mm?|cm|yd|ft)(?!\p{L}))/gu, '\u00a0')

/** What parts a name from what is said of it: in French with a space before it. */
export const colon = ({ language }: Pick<Translate, 'language'>): string => (language === 'fr' ? '\u00a0: ' : ': ')

/** The text of a change with its sign: "+1.20", "−0.50", "0.00". */
export const signed = (text: string): string =>
  text.startsWith('−') || /^0(?:[.,]0*)?$/.test(text) ? text : `+${text}`

/** That the shots of a group are sighting shots, where none of them counts: "0 shots" would read as if they were lost. */
export const onlySighters = (stats: GroupStats | undefined, t: Translate): string | undefined =>
  stats && stats.sighterCount > 0 && countedShots(stats) === 0
    ? t('stat.sighters', { n: stats.sighterCount })
    : undefined

/** A bull of a sheet in words: "bull 3", "sighting bull 1". */
export const bullName = ({ number, sighter }: { number: number; sighter: boolean }, t: Translate): string =>
  t(sighter ? 'bull.sighting' : 'bull.scoring', { n: number })

/** Degrees with at most one decimal: "40°", "56.3°". */
export const shownAngle = (degrees: number, language: string): string =>
  `${plainNumber(Number(degrees.toFixed(1)), language)}°`.replace('-', '−')

/** Where a point is from the centre, in words: "4.00 mm right, 6.00 mm high". */
export function shownPlace(p: { x: number; y: number }, display: Display, t: Translate): string {
  const d = forPlace(display, p)
  const side = t(p.x < 0 ? 'place.left' : 'place.right', { length: shown('length', d, Math.abs(p.x)) })
  return `${side}, ${t(p.y < 0 ? 'place.down' : 'place.up', { length: shown('length', d, Math.abs(p.y)) })}`
}

/** How far a group lies from its aim, in words, without a side that shows as nothing: "6.9 mm high, 2.1 mm left". */
export function shownOffset(
  q: 'length' | 'correction',
  d: Display,
  at: { x: number; y: number },
  t: Translate,
): string {
  const side = (x: number, less: 'place.down' | 'place.left', more: 'place.up' | 'place.right') => {
    const length = shown(q, d, Math.abs(x))
    return /[1-9]/.test(length) ? [t(x < 0 ? less : more, { length })] : []
  }
  const sides = [...side(at.y, 'place.down', 'place.up'), ...side(at.x, 'place.left', 'place.right')]
  return sides.join(', ') || shown(q, d, 0)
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

/** How a session scored in a discipline or a stage of it. */
type Counted = Pick<StageResult, 'score' | 'shots' | 'programme' | 'max' | 'waiting' | 'estimated'>

/** "372 of 400", or the sum alone where nothing says the most there can be, or targets still wait to count; nothing without a score. */
export function outOf({ score, max, waiting, estimated }: Counted, d: Display, t: Translate): string | undefined {
  if (!score) return undefined
  const counted = aboutText(scoreTexts(score, d).counted, score.countsTenths && estimated)
  return max === undefined || waiting > 0
    ? counted
    : t('score.outOf', { score: counted, max: scoreText(max, d, score.countsTenths) })
}

/** "15 of 40 shots", where the programme says how many and no target waits to count. */
export const ofProgramme = ({ shots, programme, waiting }: Counted, t: Translate): string | undefined =>
  programme === undefined || waiting > 0 ? undefined : t('score.shotsOf', { n: shots, all: programme })

/** "Sum so far, from 4 of 8 targets", while targets of `result` wait to count. */
export const soFar = (
  { groups, waiting }: Pick<DisciplineResult, 'groups' | 'waiting'>,
  t: Translate,
): string | undefined =>
  waiting > 0 ? t('score.soFar', { n: groups.length, all: groups.length + waiting }) : undefined

/** `name`, the discipline of `result`, with its target face where `results` has several of that discipline, one for each choice of target; with its stage where they are on one face. */
export function resultName(
  name: string,
  result: DisciplineResult,
  results: readonly DisciplineResult[],
  faceName: ((id: string) => string | undefined) | undefined,
): string {
  const [stage] = result.stages
  const others = results.filter((r) => r !== result && r.disciplineId === result.disciplineId)
  if (!stage || others.length === 0) return name
  const isOneFace = others.some((r) => r.stages[0]?.faceId === stage.faceId)
  return [name, isOneFace ? stage.names.join(', ') : faceName?.(stage.faceId)].filter(Boolean).join(' · ')
}

/** Whether a shot is an inner ten: the best ring of some faces is a 5. */
export const isX = ({ value, innerTen }: ShotScore): boolean => innerTen && value === 10

/** A shot's score as its discipline counts it, with X for the inner ten and * for the inner ring of a face without a 10, and the tenths beside it where whole rings count. */
export function ringTexts(shot: ShotScore, countsTenths: boolean, d: Display): ReturnType<typeof scoreTexts> {
  const texts = scoreTexts({ rings: shot.value, tenths: shot.decimal, countsTenths }, d)
  const mark = isX(shot) ? '\u00a0X' : '\u00a0*'
  return { ...texts, counted: `${texts.counted}${shot.innerTen ? mark : ''}` }
}

/** Up to so many shots are written one by one. */
const mostListed = 10

/** How many shots scored a ring, with X the inner tens. */
export interface RingCount {
  name: string
  value: number
  x: boolean
  n: number
  /** So many of them have a hole on the target: the others missed it. */
  holes: number
}

/** How many of `shots` scored each ring, from the best to the worst that was hit, with those of the face's `rings` between them that none hit; last those that scored 0. `misses` of them have no hole. Nothing of so few that they are written one by one. */
export function ringCounts(
  shots: readonly ShotScore[],
  rings: readonly number[],
  d: Display,
  misses = 0,
): readonly RingCount[] | undefined {
  if (shots.length <= mostListed) return undefined
  const hit = shots.map((s) => s.value).filter((v) => v > 0)
  const [worst, best] = [Math.min(...hit), Math.max(...hit)]
  const between = [...new Set([...hit, ...rings.filter((v) => v > worst && v < best)])].toSorted((a, b) => b - a)
  const countOf = (value: number, x: boolean) => {
    const { length: n } = shots.filter((s) => s.value === value && isX(s) === x)
    const name = `${scoreText(value, d)}${x ? '\u00a0X' : ''}`
    return { name, value, x, n, holes: value === 0 ? n - misses : n }
  }
  const inner = shots.some(isX) ? [countOf(10, true)] : []
  const missed = countOf(0, false)
  return [...inner, ...between.map((v) => countOf(v, false)), ...(missed.n > 0 ? [missed] : [])]
}

/** What the shots of a score scored, the highest first, in one line: "10 · 9 · 9" of a few, "5×10 X · 9×10 · 18×9 · 1×0" of more, with X the inner tens; nothing of a single one, which is the score. */
export function tallyText(shots: readonly ShotScore[], countsTenths: boolean, d: Display): string | undefined {
  if (shots.length < 2) return undefined
  if (shots.length <= mostListed) return shots.map((s) => ringTexts(s, countsTenths, d).counted).join(' · ')
  return ringCounts(shots, [], d)
    ?.filter((ring) => ring.n > 0)
    .map(({ name, n }) => `${n}×${name}`)
    .join(' · ')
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
