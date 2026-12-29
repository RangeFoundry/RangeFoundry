/** The search in the list of sessions, loaded once the list is long enough for one. */

import { dayWords } from '@rangefoundry/locale-format'
import { type Cartridge, type Discipline, findById } from '@rangefoundry/range-catalog'
import { finder, itemsOf } from '@rangefoundry/session-compare'
import { ammunitionOf, type Session, type ShotbookFile, weaponOf } from '@rangefoundry/session-model'
import type { Language } from '@rangefoundry/shotbook-texts'

/** Finds the sessions of `file` by name, date, place, cartridge, weapon, ammunition and its lot, discipline and note; all for an empty query. */
export function sessionFinder(
  file: ShotbookFile,
  language: Language,
  cartridges: readonly Cartridge[] | undefined,
  disciplines: readonly Discipline[] = [],
): (query: string) => Session[] {
  const shotFor = ({ groups }: Session) =>
    [...new Set(groups.map((g) => g.disciplineId))].map((id = '') => findById(disciplines, id)?.name)
  const shotWith = ({ groups }: Session) =>
    groups.flatMap((g) => [weaponOf(file, g)?.name, ammunitionOf(file, g)?.name, g.lot])
  const find = finder(
    itemsOf(file, 'sessions'),
    ({ session: s }) => ({
      name: '',
      where: '',
      day: dayWords(s.date, language),
      notes: [s.notes, ...shotFor(s), ...shotWith(s)].filter(Boolean).join('\n'),
    }),
    cartridges,
  )
  return (query) => find(query).map((i) => i.session)
}
