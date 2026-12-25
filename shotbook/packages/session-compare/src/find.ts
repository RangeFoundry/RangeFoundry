/** The items under their headings, and the search in them. */
import { type Cartridge, findById, search } from '@rangefoundry/range-catalog'
import { sessionName } from '@rangefoundry/session-model'
import type { CompareItem } from './items.ts'

/** The name of an item and what tells it from others, in the language of the screen. */
export interface ItemText {
  name: string
  where: string
  /** The date in words, for the search; it may also stand in the other two. */
  day: string
  /** What the user wrote about it, when the search is to find that too. */
  notes?: string | undefined
}

/** Items with the heading they stand under. */
export interface Section {
  key: string
  title: string
  items: CompareItem[]
}

/** The items under their headings, in order: groups by their session, sessions by their year. */
export function sectionsOf(items: readonly CompareItem[], textOf: (item: CompareItem) => ItemText): Section[] {
  const sections = new Map<string, Section>()
  for (const item of items) {
    const { session, group } = item
    const key = group ? session.id : session.date.slice(0, 4)
    const section = sections.get(key) ?? { key, title: group ? textOf(item).where : key, items: [] }
    section.items.push(item)
    sections.set(key, section)
  }
  return [...sections.values()]
}

const day = String.raw`(?<day>0?[1-9]|[12]\d|3[01])`
const month = String.raw`(?<month>0?[1-9]|1[0-2])`

/** The ways to type a date in numbers: 6.12.2026, also half typed (6.12.) or as 6.12.26, 12.2026, 2026-12-06 and 2026. Not 6.12, which is a number such as 7.62. */
const dateForms = [
  String.raw`${day}[./]\s?${month}[./]\s?(?<year>\d{0,4})`,
  String.raw`${month}[./](?<year>\d{4})`,
  String.raw`(?<year>(?:19|20)\d\d)(?:-${month}(?:-${day})?)?`,
].map((form) => new RegExp(String.raw`(?<![\p{L}\d.,/-])${form}(?![\p{L}\d]|[.,/-]\d)`, 'u'))

/** A date typed in numbers, and the rest of the query. */
interface Dated {
  year: string
  month: string | undefined
  day: string | undefined
  rest: string
}

function datedOf(query: string): Dated | undefined {
  const typed = dateForms.map((form) => form.exec(query)).find((m) => m !== null)
  if (!typed) return undefined
  const { year = '', month: m, day: d } = typed.groups ?? {}
  return { year, month: m, day: d, rest: query.replace(typed[0], ' ').trim() }
}

/** Whether a part of a date is the typed one, or none was typed. */
const same = (part: string | undefined, typed: string | undefined) =>
  typed === undefined || Number(part) === Number(typed)

/** Whether `iso` is on the date: a year of two digits is one of this century, or the start of one still being typed. */
function isOn(iso: string, date: Dated): boolean {
  const [year = '', m, d] = iso.split('-')
  return (year.startsWith(date.year) || year === `20${date.year}`) && same(m, date.month) && same(d, date.day)
}

/** The items of the records that hold `query`. */
const hits = (records: readonly { item: CompareItem; name: string }[], query: string) =>
  new Set(search(records, query).map((r) => r.item))

/** The search in `items`: those that hold every word of a query in their name, that of their session, place, cartridge, date or notes, in their order; all for an empty query. A date is found by its month or when typed as a date, never by a bare number: 308 is a cartridge, not 30 August. */
export function finder(
  items: readonly CompareItem[],
  textOf: (item: CompareItem) => ItemText,
  cartridges: readonly Cartridge[] = [],
): (query: string) => readonly CompareItem[] {
  const records = items.map((item) => {
    const { name, day: date, notes = '' } = textOf(item)
    const used = (item.group ? [item.group] : item.session.groups).map((g) => g.cartridgeId)
    const names = [...new Set(used)].flatMap((id) => {
      const cartridge = id === undefined ? undefined : findById(cartridges, id)
      return cartridge ? [cartridge.name, ...(cartridge.aliases ?? [])] : []
    })
    const place = item.session.place ?? ''
    const title = sessionName(item.session) ?? ''
    return { item, name: item.group ? name : place, aliases: [place, title, notes, ...names], date }
  })
  const withDates = records.map((r) => ({ ...r, aliases: [...r.aliases, r.date] }))
  const months = records.map(({ item, date }) => ({ item, name: (date.match(/\p{L}{3,}/gu) ?? []).join(' ') }))
  /** The items that hold the query, their date only where it has the month in letters. */
  const holding = (query: string) => {
    const inMonth = new Set((query.match(/\p{L}{3,}/gu) ?? []).flatMap((word) => [...hits(months, word)]))
    const dated = [...hits(withDates, query)].filter((i) => inMonth.has(i))
    return new Set([...hits(records, query), ...dated])
  }
  return (query) => {
    if (query.trim() === '') return items
    const found = holding(query)
    const date = datedOf(query)
    if (!date) return items.filter((i) => found.has(i))
    const others = date.rest === '' ? new Set(items) : holding(date.rest)
    return items.filter((i) => found.has(i) || (isOn(i.session.date, date) && others.has(i)))
  }
}
