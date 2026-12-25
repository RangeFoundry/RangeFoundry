/** The search in the list of sessions, loaded once the list is long enough for one. */

import { dayWords } from '@rangefoundry/locale-format'
import type { Cartridge } from '@rangefoundry/range-catalog'
import { finder, itemsOf } from '@rangefoundry/session-compare'
import type { Session, ShotbookFile } from '@rangefoundry/session-model'
import type { Language } from '@rangefoundry/shotbook-texts'

/** Finds the sessions of `file` by name, date, place, cartridge and note; all for an empty query. */
export function sessionFinder(
  file: ShotbookFile,
  language: Language,
  cartridges: readonly Cartridge[] | undefined,
): (query: string) => Session[] {
  const find = finder(
    itemsOf(file, 'sessions'),
    ({ session: s }) => ({ name: '', where: '', day: dayWords(s.date, language), notes: s.notes }),
    cartridges,
  )
  return (query) => find(query).map((i) => i.session)
}
