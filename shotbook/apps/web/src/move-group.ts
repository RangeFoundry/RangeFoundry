/** Moves a group with all that belongs to it into another session. */
import {
  findSession,
  type Group,
  newGroup,
  type Session,
  type ShotbookFile,
  withField,
  withNextSetup,
  withSession,
} from '@rangefoundry/session-model'

/** Which group goes where. */
export interface Move {
  from: string
  groupId: string
  /** A session of the file, or a new one. */
  to: Session
  isNew: boolean
  /** The id of the group there, where its own may be taken. */
  newId: string
  /** The default name of the group with this number. */
  nameOf: (n: number) => string
}

/** The two sessions and the group as they are in `file`; undefined once one of them is gone. */
export function movedIn(file: ShotbookFile, { from: id, groupId, to: there, isNew }: Move) {
  const from = findSession(file, id)
  const group = from?.groups.find((g) => g.id === groupId)
  const to = isNew ? there : findSession(file, there.id)
  return from && group && to && { from, group, to }
}

/** What a session says of its only group goes with that: its note, and to a new session its place and its weather. */
function withAbout(from: Session, to: Session, isNew: boolean): { left: Session; after: Session } {
  const { notes, place, conditions } = from
  const left = withField(from, 'notes', undefined)
  const after = withField(to, 'notes', [to.notes, notes].filter(Boolean).join('\n'))
  if (!isNew) return { left, after }
  return {
    left: withField(withField(left, 'place', undefined), 'conditions', undefined),
    after: withField(withField(after, 'place', place), 'conditions', conditions),
  }
}

/** `file` with the group gone from its session, and last in the other one; the same file once one of them is gone. */
export function withMoved(file: ShotbookFile, move: Move): ShotbookFile {
  const now = movedIn(file, move)
  if (!now) return file
  const { from, group, to } = now
  const isNamed = !from.groups.some((_, i) => group.name === move.nameOf(i + 1))
  const moved: Group = {
    ...group,
    id: move.newId,
    ...(!isNamed && { name: move.nameOf(to.groups.length + 1) }),
  }
  const rest = { ...from, groups: from.groups.filter((g) => g !== group) }
  const inIt = (g: Group) => ({ ...to, groups: [...to.groups, g] })
  // what it was shot with is offered to the next one there too
  const added = withNextSetup(inIt(newGroup(moved.id, moved.name)), inIt(moved))
  const { left, after } = rest.groups.length > 0 ? { left: rest, after: added } : withAbout(rest, added, move.isNew)
  const without = withSession(file, from.id, () => left)
  return move.isNew ? { ...without, sessions: [...without.sessions, after] } : withSession(without, to.id, () => after)
}
