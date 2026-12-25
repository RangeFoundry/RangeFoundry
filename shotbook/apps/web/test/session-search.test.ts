import { dayText, monthYearText } from '@rangefoundry/locale-format'
import { emptyShotbookFile } from '@rangefoundry/session-model'
import { isLanguage, languageNames } from '@rangefoundry/shotbook-texts'
import { expect, it } from 'vitest'
import { sessionFinder } from '../src/session-search.ts'

const dates = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}-06`)
const file = { ...emptyShotbookFile(), sessions: dates.map((date) => ({ id: date, date, groups: [] })) }

it.each(Object.keys(languageNames).filter(isLanguage))(
  'in %s each month is found as its heading and as its date says it',
  (language) => {
    const find = sessionFinder(file, language, undefined)
    const found = (query: string) => find(query).map((s) => s.date)
    for (const date of dates) {
      // a word also finds those that begin with it: in Czech June (červen) finds July (červenec)
      const month = monthYearText(date, language)
      const [word = ''] = month.split(' ')
      const same = dates.filter((d) => monthYearText(d, language).startsWith(word))
      expect(found(month).toSorted()).toEqual(same)
      expect(found(dayText(date, language))).toEqual([date])
    }
  },
)
