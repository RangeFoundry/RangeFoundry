/** An empty file, apart from the schemas: an app that starts with one does not load the validator for it. */
import { fields, sinceOf } from './fields.ts'
import type { Group, Session, ShotbookFile } from './model.ts'
import { isListedId } from './own-ammunition.ts'
import { keptDisciplines } from './own-discipline.ts'
import { idsUsed } from './own-weapon.ts'
import { withAsked } from './setup.ts'

/** The file format version this package describes. */
export const fileVersion = 10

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

/** The first version that has a session or a group: a lot was only one of the list before version 10. */
const versionOf = (item: Session | Group, own: number): number =>
  Math.max(own, item.lot !== undefined && !isListedId(item.ammunitionId ?? '') ? 10 : 0)

/** The first version that has all of `file`, of those from 5 on. */
function oldestVersion({ sessions, weapons = [], ammunition = [], disciplines = [] }: Omit<ShotbookFile, 'version'>) {
  const all = [
    5,
    disciplines.length > 0 ? 7 : 0,
    ...weapons.map((w) => sinceOf(fields.weapon, w)),
    ...ammunition.flatMap((a) => [sinceOf(fields.ammunition, a), sinceOf(fields.load, a.load ?? {})]),
    ...sessions.map((s) =>
      s.groups.reduce(
        (version, g) => Math.max(version, versionOf(g, sinceOf(fields.group, g))),
        versionOf(s, sinceOf(fields.session, s)),
      ),
    ),
  ]
  return all.reduce((a, c) => Math.max(a, c))
}

/** Those of `own` that are offered or `used`. */
const keptOf = <T extends { id: string; retired?: true }>(own: readonly T[] = [], used: ReadonlySet<string>): T[] =>
  own.filter((o) => !o.retired || used.has(o.id))

/** `file` as it is written: without a deleted weapon, ammunition or discipline that nothing uses, and in the oldest version that has all it holds, as {@link fields} says, which an app that does not know the rest reads too. A value left open that a version does not know says nothing there. */
export function inOldestVersion(file: ShotbookFile): Omit<ShotbookFile, 'version'> & { version: number } {
  const { weapons: _, ammunition: __, disciplines: ___, ...rest } = file
  const kept = keptOf(file.weapons, idsUsed(file, 'weaponId'))
  const loaded = keptOf(file.ammunition, idsUsed(file, 'ammunitionId'))
  const disciplines = keptDisciplines(file)
  const own = {
    ...rest,
    ...(kept.length > 0 && { weapons: kept }),
    ...(loaded.length > 0 && { ammunition: loaded }),
    ...(disciplines.length > 0 && { disciplines }),
  }
  const version = oldestVersion(own)
  if (version >= 8) return { ...own, version }
  const sessions = withoutOpen(file.sessions, 'ammunitionId')
  return { ...own, version, sessions: version < 6 ? withoutOpen(sessions, 'weaponId') : sessions }
}
