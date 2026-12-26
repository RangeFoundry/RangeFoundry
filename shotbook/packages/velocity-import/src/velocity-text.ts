/** Reads velocities from the text of a chronograph export or a pasted column, by its layout alone: separators, shot numbers and units, no device names. A column, unit or mark is suggested only where the text states it; all else is left open for the user to choose. */
import { message } from '@rangefoundry/shotbook-texts'
import { VelocityTextError } from './error.ts'
import {
  areShots,
  type DecimalMark,
  type GapUse,
  gapOf,
  isColdBoreHeading,
  isDerivedHeading,
  isLikelyVelocity,
  isMarked,
  isNumber,
  isShotHeading,
  isSpeedHeading,
  isStatistic,
  isSummaryName,
  isTorn,
  looksLikeVelocity,
  masked,
  namedNumbers,
  numberIn,
  recordsOf,
  shotAt,
  speedAt,
  type TextRecord,
  unitAfterNumber,
  unitCell,
  unitInHeading,
  type VelocityUnit,
} from './velocity-cells.ts'

export {
  type DecimalMark,
  type GapUse,
  isLikelyVelocity,
  type VelocityUnit,
  velocityRanges,
} from './velocity-cells.ts'

/** The largest file or pasted text read, in bytes: chronograph exports are a few KB. */
export const maxVelocityFileBytes: number = 1024 * 1024
/** The most lines read. */
export const maxVelocityLines = 5000
/** The most velocities one string may have. */
export const maxStringVelocities = 500
/** The longest line named whole in a message. */
const maxNamed = 80
/** The most columns looked at. */
const maxColumns = 100

/** One line of a string; it may have no reading. */
export interface VelocityRow {
  /** The shot number in the text, else the count from 1. */
  shot: string
  cells: readonly string[]
  /** The line as it stands in the text. */
  line: string
  /** It may be a summary and no shot: it holds the name of a statistic, or stands below a name that no line beside it has. Only the user can say. */
  doubtful?: true
  /** The text marks it as a cold bore shot. Only the user can confirm it. */
  coldBore?: true
}

/** A column that may hold the velocities. */
export interface VelocityColumn {
  index: number
  /** Its heading, where the text has one. */
  name?: string | undefined
  /** Where the text names one, and only one. */
  unit?: VelocityUnit | undefined
  /** The text names two units: one for the column and another for its cells, or two in its cells. */
  conflict?: 'heading' | 'cells' | undefined
}

/** The shots between two restarts of the shot number, or two lines of dashes. */
export interface VelocityString {
  /** The first text above it, such as a session name; empty without one. */
  name: string
  rows: readonly VelocityRow[]
  /** The columns with a likely velocity; `suggested` is the one the text names, or the only one. */
  columns: readonly VelocityColumn[]
  suggested?: number | undefined
}

export interface VelocityText {
  /** Empty while `question` has no answer. */
  strings: readonly VelocityString[]
  /** Every line that is in no string: headings, summaries. */
  leftOut: readonly string[]
  /** A line such as "1,812" that is one number or a shot and its velocity: for the user to say. */
  question?: string | undefined
}

type Cells = readonly string[]

const shotNumber = (cell = '') => (/^\d{1,4}$/.test(cell) ? Number(cell) : undefined)

/** Whether `cells` has a shot number in `column` and a velocity after it. */
const isShot = (cells: Cells, column: number) =>
  shotNumber(cells[column]) !== undefined && cells.slice(column + 1).some(looksLikeVelocity)

/** Whether `numbers` go up from a small one, as shot numbers do, or start again. */
function countsUp(numbers: readonly number[]): boolean {
  const steps = numbers.slice(1).map((n, i) => n - (numbers[i] ?? 0))
  const ups = steps.filter((s) => s > 0)
  return (
    (numbers[0] ?? 0) <= 20 &&
    numbers.every((n, i) => i === 0 || (steps[i - 1] ?? 0) > 0 || n <= 20) &&
    (steps.length === 0 || ups.length * 2 >= steps.length)
  )
}

/** The column of the shot numbers: the one a heading names, else the first or the second when it counts up or down. */
function shotColumn(records: readonly Cells[], heads: Cells | undefined): number | undefined {
  const named = shotAt(heads ?? [], true)
  if (named >= 0 && records.some((r) => isShot(r, named))) return named
  return [shotAt(heads ?? []), 0, 1].find((column) => {
    // the second one only after a name
    const rows = records.filter((r) => isShot(r, column) && !(column === 1 && isNumber(r[0] ?? '')))
    const numbers = rows.map((r) => shotNumber(r[column]) ?? 0)
    return numbers.length > 0 && (countsUp(numbers) || countsUp(numbers.toReversed()))
  })
}

/** Without shot numbers: a line of numbers and nothing else, one of them a velocity. */
const isBareNumbers = (cells: Cells) =>
  cells.some(looksLikeVelocity) && cells.every((c) => c === '' || /^[-−+\d]/.test(c) || unitCell(c) !== undefined)

/** Whether `cells` are headings, one for the shot number and one for the speed. */
const isShotsHead = (cells: Cells) => !cells.some(isNumber) && cells.some(isShotHeading) && speedAt(cells) >= 0

/** Whether `cells` can be the headings of rows at least `width` cells wide; fewer only with one for the shot number, as "Load A, velocity" is a title. */
const isHead = (cells: Cells, width: number) =>
  !cells.some(isNumber) &&
  (cells.length > 1
    ? cells.length >= width || isShotsHead(cells)
    : width === 1 && cells.some((c) => isSpeedHeading(c) || unitInHeading(c)))

/** The unit of a line such as "Units velocity;m/s": a name for speed, a unit, and nothing else. */
function statedUnit(cells: Cells): VelocityUnit | undefined {
  const [label = '', unit, more] = cells.filter(Boolean)
  return more === undefined && isSpeedHeading(label) ? unitCell(unit) : undefined
}

const onlyOne = <T>(items: readonly T[]): T | undefined => (items.length === 1 ? items[0] : undefined)

/** The unit the text gives the column at `index`, unless it names two. */
function unitsOf(
  rows: readonly VelocityRow[],
  index: number,
  head: string,
  stated: VelocityUnit | undefined,
): Pick<VelocityColumn, 'unit' | 'conflict'> {
  const inCells = new Set(
    rows.flatMap(({ cells }) => unitAfterNumber(cells[index] ?? '') ?? unitCell(cells[index + 1]) ?? []),
  )
  if (inCells.size > 1) return { conflict: 'cells' }
  const above = unitInHeading(head) ?? (head === '' || isSpeedHeading(head) ? stated : undefined)
  const units = new Set([...inCells, ...(above ? [above] : [])])
  return units.size > 1 ? { conflict: 'heading' } : { unit: [...units][0] }
}

/** The columns of `rows` with a likely velocity, named by `heads`, with the unit the text gives them. */
function columnsOf(
  rows: readonly VelocityRow[],
  heads: Cells,
  shots: number | undefined,
  stated: VelocityUnit | undefined,
): VelocityColumn[] {
  const width = Math.min(maxColumns, Math.max(...rows.map((r) => r.cells.length)))
  return Array.from({ length: width }, (_, index) => index)
    .filter((index) => index !== shots && rows.some((r) => looksLikeVelocity(r.cells[index] ?? '')))
    .map((index) => ({
      index,
      name: heads[index] || undefined,
      ...unitsOf(rows, index, heads[index] ?? '', stated),
    }))
}

/** The column the text states: the only one with a heading for speed; else, where no heading says so, the only one with a unit, or the only one. */
function suggestedOf(columns: readonly VelocityColumn[], heads: Cells): number | undefined {
  if (heads.some(isSpeedHeading)) return onlyOne(columns.filter((c) => isSpeedHeading(heads[c.index] ?? '')))?.index
  const withUnit = columns.filter((c) => (c.unit || c.conflict) && !isDerivedHeading(heads[c.index] ?? ''))
  if (withUnit.length > 0) return onlyOne(withUnit)?.index
  const only = onlyOne(columns)
  return only && !heads[only.index] ? only.index : undefined
}

/** `rows` with those marked in a column that `heads` name for cold bore shots. */
function withColdBore(rows: readonly VelocityRow[], heads: Cells): readonly VelocityRow[] {
  const column = heads.findIndex(isColdBoreHeading)
  return column < 0 ? rows : rows.map((r) => (isMarked(r.cells[column] ?? '') ? { ...r, coldBore: true } : r))
}

/** The rows of one string, and the lines above it that are in none, by their place in the text. */
interface Part {
  rows: number[]
  above: number[]
}

/** Parts the lines that are rows at each dash line, and where the shot number does not go on. */
function partsOf(
  records: readonly Cells[],
  isRow: (cells: Cells) => boolean,
  shots: number | undefined,
  dashesPart: boolean,
): Part[] {
  const numbers = records.map((r, i) => (shots === undefined ? i : (shotNumber(r[shots]) ?? 0)))
  const inRows = numbers.filter((_, i) => isRow(records[i] ?? []))
  const steps = inRows.slice(1).map((n, i) => n - (inRows[i] ?? 0))
  // the newest shot first
  const down = steps.filter((s) => s < 0).length * 2 > steps.length
  const goesOn = (from: number, to: number) => (down ? to < from : to > from)
  const parts: Part[] = []
  let above: number[] = []
  let last: number | undefined
  records.forEach((cells, i) => {
    const number = numbers[i] ?? 0
    if (dashesPart && /^-+$/.test(cells[0] ?? '')) {
      above = []
      last = undefined
    } else if (!isRow(cells)) above.push(i)
    else {
      if (last !== undefined && goesOn(last, number)) parts.at(-1)?.rows.push(i)
      else parts.push({ rows: [i], above })
      above = []
      last = number
    }
  })
  return parts
}

/** What is a row of `all`: with shot numbers in column `shots` also one of the same width without a velocity, a missed reading. */
function rowTest(all: readonly Cells[], shots: number | undefined): (cells: Cells) => boolean {
  if (shots === undefined) {
    // a number without a unit among others with one is a title, such as a charge
    const hasUnit = (cells: Cells) => cells.some((c) => unitAfterNumber(c) ?? unitCell(c))
    const withUnits = all.filter(isBareNumbers).some(hasUnit)
    return (cells) => isBareNumbers(cells) && (!withUnits || hasUnit(cells))
  }
  const width = all.find((c) => isShot(c, shots))?.length
  return (cells) => isShot(cells, shots) || (shotNumber(cells[shots]) !== undefined && cells.length === width)
}

/** Refuses `rows` whose commas may be inside a number. Headings decide it only when each cell of every row has one and one names the shot number. */
function refuseTorn(rows: readonly TextRecord[], heads: Cells, shots: number | undefined): void {
  if (heads.some(isShotHeading) && rows.every((r) => r.cells.length === heads.length)) return
  if (isTorn(rows, shots)) throw new VelocityTextError([message('import.torn')])
}

/** Refuses `records` where a line that is no row may be a shot: one of `unsure`, with shot numbers one of numbers only, without them one as wide as the rows with text beside a velocity. */
function refuseMixed(
  records: readonly TextRecord[],
  isRow: (cells: Cells) => boolean,
  shots: number | undefined,
  { summaries, unsure }: Summaries,
): void {
  const widths = new Set(records.filter((r) => isRow(r.cells)).map((r) => r.cells.length))
  const mayBeShot = (c: Cells) =>
    shots === undefined ? widths.has(c.length) && c.some(looksLikeVelocity) : c[shots] !== '' && isBareNumbers(c)
  const first = records.find(({ cells: c }) =>
    summaries.has(c)
      ? unsure.has(c) && (shots === undefined || isShot(c, shots))
      : c.length > 1 && !isRow(c) && mayBeShot(c),
  )
  if (!first) return
  const line = first.raw.trim()
  throw new VelocityTextError([
    message('import.mixedText', { line: line.length > maxNamed ? `${line.slice(0, maxNamed)}…` : line }),
  ])
}

/** Whether `cells` have a shot number and a velocity below the headings for them. */
const fitsHeads = (cells: Cells, heads: Cells) =>
  shotNumber(cells[shotAt(heads)]) !== undefined && looksLikeVelocity(cells[speedAt(heads)] ?? '')

/** What stands right before the shot number in `column`, such as a load. */
const nameBefore = (cells: Cells, column: number) => (cells.slice(0, column).findLast(Boolean) ?? '').toLowerCase()

/** The names before the shot number in `column` that two lines one after the other have, with a number and the next: they name loads, not summaries. */
function loadsIn(all: readonly Cells[], column: number): Set<string> {
  const lines = all.map((c) => ({ name: nameBefore(c, column), shot: shotNumber(c[column]) }))
  const goesOn = lines.filter(({ name, shot }, i) => {
    const last = lines[i - 1]
    return last?.name === name && shot !== undefined && last.shot !== undefined && Math.abs(last.shot - shot) === 1
  })
  return new Set(goesOn.map((l) => l.name))
}

/** The rows of `all` that may be summaries below the shots: by the name of a statistic after the shot number in `column`, or by the name before it, when that is no load. */
function doubtfulRows(all: readonly Cells[], isRow: (cells: Cells) => boolean, column: number | undefined): Set<Cells> {
  if (column === undefined) return new Set()
  const rows = all.filter(isRow)
  const statistics = rows.filter((c) => c.slice(column + 1).some(isStatistic))
  return new Set([...statistics, ...(column > 0 && rows.length > 1 ? unnamedRows(all, isRow, column) : [])])
}

/** The rows of `all` whose name before the shot number in `column` is no load. The row right below its headings is a shot. */
function unnamedRows(all: readonly Cells[], isRow: (cells: Cells) => boolean, column: number): Cells[] {
  const loads = loadsIn(all, column)
  const same = Map.groupBy(all.filter(isRow), (c) => nameBefore(c, column))
  // where no name goes on, those with a digit, such as "S1" and "S2", number the shots
  const standsOut = (name: string) =>
    loads.size > 0 || isSummaryName(name) || (same.get(name)?.length === 1 && !/\d/.test(name))
  return all.filter((cells, i) => {
    const name = nameBefore(cells, column)
    return isRow(cells) && /^\D/.test(name) && !loads.has(name) && !isShotsHead(all[i - 1] ?? []) && standsOut(name)
  })
}

interface Summaries {
  /** The lines that are summaries and no shots. */
  summaries: Set<Cells>
  /** Those of them that may be shots with a note, as no headings tell. */
  unsure: Set<Cells>
}

/** The summaries of `all`. A shot may have a note such as "high": it is one where it fits the headings. */
function summariesOf(all: readonly Cells[]): Summaries {
  const heads = all.filter(isShotsHead)
  const lastHead = all.findLastIndex(isShotsHead)
  const column = heads[0] ? shotAt(heads[0]) : 1
  const loads = loadsIn(all, column)
  const isLoad = (cells: Cells) => loads.has(nameBefore(cells, column))
  const summaries = new Set<Cells>()
  const unsure: Cells[] = []
  all.forEach((cells, i) => {
    const kind = namedNumbers(cells)
    // with other names, it is a summary where the headings of the shots are still to come
    if (kind === undefined || (kind === 'other' && i > lastHead)) return
    const sure = kind === 'summary' || (kind === 'counted' && !isLoad(cells))
    if (!sure && heads.some((h) => fitsHeads(cells, h))) return
    summaries.add(cells)
    if (!sure && kind !== 'other') unsure.push(cells)
  })
  // the columns with velocities in the shots that no headings tell apart
  const others = all.filter((c) => !summaries.has(c) && !heads.some((h) => fitsHeads(c, h)))
  const columns = new Set(others.flatMap((c) => c.flatMap((cell, i) => (looksLikeVelocity(cell) ? [i] : []))))
  const inColumn = (c: Cells) => c.some((cell, i) => columns.has(i) && looksLikeVelocity(cell))
  return { summaries, unsure: new Set(unsure.filter(inColumn)) }
}

/** The strings of `records`, and which records they take. */
function stringsOf(
  records: readonly TextRecord[],
  separator: string,
  shotsFirst: boolean,
): { strings: VelocityString[]; taken: Set<number> } {
  const all = records.map((r) => r.cells)
  const cellsAt = (i: number | undefined): Cells => (i === undefined ? [] : (all[i] ?? []))
  const table = all.find((c) => c.length > 1 && !c.some(isNumber) && speedAt(c) >= 0 && !statedUnit(c))
  const found = summariesOf(all)
  const mayBeShots = all.filter((c) => !found.summaries.has(c))
  const shots = shotsFirst ? 0 : shotColumn(mayBeShots, table)
  const isShotRow = rowTest(mayBeShots, shots)
  const isRow = (cells: Cells) => !found.summaries.has(cells) && isShotRow(cells)
  // the user says so, or else the numbers, unless the headings name no shot number
  const unnamed = table && !table.some(isShotHeading)
  const inRows = records.filter((r) => isRow(r.cells))
  const counted = shots !== undefined && !unnamed && areShots(inRows, shots)
  const apart = shotsFirst || counted ? shots : undefined
  refuseMixed(records, isRow, shots, found)
  const doubtful = doubtfulRows(all, isRow, shots)
  if (separator === ',') {
    // a line whose number is torn may not look like a row
    const numbered = (cells: Cells) => shots === undefined || shotNumber(cells[shots]) !== undefined
    const others = records.filter(({ cells }) => !isRow(cells) && numbered(cells))
    refuseTorn(others, [], apart)
  }
  const taken = new Set<number>()
  // the heads and the unit of a file stand once, above its first string
  let heads: Cells = []
  let stated: VelocityUnit | undefined
  const strings = partsOf(all, isRow, shots, separator !== '').flatMap(({ rows: lines, above }): VelocityString[] => {
    const rows = lines.map((i, n) => ({
      shot: String(shots === undefined ? n + 1 : shotNumber(cellsAt(i)[shots])),
      cells: cellsAt(i),
      line: records[i]?.raw ?? '',
      ...(doubtful.has(cellsAt(i)) && { doubtful: true as const }),
    }))
    const narrowest = Math.min(...rows.map((r) => r.cells.length))
    // what stands above the line with the unit is a title
    const units = above.findLastIndex((i) => statedUnit(cellsAt(i)))
    const head = above.slice(units + 1).findLast((i) => isHead(cellsAt(i), narrowest))
    if (head !== undefined) heads = cellsAt(head)
    stated = statedUnit(cellsAt(above[units])) ?? stated
    const own = lines.flatMap((i) => records[i] ?? [])
    if (separator === ',') refuseTorn(own, heads, apart)
    const columns = columnsOf(rows, heads, shots, stated)
    if (columns.length === 0) return []
    for (const i of lines) taken.add(i)
    // a name of its own stands before the shot number
    const named = shots === 1 ? cellsAt(lines[0]).slice(0, 1) : cellsAt(above.find((i) => i !== head))
    const marked = withColdBore(rows, heads)
    return [{ name: named.filter(Boolean).join(' '), rows: marked, columns, suggested: suggestedOf(columns, heads) }]
  })
  return { strings, taken }
}

/** What parts the cells of a text: undefined where only the user can say, about the line in `question`. */
interface Separation {
  separator: string | undefined
  question?: string | undefined
}

/** What parts the cells of `lines`; `use` is the user's answer where they can be read two ways. */
function separatorOf(lines: readonly string[], use: GapUse | undefined): Separation {
  const bare = lines.map(masked)
  const numbers = bare.filter((l) => /^\s*\d/.test(l))
  const most = numbers.length > 0 ? numbers : bare
  const separator = [';', '\t'].find((s) => most.filter((l) => l.includes(s)).length * 2 >= most.length)
  const gap = separator === undefined ? gapOf(bare.map((l) => l.trim())) : undefined
  if (!gap) return { separator: separator ?? ',' }
  const by = { cells: gap.separator, number: '' }
  if (gap.use) return { separator: by[gap.use] }
  return { separator: use && by[use], question: gap.example }
}

/** `text` without stray characters, and its first line when that only names the separator to a spreadsheet program. */
function cleaned(text: string): { first: string; stated: string | undefined; body: string } {
  // some exports hold a byte-order mark in the middle, or a NUL after each letter
  const clean = text
    .replaceAll(/[\uFEFF\0]/g, '')
    .replaceAll(/\r\n?/g, '\n')
    .replaceAll(/[\u00A0\u202F]/g, ' ')
  const [first = '', stated] = /^sep=(.).*(?:\n|$)/i.exec(clean) ?? []
  return { first, stated, body: clean.slice(first.length) }
}

const hasText = (line: string) => /[^\s,;]/.test(line)

/** The lines of a cleaned text that hold something; refuses more than a chronograph writes. */
function linesOf(body: string): string[] {
  const lines = body.split('\n').filter(hasText)
  if (lines.length > maxVelocityLines)
    throw new VelocityTextError([message('import.tooManyLines', { limit: maxVelocityLines })])
  return lines
}

/** The most that one velocity in a row of them is larger than another; a shot number or a charge beside them is farther off. */
const maxRatio = 1.5

/** `word` parted at each comma before three digits, unless that groups the thousands: "812,815", but "1,812". */
const partsAtComma = (word: string): string[] =>
  isLikelyVelocity(numberIn(word, '.') ?? 0) ? [word] : word.split(/,(?=\d{3})/)

/** The velocities of `line` where it holds nothing else, "801 812 796 m/s", each with the unit that stands behind; undefined for any other line. */
function rowOf(line: string): string[] | undefined {
  const words = line.split(/[\s;]+|,(?=\s|$)/).filter(Boolean)
  const units = new Set(words.flatMap((w) => unitCell(w) ?? []))
  const cells = words.filter((w) => !unitCell(w)).flatMap(partsAtComma)
  const sizes = cells.map((c) => [numberIn(c, '.') ?? 0, numberIn(c, ',') ?? 0].find((x) => isLikelyVelocity(x)) ?? 0)
  const isRow = cells.length > 1 && units.size < 2 && Math.max(...sizes) <= maxRatio * Math.min(...sizes)
  return isRow ? cells.map((c) => [c, ...units].join(' ')) : undefined
}

/** One line that lists velocities, "801 812 796" or as in a sentence, "v0: 812 m/s, 815 m/s", as a line each; any other text as given. */
function oneEach(body: string): string {
  const line = body.trim().replace(/^[^:\n]*:\s*/, '')
  if (line.includes('\n')) return body
  const parts = line.split(/[,;] +/)
  const isSentence = parts.length > 1 && parts.every((p) => unitAfterNumber(p) && looksLikeVelocity(p))
  return (isSentence ? parts : rowOf(line))?.join('\n') ?? body
}

/** Finds the strings of velocities in `text`; throws a {@link VelocityTextError} when there is none, or too much. `use` answers the `question` of an earlier reading. */
export function readVelocityText(text: string, use?: GapUse): VelocityText {
  if (text.length > maxVelocityFileBytes) throw tooLarge()
  const { first, stated, body: given } = cleaned(text)
  const body = oneEach(given)
  const lines = linesOf(body)
  const { separator, question }: Separation = stated === undefined ? separatorOf(lines, use) : { separator: stated }
  if (separator === undefined) return { strings: [], leftOut: [], question }
  const records = recordsOf(body, separator).filter((r) => hasText(r.raw))
  const { strings, taken } = stringsOf(records, separator, question !== undefined && use === 'cells')
  if (strings.length === 0) throw new VelocityTextError([message('import.noneFound')])
  if (strings.some((s) => s.rows.length > maxStringVelocities))
    throw new VelocityTextError([message('import.tooMany', { limit: maxStringVelocities })])
  const leftOut = [first.trim(), ...records.map((r, i) => (taken.has(i) ? '' : r.raw))].filter(Boolean)
  return { strings, leftOut, question }
}

/** The velocities of one column, read with each decimal mark. */
export interface ColumnReading {
  /** In row order; undefined where the cell is no number with that mark. */
  values: Readonly<Record<DecimalMark, readonly (number | undefined)[]>>
  /** Both marks give the same numbers: there is nothing to choose. */
  same: boolean
  /** The only mark that makes every number a likely velocity; undefined when none does or lines disagree. */
  mark?: DecimalMark | undefined
}

/** Reads `column` of `rows`; `unit` is the one the text gives it. */
export function readColumn(rows: readonly VelocityRow[], column: number, unit?: VelocityUnit): ColumnReading {
  const read = (mark: DecimalMark) => rows.map((r) => numberIn(r.cells[column] ?? '', mark))
  const values = { '.': read('.'), ',': read(',') }
  const same = values['.'].every((x, i) => x === values[','][i])
  if (same) return { values, same, mark: '.' }
  // a cell without a number, or with 0, is a missed reading and says nothing about the mark
  const written = rows.flatMap((_, i) => (values['.'][i] || values[','][i] ? [i] : []))
  const fits = (['.', ','] as const).filter((m) => written.every((i) => isLikelyVelocity(values[m][i] ?? 0, unit)))
  return { values, same, mark: onlyOne(fits) }
}

const tooLarge = () => new VelocityTextError([message('import.tooLarge')])

/** Starts of files that are no text: a ZIP (such as XLSX), the older XLS, and FIT from its ninth byte. */
function isBinary(bytes: Uint8Array): boolean {
  const start = String.fromCharCode(...bytes.subarray(0, 12))
  return start.startsWith('PK\u0003\u0004') || start.startsWith('\u00D0\u00CF\u0011\u00E0') || start.slice(8) === '.FIT'
}

function decoded(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // an older spreadsheet
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** The text of a picked file; throws a {@link VelocityTextError} for one that is too large or too long, or a spreadsheet or FIT file. */
export async function openVelocityFile(file: Blob): Promise<string> {
  if (file.size > maxVelocityFileBytes) throw tooLarge()
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (isBinary(bytes)) throw new VelocityTextError([message('import.binary')])
  const text = decoded(bytes)
  // here too: so many lines are slow to show in a text field
  linesOf(cleaned(text).body)
  return text
}
