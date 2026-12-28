import { type Session, shotsFired } from '@rangefoundry/session-model'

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
