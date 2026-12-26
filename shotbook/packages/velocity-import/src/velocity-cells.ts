/** Numbers, units and cells in the text of a chronograph export. */

export type VelocityUnit = 'm/s' | 'ft/s'
/** The mark a column writes its decimals with; the other one then groups thousands. */
export type DecimalMark = '.' | ','

/** The slowest and the fastest velocity taken for one. */
export const velocityRanges = { 'm/s': [30, 2000], 'ft/s': [100, 6500] } as const

/** Whether `x` is a likely velocity in `unit`; in either one while the unit is not known. */
export function isLikelyVelocity(x: number, unit?: VelocityUnit): boolean {
  const [low, high] = unit ? velocityRanges[unit] : [velocityRanges['m/s'][0], velocityRanges['ft/s'][1]]
  return x >= low && x <= high
}

const unitWord = String.raw`(?:fps|ft\/s(?:ec)?|mps|m\/s(?:ec)?)`
const wholeUnit = new RegExp(`^${unitWord}$`, 'i')
const endUnit = new RegExp(`${unitWord}$`, 'i')
/** A unit in brackets by itself, or after a comma, at the end of a heading: "Speed (fps)". */
const headingUnit = new RegExp(String.raw`(?:[(\[]\s*(${unitWord})\s*[)\]]|,\s*(${unitWord}))$`, 'i')

const unitOf = (word: string): VelocityUnit => (/^f/i.test(word) ? 'ft/s' : 'm/s')

/** The blanks between a number and its unit, at the end of a word: those in "812 m/s". */
export const blanksBeforeUnit: RegExp = new RegExp(String.raw`(?<=\d)[^\S\n]+(?=${unitWord}(?:[\s;,]|$))`, 'gi')

/** The unit in a cell that is a unit and nothing else. */
export const unitCell = (cell = ''): VelocityUnit | undefined => (wholeUnit.test(cell) ? unitOf(cell) : undefined)

/** `cell` without a unit at its end. */
const withoutUnit = (cell: string): string => cell.replace(endUnit, '').trimEnd()

/** The unit after the number in `cell`: "812 m/s". */
export function unitAfterNumber(cell: string): VelocityUnit | undefined {
  const word = endUnit.exec(cell)?.[0]
  return word !== undefined && isNumber(cell) ? unitOf(word) : undefined
}

const speedWord =
  /speed|velocity|velocidad|velocit|vitesse|geschw|prędkość|rychlost|hastighet|\btempo\b|\bvel\b|^(?:v0|vo|mv)\b|^v(?= ?[([])/i
const derived =
  /[Δ∆]|\b(?:delta|avg|average|mean|min|max|high|low|sd|es|dev|std|spread|diff|wind|media)\b|durchschnitt|mittel|abweich|średni|maksym|odchyl|průměr|odchylk|medel|avvik|moyen|promedio/i

/** Brackets with a unit of something else: energy, voltage, time or weight. */
const otherUnit = /[([] ?(?:k?j|joules?|ft[ .·⋅-]?lbf?s?|m?v|[mµ]?s|gr?) ?[)\]]$/i

/** Whether a heading names a measured speed: not an average, a difference or the wind, nor a value in another unit. */
export const isSpeedHeading = (heading: string): boolean =>
  speedWord.test(heading) && !derived.test(heading) && !otherUnit.test(heading)
/** Which of `heads` is the speed: the one that names it, else, beside one for the shot number, one that is only a unit; -1 for none. */
export function speedAt(heads: readonly string[]): number {
  const named = heads.findIndex(isSpeedHeading)
  return named < 0 && heads.some(isShotHeading) ? heads.findIndex((h) => unitCell(h) !== undefined) : named
}
/** Whether a heading names a value worked out from others, or the wind. */
export const isDerivedHeading = (heading: string): boolean => derived.test(heading)
/** The count of the shots of a string, by name; dots and colons are left out. */
const countLabel = /^(?:(?:(?:total )?number of )?shots|count|schusszahl|schüsse|anzahl(?: (?:der )?schüsse)?)$/i
const speedName = '(?: (?:speed|vel|velocity|geschwindigkeit))?'
/** The name of a statistic, without dots and colons: no shot has it as its note. */
const statisticLabel = new RegExp(
  `^(?:avg|average|mean|median|s-?d|es|(?:std|standard) ?dev(?:iation)?|(?:extreme )?spread|ø|mittel(?:wert)?|durchschnitt|(?:std|standard)-?abw(?:eichung)?|streuung|spannweite)${speedName}$`,
  'i',
)
/** The name of the fastest or slowest shot, which may also be its note: the whole cell, as a load may be called "Max load". */
const extremeLabel = new RegExp(
  `^(?:(?:min|max)(?:imum)?|high(?:est)?|low(?:est)?|slowest|fastest|(?:höchst|niedrigst|gr(?:ö|oe)(?:ß|ss)t|kleinst|schnellst|langsamst)e[rs]?)${speedName}$`,
  'i',
)

const named = (label: RegExp, cell = '') => label.test(cell.replaceAll(/[.:]/g, ''))

/** Whether `cell` names a statistic, such as an average or a spread. */
export const isStatistic = (cell: string): boolean => named(statisticLabel, cell)
const isSummaryLabel = (cell = '') => isStatistic(cell) || named(extremeLabel, cell)

/** What a line of names, each followed by its number, may be: `summary` for sure, `counted` when the count of the shots stands first ("Shots,3,Avg,2805"), one by its last name, which may also be the note of a shot, or any other. */
export type NamedNumbers = 'summary' | 'counted' | 'summaryOrNote' | 'other'

const numberOf = (cell = '') => numberIn(cell, '.') ?? numberIn(cell, ',') ?? 0

/** Whether `filled` are values worked out from one string, and not a shot with a note: "Min,330,Max,335", but not "Max,2,high,2810", where the first number is less than half the last. */
const allOfSummary = (filled: readonly string[]) =>
  filled.length > 2 &&
  isSummaryLabel(filled[0]) &&
  isLikelyVelocity(numberOf(filled[1])) &&
  numberOf(filled[1]) * 2 > numberOf(filled.at(-1))

/** What `cells` are when they are names each followed by its number: "Min,2800,Max,2810", "Series,1,Shots:,2", "A,2,high,2810". */
export function namedNumbers(cells: readonly string[]): NamedNumbers | undefined {
  // most lines start with a number: a look at the first cell is enough
  if (isNumber(cells[0] ?? '')) return undefined
  const filled = cells.filter((c) => c !== '' && !unitCell(c))
  if (filled.length % 2 === 1 || !filled.every((c, i) => isNumber(c) === (i % 2 === 1))) return undefined
  const last = filled.at(-2)
  if (named(countLabel, last) || (isSummaryLabel(last) && allOfSummary(filled))) return 'summary'
  if (!isSummaryLabel(last)) return 'other'
  return named(countLabel, filled[0]) ? 'counted' : 'summaryOrNote'
}

/** Whether `cell` is the name of a summary, or of the count of the shots. */
export const isSummaryName = (cell: string): boolean => isSummaryLabel(cell) || named(countLabel, cell)

const shotWord =
  /^(?:(?:shot|schuss|lfd\.?)?[ -]?(?:#|no\.?|nr\.?|id|number|nummer)|shot|schuss|index|tir|tiro|strzał|výstřel|skott)$/i
/** Words for a shot that may also name a string of them. */
const roundWord = /^(?:round|rd\.?)(?: ?(?:#|no\.?|number))?$/i

/** Whether a heading names the number of the shot. */
export const isShotHeading = (heading: string): boolean => shotWord.test(heading) || roundWord.test(heading)
/** Which of `heads` is the number of the shot; -1 for none. `sure` leaves out the words that may name a string. */
export function shotAt(heads: readonly string[], sure = false): number {
  const at = heads.findIndex((h) => shotWord.test(h))
  return at < 0 && !sure ? heads.findIndex((h) => roundWord.test(h)) : at
}

/** The unit a heading gives its column: alone, in brackets by itself, after a comma, or right after a word for speed. */
export function unitInHeading(heading: string): VelocityUnit | undefined {
  const bare = headingUnit.exec(heading)
  const word = bare?.[1] ?? bare?.[2]
  if (word !== undefined) return unitOf(word)
  const [before = '', last = '', more] = heading.split(/\s+/)
  return unitCell(heading) ?? (more === undefined && isSpeedHeading(before) ? unitCell(last) : undefined)
}

/** A shot from a barrel at rest, in the words of exports and of this app; a clean bore is something else. */
const coldBoreWord =
  /^(?:cold[ -]?bore(?: shot)?|erstschuss|kaltschuss|studená hlaveň|cañón frío|canon froid|canna fredda|zimna lufa|kall pipa)$/i

/** Whether a heading stands above marks of cold bore shots. */
export const isColdBoreHeading = (heading: string): boolean => coldBoreWord.test(heading)

/** Whether a cell below such a heading marks its shot. */
export const isMarked = (cell: string): boolean => !/^(?:|-|0|n|no|false|falsch|nein|non|nej|ne|nie)$/i.test(cell)

const patterns = {
  '.': /^(?:\d+|[1-9]\d{0,2}(?:[,'’ ]\d{3})+)(?:\.\d+)?$/,
  ',': /^(?:\d+|[1-9]\d{0,2}(?:[.'’ ]\d{3})+)(?:,\d+)?$/,
}

/** `cell`, with or without a unit, as a number with `mark` before its decimals; undefined when it is none. */
export function numberIn(cell: string, mark: DecimalMark): number | undefined {
  const text = withoutUnit(cell)
  if (!patterns[mark].test(text)) return undefined
  const digits = text.replaceAll(mark === '.' ? /[,'’ ]/g : /[.'’ ]/g, '')
  return Number(digits.replace(',', '.'))
}

export const isNumber = (cell: string): boolean =>
  numberIn(cell, '.') !== undefined || numberIn(cell, ',') !== undefined
export const looksLikeVelocity = (cell: string): boolean =>
  isLikelyVelocity(numberIn(cell, '.') ?? 0) || isLikelyVelocity(numberIn(cell, ',') ?? 0)

/** One line of the text; a quoted cell may hold line breaks. */
export interface TextRecord {
  raw: string
  /** Without quotes and outer spaces. */
  cells: string[]
  /** Which cells were in quotes. */
  quoted: boolean[]
}

/** The longest quoted cell; a longer one has lost its closing quote. */
const maxQuoted = 2000

/** The records of `text`, parted by `separator`. A quote that is not closed right before a separator or a line end is a plain character, so it takes no other line with it. */
export function recordsOf(text: string, separator: string): TextRecord[] {
  const end = String.raw`\n${separator}`
  const inQuotes = new RegExp(` *"((?:[^"]|""){0,${maxQuoted}})" *(?=[${end}]|$)`, 'y')
  const plain = new RegExp(`[^${end}]*`, 'y')
  /** The cell that starts at `from`, and where it ends. */
  const cellAt = (from: number) => {
    inQuotes.lastIndex = from
    const [found, inside = ''] = inQuotes.exec(text) ?? []
    if (found !== undefined) return { cell: inside.replaceAll('""', '"').trim(), to: from + found.length, marks: true }
    plain.lastIndex = from
    const [cell = ''] = plain.exec(text) ?? []
    return { cell: cell.trim(), to: from + cell.length, marks: false }
  }
  const records: TextRecord[] = []
  let cells: string[] = []
  let quoted: boolean[] = []
  let start = 0
  for (let at = 0; at <= text.length; at++) {
    const { cell, to, marks } = cellAt(at)
    cells.push(cell)
    quoted.push(marks)
    at = to
    if (at < text.length && text[at] !== '\n') continue
    records.push({ raw: text.slice(start, at), cells, quoted })
    cells = []
    quoted = []
    start = at + 1
  }
  return records
}

/** `line` with each quoted part as one quote mark, so that what is inside parts nothing. */
export const masked = (line: string): string => line.replaceAll(/"[^"]*"/g, '"')

/** What a comma, or a space, does in lines such as "1,812": part a shot number from its velocity, or belong to one number. */
export type GapUse = 'cells' | 'number'

export interface Gap {
  separator: string
  /** What it does; undefined when the lines can be read both ways. */
  use: GapUse | undefined
  /** A line that has it. */
  example: string
}

const maxShotNumber = 500

/** The last line that looks like headings parted by commas, one of them for speed; not "Velocity, fps". */
function headsOf(lines: readonly string[]): string[] | undefined {
  const all = lines.filter((l) => !/^\d/.test(l)).map((l) => l.split(',').map((c) => c.trim()))
  return all.findLast(
    (cells) => cells.length > (unitCell(cells.at(-1)) && !cells.some(isShotHeading) ? 2 : 1) && speedAt(cells) >= 0,
  )
}

/** The two readings of a line: one number, and a shot number before a velocity. */
function readingsOf(line: string) {
  const text = withoutUnit(line)
  const [, shot = '', separator = '', rest = ''] = /^(\d{1,3})([, ]) *(\S.*)?$/.exec(text) ?? []
  return {
    line,
    shot,
    separator,
    asNumber: looksLikeVelocity(text) && !/,\d{4,}$/.test(text),
    asCells: Number(shot) >= 1 && Number(shot) <= maxShotNumber && !rest.startsWith('0') && looksLikeVelocity(rest),
  }
}

type Readings = ReturnType<typeof readingsOf>

/** What `separator` does in the lines that are `known`; `repeats` when a number before it does. */
function useOf(known: readonly Readings[], repeats: boolean): GapUse | undefined {
  if (!known.some((l) => l.asNumber)) return 'cells'
  if (!known.some((l) => l.asCells)) return 'number'
  const onlyNumber = repeats || known.some((l) => l.separator !== '' && !l.asCells)
  const onlyCells = known.some((l) => !l.asNumber)
  if (onlyNumber === onlyCells) return undefined
  return onlyNumber ? 'number' : 'cells'
}

/** What a comma does below `head`, the first of several headings; undefined when it may be a title: "Load A, velocity". */
function useBelow(head: string, known: readonly Readings[], repeats: boolean): GapUse | undefined {
  if (isSpeedHeading(head) || (isShotHeading(head) && !repeats)) return 'cells'
  const both = known.some((l) => l.asNumber) && known.some((l) => l.separator === ',' && l.asCells)
  return both ? undefined : 'cells'
}

/** What the comma or space in `lines` does; undefined when most lines are neither one number nor a shot and its velocity. */
export function gapOf(lines: readonly string[]): Gap | undefined {
  const all = lines.filter((l) => /^\d/.test(l)).map(readingsOf)
  const known = all.filter((l) => l.asNumber || l.asCells)
  if (known.length === 0 || known.length * 2 < all.length) return undefined
  const { separator = ',', line: example = '' } = known.find((l) => l.separator !== '') ?? {}
  // shot numbers do not repeat from line to line, the thousands of velocities do
  const repeats = all.some((l, i) => l.separator !== '' && l.shot === all[i - 1]?.shot)
  const [head] = headsOf(lines) ?? []
  if (head !== undefined) return { separator: ',', use: useBelow(head, known, repeats), example }
  return { separator, use: useOf(known, repeats), example }
}

/** Whether `a` and `b`, with the comma between them, may be one number that is a possible velocity: "2" and "812 fps", "2.812" and "4". */
const joins = (a: string, b: string) => /^\d{1,3}(?!\d)/.test(b) && looksLikeVelocity(`${a},${b}`)

const plain = (text: string) => Number.parseFloat(text.replaceAll(',', ''))
const spread = (numbers: readonly number[]) => Math.max(...numbers) - Math.min(...numbers)

/** Whether column `shots` holds shot numbers and not the thousands of the column after it: joined, they lie further apart. */
export function areShots(rows: readonly TextRecord[], shots: number): boolean {
  const pairs = rows.flatMap(({ cells }) => {
    const [shot = '', velocity = ''] = cells.slice(shots, shots + 2)
    return looksLikeVelocity(velocity) ? [[shot, velocity] as const] : []
  })
  return spread(pairs.map(([, b]) => plain(b))) < spread(pairs.map(([a, b]) => plain(a + b)))
}

/** Whether a comma that parts two cells of `rows` may be inside a number. `shots` is the column that holds shot numbers for sure. */
export function isTorn(rows: readonly TextRecord[], shots: number | undefined): boolean {
  return rows.some(({ cells, quoted }) =>
    cells.some((b, i) => i > 0 && i - 1 !== shots && !quoted[i] && !quoted[i - 1] && joins(cells[i - 1] ?? '', b)),
  )
}
