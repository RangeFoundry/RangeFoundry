import { dayText } from '@rangefoundry/locale-format'
import { type Session, shotsFired } from '@rangefoundry/session-model'
import type { Use } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'

/** "9 sessions · 340 shots · last 13 Dec 2026"; needs the English of `enProgress` and `enWeapon`. */
export const usedText = ({ sessions, shots, last }: Use, t: Translate): string =>
  [
    t('results.sessions', { n: sessions }),
    t('count.shots', { n: shots }),
    t('library.lastUsed', { date: dayText(last, t.language, 'short').replaceAll(' ', '\u00a0') }),
  ].join(' · ')

/** How many shots of `sessions` were fired with the weapon or the ammunition `id`. */
export const shotsWith = (
  sessions: readonly Session[],
  id: string,
  key: 'weaponId' | 'ammunitionId' = 'weaponId',
): number =>
  sessions
    .flatMap((s) => s.groups)
    .filter((g) => g[key] === id)
    .reduce((n, g) => n + shotsFired(g), 0)
