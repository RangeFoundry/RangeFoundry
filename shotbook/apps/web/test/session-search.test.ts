import { dayText, monthYearText } from '@rangefoundry/locale-format'
import { loadDisciplines } from '@rangefoundry/range-catalog'
import { emptyShotbookFile } from '@rangefoundry/session-model'
import { isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { sessionFinder } from '../src/session-search.ts'

const disciplines = await loadDisciplines()
const dates = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}-06`)
const file = { ...emptyShotbookFile(), sessions: dates.map((date) => ({ id: date, date, groups: [] })) }

it.each(Object.keys(languageNames).filter(isLanguage))(
  'in %s each month is found as its heading and as its date says it',
  async (language) => {
    const find = sessionFinder(file, await loadTranslate(language), undefined)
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

it('finds the sessions of a discipline, and of a ladder, by its name', async () => {
  const [discipline] = disciplines
  if (!discipline) throw new Error('no discipline in the catalogue')
  const shot = {
    id: 'g',
    name: '',
    aim: { x: si<'length'>(0), y: si<'length'>(0) },
    shots: [],
    disciplineId: discipline.id,
    ammunitionId: 'list:a',
    lot: 'LX-77',
  }
  const [first, ...others] = file.sessions
  if (!first) throw new Error('no session')
  const [ladder, ...rest] = others
  if (!ladder) throw new Error('no second session')
  const sessions = [{ ...first, groups: [shot] }, { ...ladder, test: 'ladder' as const }, ...rest]
  const find = sessionFinder({ ...file, sessions }, await loadTranslate('en'), [], disciplines)
  expect(find('load ladder').map((s) => s.id)).toEqual([ladder.id])
  expect(find(discipline.name).map((s) => s.id)).toEqual([first.id])
  expect(find('lx-77').map((s) => s.id)).toEqual([first.id])
})
