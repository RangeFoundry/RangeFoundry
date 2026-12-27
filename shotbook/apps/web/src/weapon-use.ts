import { type Session, shotsFired } from '@rangefoundry/session-model'

/** How many shots of `sessions` were fired with the weapon `id`. */
export const shotsWith = (sessions: readonly Session[], id: string): number =>
  sessions
    .flatMap((s) => s.groups)
    .filter((g) => g.weaponId === id)
    .reduce((n, g) => n + shotsFired(g), 0)
