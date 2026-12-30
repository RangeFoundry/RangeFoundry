/** Changes, moves and saves the group that is in no file yet; apart from {@link Unsaved}, as only the screen of the group needs it. */
import {
  emptyShotbookFile,
  findSession,
  type Group,
  newGroup,
  newId,
  newSession,
  nextDiscipline,
  placeKeys,
  placeOf,
  type Session,
  type ShotbookFile,
  withGroupSetup,
  withNextSetup,
  withSession,
  withSetup,
} from '@rangefoundry/session-model'
import type { Book } from './book.tsx'
import { defaultNumber } from './default-name.ts'
import { groupOf, type NameOf, setUnsaved, type Unsaved, unsavedNow } from './unsaved.ts'

/** `file` with the unsaved group as `group` in its session, as that is now: another file may have been opened meanwhile. A discipline set with the photo open holds for the other groups too. */
export function withUnsaved(
  file: ShotbookFile,
  { session, groupId }: Pick<Unsaved, 'session' | 'groupId'>,
  group: Group,
): ShotbookFile {
  const before = findSession(file, session.id)
  const others = (before?.groups ?? [])
    .filter((g) => g.id !== groupId)
    .map((g) => {
      const { disciplineId } = session.groups.find(({ id }) => id === g.id) ?? g
      return disciplineId === g.disciplineId ? g : withGroupSetup(g, { disciplineId })
    })
  const next = { ...session, groups: [...others, group] }
  const sessions = before ? file.sessions.map((s) => (s === before ? next : s)) : [...file.sessions, next]
  return { ...file, sessions }
}

/** Where the groups of a sheet go from `session`, in which the group `groupId` is the unsaved one: a test has a session of its own, which only holds groups of the same test. */
export function sheetGoal(
  session: Session,
  groupId: string,
  of: Session['test'] | 'several',
): { isNew: boolean; firstNumber: number } {
  const others = session.groups.filter((g) => g.id !== groupId)
  const isNew =
    of !== undefined &&
    of !== 'several' &&
    session.test !== of &&
    (others.length > 0 || session.test !== undefined || nextDiscipline(session, []) !== undefined)
  // a number that was left out must not come twice
  const last = Math.max(others.length, ...others.map((g) => defaultNumber(g.name) ?? 0))
  return { isNew, firstNumber: isNew ? 1 : last + 1 }
}

/** `file` with the `groups` of a sheet where {@link sheetGoal} says, and the session they are in; the first of them has the id of the unsaved one. */
export function withSheet(
  file: ShotbookFile,
  own: Pick<Unsaved, 'session' | 'groupId'>,
  { of, groups }: { of: NonNullable<Session['test']> | 'several'; groups: readonly Group[] },
): { file: ShotbookFile; session: Session | undefined } {
  const [first, ...others] = of === 'several' ? groups : groups.map((g) => withSetup(g, { disciplineId: undefined }))
  if (!first) return { file, session: undefined }
  const { cartridgeId, weaponId, distance, position, rest } = first
  // what holds for the next group is offered there too
  const session = sheetGoal(own.session, own.groupId, of).isNew
    ? withSetup(newSession(newId(), own.session.date), { cartridgeId, weaponId, distance, position, rest })
    : own.session
  const next = withSession(withUnsaved(file, { ...own, session }, first), session.id, (s) => ({
    ...s,
    ...(of !== 'several' && { test: of }),
    groups: [...s.groups, ...others],
  }))
  return { file: next, session: findSession(next, session.id) }
}

/** `group` of a sheet with what the user said for its number; in a test of ammunition it has nothing else, also where that number was left open: not what was set for the group the photo came to. */
export function withOfNumber(
  group: Group,
  of: Session['test'] | 'several',
  { ammunitionId, lot, loadChange }: Pick<Group, 'ammunitionId' | 'lot' | 'loadChange'>,
): Group {
  const set = of === 'ammunition' ? withGroupSetup(group, { ammunitionId, lot }) : group
  return loadChange ? { ...set, loadChange } : set
}

/** Changes the session of the unsaved group, as {@link Book.update} does one of the file. */
export const updateUnsaved: Book['update'] = (edit) => {
  const unsaved = unsavedNow()
  if (!unsaved) return
  const { session } = unsaved
  const next = findSession(edit({ ...emptyShotbookFile(), sessions: [session] }), session.id)
  if (next && next !== session) setUnsaved({ ...unsaved, session: next, isChanged: true })
}

/** `group` with the discipline of the session `to`; where that has none, without the one it took over from the session `from`. */
function inDisciplineOf(group: Group, to: Session, from: Session | undefined): Group {
  // shortcut: also one that is no longer offered, as only the user moves a photo into so old a session
  const disciplineId = nextDiscipline(to, [])
  if (disciplineId !== undefined) return withGroupSetup(group, { disciplineId })
  const isTakenOver = from !== undefined && group.disciplineId === nextDiscipline(from, [])
  return isTakenOver ? withSetup(group, { disciplineId }) : group
}

/** `own` with its group in `session`: it keeps what the user set for it. Its session now is `before` in the file. */
export function movedTo(own: Unsaved, session: Session, nameOf: NameOf, before?: Session): Unsaved {
  const group = groupOf(own)
  if (!group) return own
  const isNamed = group.name !== nameOf(own.session.groups.length)
  const named = isNamed ? group : { ...group, name: nameOf(session.groups.length + 1) }
  const isPlaceOfOld = placeKeys.every((key) => group[key] === before?.[key])
  const moved = withSetup(inDisciplineOf(named, session, before), isPlaceOfOld ? placeOf(session) : {})
  const inIt = (g: Group): Session => ({ ...session, groups: [...session.groups, g] })
  // what was set for it is offered to the next group there too
  return { ...own, session: withNextSetup(inIt(newGroup(moved.id, moved.name)), inIt(moved)) }
}
