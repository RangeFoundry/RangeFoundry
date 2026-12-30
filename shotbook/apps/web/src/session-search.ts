/** The search in the list of sessions, loaded once the list is long enough for one. */

import { dayWords } from '@rangefoundry/locale-format'
import { type Cartridge, type Discipline, findById } from '@rangefoundry/range-catalog'
import { finder, itemsOf } from '@rangefoundry/session-compare'
import { ammunitionOf, type Session, type ShotbookFile, testOf, weaponOf } from '@rangefoundry/session-model'
import { addEnglish, enTest, type Translate } from '@rangefoundry/shotbook-texts'

addEnglish(enTest)

/** Finds the sessions of `file` by name, date, place, cartridge, weapon, ammunition and its lot, discipline, ladder or test, and note; all for an empty query. */
export function sessionFinder(
  file: ShotbookFile,
  t: Translate,
  cartridges: readonly Cartridge[] | undefined,
  disciplines: readonly Discipline[] = [],
): (query: string) => Session[] {
  const shotFor = (s: Session) => {
    const test = testOf(s)
    const names = [...new Set(s.groups.map((g) => g.disciplineId))].map((id = '') => findById(disciplines, id)?.name)
    return [test && t(`sheet.${test}`), ...names]
  }
  const shotWith = ({ groups }: Session) =>
    groups.flatMap((g) => [weaponOf(file, g)?.name, ammunitionOf(file, g)?.name, g.lot])
  const find = finder(
    itemsOf(file, 'sessions'),
    ({ session: s }) => ({
      name: '',
      where: '',
      day: dayWords(s.date, t.language),
      notes: [s.notes, ...shotFor(s), ...shotWith(s)].filter(Boolean).join('\n'),
    }),
    cartridges,
  )
  return (query) => find(query).map((i) => i.session)
}
