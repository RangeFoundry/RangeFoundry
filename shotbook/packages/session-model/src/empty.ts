/** An empty file, apart from the schemas: an app that starts with one does not load the validator for it. */
import type { Session, ShotbookFile } from './model.ts'
import { keptDisciplines } from './own-discipline.ts'
import { idsUsed } from './own-weapon.ts'
import { withAsked } from './setup.ts'

/** The file format version this package describes. */
export const fileVersion = 9

/** A file with no sessions. */
export const emptyShotbookFile = (): ShotbookFile => ({ format: 'shotbook', version: fileVersion, sessions: [] })

/** Whether `file` holds nothing the user made: neither sessions nor target faces, weapons, ammunition or disciplines; those kept only for groups that are gone do not count. */
export const isEmptyFile = ({
  sessions,
  faces = [],
  weapons = [],
  ammunition = [],
  disciplines = [],
}: Pick<ShotbookFile, 'sessions' | 'faces' | 'weapons' | 'ammunition' | 'disciplines'>): boolean =>
  sessions.length === 0 && ![...faces, ...weapons, ...ammunition, ...disciplines].some((own) => !own.retired)

/** `sessions` without the word that `key` of a group was left open. */
const withoutOpen = (sessions: readonly Session[], key: 'weaponId' | 'ammunitionId'): Session[] =>
  sessions.map((s) => ({ ...s, groups: s.groups.map((g) => (g.leftOpen?.includes(key) ? withAsked(g, key) : g)) }))

/** Whether `file` holds what only versions from 8 on have. */
const isOfEight = ({ sessions, weapons = [], ammunition = [] }: Omit<ShotbookFile, 'version'>): boolean =>
  ammunition.length > 0 ||
  weapons.some((w) => (w.barrelLength ?? w.variant) !== undefined) ||
  sessions.some((s) => s.groups.some((g) => g.loadChange !== undefined))

/** Whether `sessions` hold what only version 9 has: a lot, or what a session tries. */
const isOfNine = (sessions: readonly Session[]): boolean =>
  sessions.some((s) => s.test !== undefined || [s, ...s.groups].some((x) => x.lot !== undefined))

/** Those of `own` that are offered or `used`. */
const keptOf = <T extends { id: string; retired?: true }>(own: readonly T[] = [], used: ReadonlySet<string>): T[] =>
  own.filter((o) => !o.retired || used.has(o.id))

/** `file` as it is written: without a deleted weapon, ammunition or discipline that nothing uses, and in the oldest version that has all it holds, which an app that does not know the rest reads too: 9 with a lot of factory ammunition of the list or the `test` of a session, 8 with ammunition or with the barrel length or the variant of a weapon, 7 with a discipline, 6 with a weapon or misses, else 5. A value left open that a version does not know says nothing there. */
export function inOldestVersion(file: ShotbookFile): Omit<ShotbookFile, 'version'> & { version: number } {
  const { weapons: _, ammunition: __, disciplines: ___, ...rest } = file
  const fired = idsUsed(file, 'weaponId')
  const kept = keptOf(file.weapons, fired)
  const loaded = keptOf(file.ammunition, idsUsed(file, 'ammunitionId'))
  const disciplines = keptDisciplines(file)
  const own = {
    ...rest,
    ...(kept.length > 0 && { weapons: kept }),
    ...(loaded.length > 0 && { ammunition: loaded }),
    ...(disciplines.length > 0 && { disciplines }),
  }
  if (isOfNine(file.sessions)) return { ...own, version: fileVersion }
  if (isOfEight(own)) return { ...own, version: 8 }
  const sessions = withoutOpen(file.sessions, 'ammunitionId')
  if (disciplines.length > 0) return { ...own, version: 7, sessions }
  const isNew = fired.size > 0 || file.sessions.some((s) => s.groups.some((g) => g.misses !== undefined))
  if (kept.length > 0 || isNew) return { ...own, version: 6, sessions }
  return { ...own, version: 5, sessions: withoutOpen(sessions, 'weaponId') }
}
