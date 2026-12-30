import { dayText } from '@rangefoundry/locale-format'
import { changesOf, type OwnWeapon, type ShotbookFile, shotsFired } from '@rangefoundry/session-model'
import type { Use } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'

/** "9 sessions · 340 shots · last 13 Dec 2026"; needs the English of `enProgress` and `enWeapon`. */
export const usedText = ({ sessions, shots, last }: Use, t: Translate): string =>
  [
    t('results.sessions', { n: sessions }),
    t('count.shots', { n: shots }),
    t('library.lastUsed', { date: dayText(last, t.language, 'short').replaceAll(' ', '\u00a0') }),
  ].join(' · ')

/** The shots of the sessions with the barrel `weapon` has now, and the day it came where a change says so. Those of that day count, unless the user said they were before it. */
export function barrelShots(
  { sessions }: Pick<ShotbookFile, 'sessions'>,
  weapon: Pick<OwnWeapon, 'changes'> & { id: string | undefined },
): { n: number; since: string | undefined } {
  const last = changesOf(weapon).findLast((c) => c.parts.includes('barrel'))
  const isOnIt = (date: string) => !last || date > last.date || (date === last.date && last.counts !== 'before')
  const groups = sessions
    .filter((s) => isOnIt(s.date))
    .flatMap((s) => s.groups)
    .filter((g) => weapon.id !== undefined && g.weaponId === weapon.id)
  return { n: groups.reduce((n, g) => n + shotsFired(g), 0), since: last?.date }
}
