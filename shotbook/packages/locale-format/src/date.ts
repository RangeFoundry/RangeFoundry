const dayFormats = new Map<string, Intl.DateTimeFormat>()

/** English dates read day, month, year: the locale of English text is en-GB. */
export const localeOf = (language: string): string => (language === 'en' ? 'en-GB' : language)

const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(text))

/** The month in full or short, or in full without the year. */
type DayStyle = 'long' | 'short' | 'noYear'

function dayFormat(language: string, style: DayStyle): Intl.DateTimeFormat {
  const key = `${language} ${style}`
  let format = dayFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(localeOf(language), {
      day: 'numeric',
      month: style === 'short' ? 'short' : 'long',
      ...(style !== 'noYear' && { year: 'numeric' }),
      timeZone: 'UTC',
    })
    dayFormats.set(key, format)
  }
  return format
}

/** A YYYY-MM-DD day as text in `language` ("1 May 2026", "1. Mai 2026"), the same in every time zone, with its month in full or "short", or with "noYear" ("1 May"); any other text as given. */
export function dayText(day: string, language: string, style: DayStyle = 'long'): string {
  return isDay(day) ? dayFormat(language, style).format(new Date(day)) : day
}

/** The days from one to another, both YYYY-MM-DD, in `language`: "26 October – 8 November 2026". */
export const daysText = (first: string, last: string, language: string): string =>
  dayFormat(language, 'long').formatRange(new Date(first), new Date(last))

const monthYearFormats = new Map<string, Intl.DateTimeFormat>()

/** The month of a YYYY-MM-DD day with its year in `language` ("May 2026", "Mai 2026"); any other text as given. */
export function monthYearText(day: string, language: string): string {
  if (!isDay(day)) return day
  let format = monthYearFormats.get(language)
  if (!format) {
    format = new Intl.DateTimeFormat(localeOf(language), { month: 'long', year: 'numeric', timeZone: 'UTC' })
    monthYearFormats.set(language, format)
  }
  return format.format(new Date(day))
}

/** What a search finds a day by: its date, and its month as a heading has it, which in some languages is another word ("6 grudnia 2026 grudzień 2026"). */
export const dayWords = (day: string, language: string): string =>
  `${dayText(day, language)} ${monthYearText(day, language)}`

const monthFormats = new Map<string, Intl.DateTimeFormat>()

/** The month `index` (0 for January) by name in `language`, or "narrow" by its first letter. */
export function monthText(index: number, language: string, month: 'long' | 'narrow' = 'long'): string {
  const key = `${language} ${month}`
  let format = monthFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(localeOf(language), { month, timeZone: 'UTC' })
    monthFormats.set(key, format)
  }
  return format.format(Date.UTC(2026, index, 1))
}

/** A date and time in `language`; English follows the runtime's default locale. */
export const dateTimeText = (d: Date, language: string): string =>
  d.toLocaleString(language === 'en' ? undefined : language)

/** A time of day in `language` (English 24 hours). */
export const timeText = (d: Date, language: string): string => d.toLocaleTimeString(localeOf(language))
