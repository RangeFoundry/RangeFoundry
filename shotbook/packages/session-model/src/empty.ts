/** An empty file, apart from the schemas: an app that starts with one does not load the validator for it. */
import type { ShotbookFile } from './model.ts'
import { keptDisciplines } from './own-discipline.ts'
import { weaponsUsed } from './own-weapon.ts'
import { withAsked } from './setup.ts'

/** The file format version this package describes. */
export const fileVersion = 7

/** A file with no sessions. */
export const emptyShotbookFile = (): ShotbookFile => ({ format: 'shotbook', version: fileVersion, sessions: [] })

/** Whether `file` holds nothing the user made: neither sessions nor target faces, weapons or disciplines; those kept only for groups that are gone do not count. */
export const isEmptyFile = ({
  sessions,
  faces = [],
  weapons = [],
  disciplines = [],
}: Pick<ShotbookFile, 'sessions' | 'faces' | 'weapons' | 'disciplines'>): boolean =>
  sessions.length === 0 && ![...faces, ...weapons, ...disciplines].some((own) => !own.retired)

/** `file` as it is written: without a deleted weapon or discipline that nothing uses, and in the oldest version that has all it holds, which an app that does not know the rest reads too: 7 with a discipline, 6 with a weapon or misses, else 5. A weapon left open says nothing there. */
export function inOldestVersion(file: ShotbookFile): Omit<ShotbookFile, 'version'> & { version: number } {
  const { weapons = [], disciplines: _, ...rest } = file
  const { sessions } = file
  const used = weaponsUsed(file)
  const kept = weapons.filter((w) => !w.retired || used.has(w.id))
  const disciplines = keptDisciplines(file)
  const isNew = sessions.some(
    (s) => s.weaponId !== undefined || s.groups.some((g) => (g.weaponId ?? g.misses) !== undefined),
  )
  const own = { ...rest, ...(kept.length > 0 && { weapons: kept }) }
  if (disciplines.length > 0) return { ...own, version: fileVersion, disciplines }
  if (kept.length > 0 || isNew) return { ...own, version: 6 }
  return {
    ...rest,
    version: 5,
    sessions: sessions.map((s) => ({
      ...s,
      groups: s.groups.map((g) => (g.leftOpen?.includes('weaponId') ? withAsked(g, 'weaponId') : g)),
    })),
  }
}
