import { expect, it } from 'vitest'
import {
  type DecimalMark,
  isLikelyVelocity,
  readColumn,
  readVelocityText,
  VelocityTextError,
  type VelocityUnit,
} from '../src/index.ts'

/** Random numbers that are the same in every run. */
function randomOf(seed: number) {
  let state = seed
  const next = () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
    return state / 2 ** 32
  }
  const between = (low: number, high: number) => low + Math.floor(next() * (high - low + 1))
  const pick = <T>(...items: readonly T[]) => items[between(0, items.length - 1)] as T
  return { between, pick, chance: (share: number) => next() < share }
}
type Random = ReturnType<typeof randomOf>

/** One way to write numbers: decimals, their mark, and what groups the thousands. */
function styleOf({ between, pick }: Random) {
  const mark = pick<DecimalMark>('.', ',')
  const decimals = between(0, 2)
  const group = pick('', '', mark === '.' ? ',' : '.', ' ', '’')
  return (x: number) => {
    const [whole = '', rest] = x.toFixed(decimals).split('.')
    const grouped = whole.replace(/(?<=^\d{1,3})(?=(?:\d{3})+$)/, group)
    return { text: rest === undefined ? grouped : `${grouped}${mark}${rest}`, value: Number(x.toFixed(decimals)) }
  }
}

/** The other columns, with their headings. */
function othersOf({ between, pick, chance }: Random, write: ReturnType<typeof styleOf>) {
  const kinds = [
    { head: 'KE (J)', cell: () => write(between(400, 5200)).text },
    { head: 'Power factor', cell: () => write(between(120, 450)).text },
    { head: 'Time', cell: () => `10:${between(10, 59)}` },
    { head: 'Note', cell: () => pick('', 'ok', 'flag moved') },
    { head: 'Δ AVG', cell: () => write(between(0, 12)).text },
  ]
  const some = () => kinds.filter(() => chance(0.2))
  return { before: some(), after: some() }
}

type Place = 'heading' | 'number' | 'cell' | 'line' | 'none'

/** The headings of a layout with its unit at `place`. */
function headsOf({ pick }: Random, place: Place, unit: string): string[] {
  const speed = pick('Velocity', 'Speed', 'V0')
  if (place === 'heading') return [pick(`${speed} (${unit})`, `${speed}, ${unit}`)]
  return place === 'cell' ? [speed, 'Unit'] : [speed]
}

/** The cells of one velocity with its unit at `place`. */
function cellsOf(text: string, place: Place, unit: string): string[] {
  if (place === 'number') return [`${text} ${unit}`]
  return place === 'cell' ? [text, unit] : [text]
}

/** Lines above the rows: a title, the unit, the headings. */
function aboveOf({ pick, chance }: Random, unitLine: string[], heads: string[], needed: boolean): string[] {
  const title = pick('Load A', '41.5', 'Load A, 41 gr', 'Load A, velocity', '2026-03-03')
  return [...(chance(0.3) ? [title] : []), ...unitLine, ...(needed || chance(0.5) ? heads : [])]
}

/** What parts the cells: sometimes with a space after the comma, or with quotes around a cell that holds one. */
function joinerOf({ chance }: Random, separator: string) {
  const gap = separator === ',' && chance(0.4) ? ' ' : ''
  const quotes = chance(0.3)
  return (cells: readonly string[]) =>
    cells.map((c) => (quotes && c.includes(separator) ? `"${c}"` : c)).join(separator + gap)
}

type UnitWords = Record<VelocityUnit, string>
const short: UnitWords = { 'm/s': 'm/s', 'ft/s': 'ft/s' }
const long: UnitWords = { 'm/s': 'm/sec', 'ft/s': 'ft/sec' }

/** A text with known velocities in a layout chosen by `random`, its unit written as in `words`. */
function layoutOf(random: Random, words: UnitWords) {
  const { between, pick, chance } = random
  const write = styleOf(random)
  const unit = pick('m/s', 'ft/s')
  const word = words[unit]
  const separator = pick(',', ',', ',', ';', '\t')
  const line = joinerOf(random, separator)
  const { before, after } = othersOf(random, write)
  const place = pick<Place>('heading', 'number', 'cell', 'line', 'none')
  const shots = chance(0.7)
  const from = pick(1, 1, 1, between(2, 60))
  const around = unit === 'm/s' ? between(80, 1150) : between(250, 3900)
  const known = Array.from({ length: between(1, 6) }, () => write(around + between(-900, 900) / 50))
  const rows = known.map(({ text }, i) => [
    ...(shots ? [String(from + i)] : []),
    ...before.map((o) => o.cell()),
    ...cellsOf(text, place, word),
    ...after.map((o) => o.cell()),
  ])
  const heads = [
    ...(shots ? [pick('#', 'Shot', 'Shot no.')] : []),
    ...before.map((o) => o.head),
    ...headsOf(random, place, word),
    ...after.map((o) => o.head),
  ]
  // without headings "812,41" is one number to any reader, not two columns
  const needed = place === 'heading' || (separator === ',' && !shots)
  const unitLine = place === 'line' ? [`Units velocity${separator}${word}`] : []
  const lines = [...aboveOf(random, unitLine, [line(heads)], needed), ...rows.map(line)]
  return { text: lines.join('\n'), unit, values: known.map((k) => k.value) }
}

/** What the add button would add without any choice by the user; undefined while it is off. */
function offeredOf(text: string) {
  try {
    const on = readVelocityText(text).strings.flatMap(({ rows, columns, suggested }) => {
      const { index = 0, unit } = columns.find((c) => c.index === suggested) ?? {}
      const { values, mark } = readColumn(rows, index, unit)
      return unit && mark ? [{ unit, values: values[mark].filter((x) => isLikelyVelocity(x ?? 0, unit)) }] : []
    })
    return on[0] && { unit: on[0].unit, values: on.flatMap((s) => s.values) }
  } catch (e) {
    if (!(e instanceof VelocityTextError)) throw e
    return null
  }
}

it.each([
  ['m/s and ft/s', short],
  ['m/sec and ft/sec', long],
])(
  'reads known velocities in many layouts right, or asks: %s',
  (_, words) => {
    const random = randomOf(49)
    const wrong: unknown[] = []
    let right = 0
    const n = 10_000
    for (let i = 0; i < n; i++) {
      const { text, unit, values } = layoutOf(random, words)
      const offered = offeredOf(text)
      if (!offered) continue
      if (JSON.stringify(offered) === JSON.stringify({ unit, values })) right++
      else wrong.push({ text, unit, values, offered })
    }
    expect(wrong.slice(0, 5)).toEqual([])
    // and it does not ask about everything
    expect(right).toBeGreaterThan(n / 4)
  },
  60_000,
)

/** A log of several series, each with its summary above its shots and the series number before the shot number. */
function seriesLogOf({ between, pick, chance }: Random) {
  const unit = pick('m/s', 'ft/s')
  const word = pick(short, long)[unit]
  const gap = pick('', ' ')
  const decimals = between(0, 1)
  const around = unit === 'm/s' ? between(80, 1150) : between(250, 3900)
  const dashes = pick('----,----,----,----', ',----,----,----')
  const line = (...cells: (string | number)[]) => cells.join(`,${gap}`)
  const strings: { name: string; unit: string; values: number[] }[] = []
  const lines: string[] = []
  const count = between(1, 4)
  for (let series = 1; series <= count; series++) {
    const texts = Array.from({ length: between(1, 6) }, () => (around + between(-90, 90) / 10).toFixed(decimals))
    const values = texts.map(Number)
    const [min, max] = [Math.min(...values), Math.max(...values)]
    const average = values.reduce((a, x) => a + x, 0) / values.length
    // a deleted series keeps its first line
    if (chance(0.2)) lines.push(line('Series', series + 10, 'Shots:', 0), dashes)
    lines.push(
      line('Series', series, 'Shots:', values.length),
      line('Min', min, 'Max', max),
      line(pick('Avg', 'Average', 'Mean'), average.toFixed(decimals), pick('S-D', 'SD'), between(0, 40)),
      line('ES', Math.round(max - min)),
      'Series,Shot,Speed',
      ...texts.map((text, i) => line(series, i + 1, text, word)),
      dashes,
    )
    strings.push({ name: String(series), unit, values })
  }
  return { text: lines.join('\n'), strings }
}

/** The strings of `text` as offered; none when it is refused. */
function stringsIn(text: string) {
  try {
    return readVelocityText(text).strings.map(({ name, rows, columns, suggested }) => {
      const { index = 0, unit } = columns.find((c) => c.index === suggested) ?? {}
      return { name, unit, values: readColumn(rows, index, unit).values['.'] }
    })
  } catch (e) {
    if (!(e instanceof VelocityTextError)) throw e
    return []
  }
}

it('offers the strings of a log with summaries between them, and no summary as a string', () => {
  const random = randomOf(50)
  const wrong: unknown[] = []
  let refused = 0
  const n = 2000
  for (let i = 0; i < n; i++) {
    const { text, strings } = seriesLogOf(random)
    const offered = stringsIn(text)
    if (offered.length === 0) refused++
    else if (JSON.stringify(offered) !== JSON.stringify(strings)) wrong.push({ text, strings, offered })
  }
  expect(wrong.slice(0, 5)).toEqual([])
  // "1,1,812,m/s" as the only shot: 812 or 1812
  expect(refused).toBeLessThan(n / 20)
}, 60_000)

/** A table with a shot number, and a note at some shots that is also the name of a summary. */
function notedTableOf({ between, pick, chance }: Random) {
  const unit = pick('m/s', 'ft/s')
  const separator = pick(',', ';', '\t')
  const mark = separator === ',' ? '.' : pick<DecimalMark>('.', ',')
  const around = unit === 'm/s' ? between(250, 1150) : between(800, 3900)
  const load = pick('A', 'Max', 'Load 7')
  const unitCell = chance(0.3)
  const values = Array.from({ length: between(2, 8) }, () => around + between(-90, 90) / 10)
  const rows = values.map((v, i) => [
    load,
    String(i + 1),
    chance(0.5) ? pick('high', 'Low', 'max', 'Min.', 'Höchste') : '',
    v.toFixed(1).replace('.', mark),
    ...(unitCell ? [unit] : []),
  ])
  const heads = ['Load', 'Shot', 'Note', unitCell ? 'Speed' : `Speed (${unit})`]
  return { text: [heads, ...rows].map((cells) => cells.join(separator)).join('\n'), unit, mark, values }
}

it('keeps each shot of a table with notes such as "high"', () => {
  const random = randomOf(51)
  for (let i = 0; i < 2000; i++) {
    const { text, unit, mark, values } = notedTableOf(random)
    const [string, ...more] = readVelocityText(text).strings
    const column = string?.columns.find((c) => c.index === string.suggested)
    const read = readColumn(string?.rows ?? [], column?.index ?? 0, column?.unit).values[mark]
    expect(string?.rows.filter((r) => r.doubtful)).toEqual([])
    expect({ text, more, unit: column?.unit, read }).toEqual({ text, more: [], unit, read: values })
  }
}, 60_000)
