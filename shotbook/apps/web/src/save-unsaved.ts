/** Changes, moves and saves the group that is in no file yet; apart from {@link Unsaved}, as only the screen of the group needs it. */
import {
  emptyShotbookFile,
  findSession,
  type Group,
  newGroup,
  nextDiscipline,
  type Session,
  type ShotbookFile,
  withField,
  withGroupSetup,
  withNextSetup,
  withSetup,
} from '@rangefoundry/session-model'
import type { Book } from './book.tsx'
import { groupOf, type NameOf, setUnsaved, type Typed, type Unsaved, unsavedNow } from './unsaved.ts'

/** `file` with the unsaved group as `group` in its session, as that is now: another file may have been opened meanwhile. A discipline set with the photo open holds for the other groups too. */
export function withUnsaved(file: ShotbookFile, { session, groupId }: Unsaved, group: Group): ShotbookFile {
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

/** Changes the session of the unsaved group, as {@link Book.update} does one of the file. */
export const updateUnsaved: Book['update'] = (edit) => {
  const unsaved = unsavedNow()
  if (!unsaved) return
  const { session } = unsaved
  const next = findSession(edit({ ...emptyShotbookFile(), sessions: [session] }), session.id)
  if (next && next !== session) setUnsaved({ ...unsaved, session: next, isChanged: true })
}

const valueIn = (all: object, key: string): unknown => Object.entries(all).find(([k]) => k === key)?.[1]

/** What the user typed for the session of `own`, which in the file is `before`; of a longer note only what is new, and nothing they took out again. */
function typedFor({ session, typed = {} }: Unsaved, before: Partial<Session> = {}): Typed {
  const { notes = '', place, conditions = {} } = session
  const { notes: old = '' } = before
  // as the group found the session: what is as it was then nobody touched here
  const foundPlace = before.place ?? typed.place
  const found = { ...typed.conditions, ...before.conditions }
  const isAsFound = ([key]: [string, unknown]) => valueIn(conditions, key) === valueIn(found, key)
  return {
    ...withField(typed, 'place', place === foundPlace ? typed.place : place),
    notes: (notes.startsWith(old) ? notes.slice(old.length) : notes).trim(),
    conditions: Object.fromEntries([
      ...Object.entries(typed.conditions ?? {}).filter(isAsFound),
      ...Object.entries(conditions).filter((entry) => !isAsFound(entry)),
    ]),
  }
}

/** `session` with `typed` where it says nothing, and the typed note under its own. */
function withTyped(session: Session, typed: Typed): Session {
  const conditions = { ...typed.conditions, ...session.conditions }
  const notes = [session.notes, typed.notes].filter(Boolean).join('\n')
  const placed = withField(withField(session, 'notes', notes), 'place', session.place ?? typed.place)
  return withField(placed, 'conditions', Object.keys(conditions).length > 0 ? conditions : undefined)
}

/** `group` with the discipline of the session `to`; where that has none, without the one it took over from the session `from`. */
function inDisciplineOf(group: Group, to: Session, from: Session | undefined): Group {
  // shortcut: also one that is no longer offered, as only the user moves a photo into so old a session
  const disciplineId = nextDiscipline(to, [])
  if (disciplineId !== undefined) return withGroupSetup(group, { disciplineId })
  const isTakenOver = from !== undefined && group.disciplineId === nextDiscipline(from, [])
  return isTakenOver ? withSetup(group, { disciplineId }) : group
}

/** `own` with its group in `session`: it keeps what the user set for it and typed for its session, which in the file is `before`. */
export function movedTo(own: Unsaved, session: Session, nameOf: NameOf, before?: Session): Unsaved {
  const group = groupOf(own)
  if (!group) return own
  const isNamed = group.name !== nameOf(own.session.groups.length)
  const named = isNamed ? group : { ...group, name: nameOf(session.groups.length + 1) }
  const moved = inDisciplineOf(named, session, before)
  const typed = typedFor(own, before)
  const to = withTyped(session, typed)
  const inIt = (g: Group): Session => ({ ...to, groups: [...to.groups, g] })
  // what was set for it is offered to the next group there too
  return { ...own, typed, session: withNextSetup(inIt(newGroup(moved.id, moved.name)), inIt(moved)) }
}
