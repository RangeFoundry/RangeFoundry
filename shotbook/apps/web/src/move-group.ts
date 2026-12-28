/** Moves a group with all that belongs to it into another session. */
import {
  findSession,
  type Group,
  newGroup,
  newId,
  type Session,
  type ShotbookFile,
  withField,
  withNextSetup,
  withSession,
} from '@rangefoundry/session-model'

/** `group` as the session `to` has it: a default name counts there, and an id that is taken is a new one. */
export function groupFor(to: Session, group: Group, from: Session, nameOf: (n: number) => string): Group {
  const isNamed = !from.groups.some((_, i) => group.name === nameOf(i + 1))
  const isTaken = to.groups.some((g) => g.id === group.id)
  return {
    ...group,
    ...(isTaken && { id: newId() }),
    ...(!isNamed && { name: nameOf(to.groups.length + 1) }),
  }
}

/** `file` with `group` gone from the session `from`, and last as `moved` in the session `to`, which may be new. */
export function withMoved(
  file: ShotbookFile,
  { from, group, to, moved }: { from: Session; group: Group; to: Session; moved: Group },
): ShotbookFile {
  // the note of a session with this group alone is about it
  const note = from.groups.length === 1 ? from.notes : undefined
  const without = withSession(file, from.id, (s) => {
    const rest = { ...s, groups: s.groups.filter((g) => g.id !== group.id) }
    return note === undefined ? rest : withField(rest, 'notes', undefined)
  })
  // what it was shot with is offered to the next one there too
  const added = (s: Session) => {
    const inIt = (g: Group) => ({ ...s, groups: [...s.groups, g] })
    const after = withNextSetup(inIt(newGroup(moved.id, moved.name)), inIt(moved))
    return note === undefined ? after : withField(after, 'notes', [s.notes, note].filter(Boolean).join('\n'))
  }
  return findSession(file, to.id)
    ? withSession(without, to.id, added)
    : { ...without, sessions: [...without.sessions, added(to)] }
}
