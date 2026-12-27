/** An empty file, apart from the schemas: an app that starts with one does not load the validator for it. */
import type { ShotbookFile } from './model.ts'
import { weaponsUsed } from './own-weapon.ts'
import { withAsked } from './setup.ts'

/** The file format version this package describes. */
export const fileVersion = 6

/** A file with no sessions. */
export const emptyShotbookFile = (): ShotbookFile => ({ format: 'shotbook', version: fileVersion, sessions: [] })

/** Whether `file` holds nothing the user made: neither sessions nor target faces nor weapons; those kept only for groups that are gone do not count. */
export const isEmptyFile = ({
  sessions,
  faces = [],
  weapons = [],
}: Pick<ShotbookFile, 'sessions' | 'faces' | 'weapons'>): boolean =>
  sessions.length === 0 && ![...faces, ...weapons].some((own) => !own.retired)

/** `file` as it is written: without a deleted weapon that nothing uses, and without a weapon and without misses in the version before both, which an app that does not know them reads too. A weapon left open says nothing there. */
export function inOldestVersion(file: ShotbookFile): Omit<ShotbookFile, 'version'> & { version: number } {
  const { weapons = [], ...rest } = file
  const { sessions } = file
  const used = weaponsUsed(file)
  const kept = weapons.filter((w) => !w.retired || used.has(w.id))
  const isNew = sessions.some(
    (s) => s.weaponId !== undefined || s.groups.some((g) => (g.weaponId ?? g.misses) !== undefined),
  )
  if (kept.length > 0 || isNew) return { ...rest, version: fileVersion, ...(kept.length > 0 && { weapons: kept }) }
  return {
    ...rest,
    version: 5,
    sessions: sessions.map((s) => ({
      ...s,
      groups: s.groups.map((g) => (g.leftOpen?.includes('weaponId') ? withAsked(g, 'weaponId') : g)),
    })),
  }
}
