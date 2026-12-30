import { dayText } from '@rangefoundry/locale-format'
import {
  changesOf,
  type OwnWeapon,
  type ShotbookFile,
  shotsFired,
  type WeaponChange,
} from '@rangefoundry/session-model'
import type { Use } from '@rangefoundry/session-stats'
import { addEnglish, enDiscipline, enProgress, enWeapon, type Translate } from '@rangefoundry/shotbook-texts'

addEnglish(enDiscipline)
addEnglish(enProgress)
addEnglish(enWeapon)

/** "9 sessions · 340 shots · last 13 Dec 2026"; needs the English of `enProgress` and `enWeapon`. */
export const usedText = ({ sessions, shots, last }: Use, t: Translate): string =>
  [
    t('results.sessions', { n: sessions }),
    t('count.shots', { n: shots }),
    t('library.lastUsed', { date: dayText(last, t.language, 'short').replaceAll(' ', '\u00a0') }),
  ].join(' · ')

/** Whether the sessions of `date` are after `change`: those of its day too, unless the user said they were before it. */
const isAfter = (change: WeaponChange, date: string) =>
  date > change.date || (date === change.date && change.counts !== 'before')

/** The shots of the sessions with the barrel `weapon` has now, and the day it came where a change says so; with `until` those with the barrel before that change. */
export function barrelShots(
  { sessions }: Pick<ShotbookFile, 'sessions'>,
  weapon: Pick<OwnWeapon, 'changes'> & { id: string | undefined },
  until?: string,
): { n: number; since: string | undefined } {
  const barrels = changesOf(weapon).filter((c) => c.parts.includes('barrel'))
  const end = barrels.find((c) => c.id === until)
  const from = end ? barrels[barrels.indexOf(end) - 1] : barrels.at(-1)
  const groups = sessions
    .filter((s) => (!from || isAfter(from, s.date)) && !(end && isAfter(end, s.date)))
    .flatMap((s) => s.groups)
    .filter((g) => weapon.id !== undefined && g.weaponId === weapon.id)
  return { n: groups.reduce((n, g) => n + shotsFired(g), 0), since: from?.date }
}
