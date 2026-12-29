/** One session as a file of its own, and that file opened where other sessions are. */
import {
  emptyShotbookFile,
  facesSince,
  isListedId,
  type OwnAmmunition,
  type Session,
  type ShotbookFile,
  sessionName,
  withAlsoScored,
} from '@rangefoundry/session-model'
import { isRecord } from './migrate.ts'

/** `ammunition` as others get it: its name, kind, cartridge, bullet and head size; of an own load not the bullet either, which is a part of that. */
const withoutLoad = ({ load: _, lot: __, notes: ___, bullet, ...rest }: OwnAmmunition): OwnAmmunition => ({
  ...rest,
  ...(bullet !== undefined && rest.kind !== 'load' && { bullet }),
})

/** Whether `session` says a lot, or what a group changed of its load. */
const saysLoads = (session: Session): boolean =>
  [session, ...session.groups].some((x) => x.lot !== undefined) ||
  session.groups.some((g) => g.loadChange !== undefined)

/** `session` as others get it: unless `withLoads`, without the lots, and without what its groups changed of a load. */
function passedOn(session: Session, withLoads: boolean): Session {
  if (withLoads || !saysLoads(session)) return session
  const { lot: _, ...rest } = session
  return { ...rest, groups: session.groups.map(({ loadChange: __, lot: ___, ...group }) => group) }
}

/** The ammunition set on `session` or one of its groups. */
const ammunitionIn = ({ ammunition = [] }: Pick<ShotbookFile, 'ammunition'>, session: Session): OwnAmmunition[] => {
  const used = new Set([session, ...session.groups].map((x) => x.ammunitionId))
  return ammunition.filter((a) => used.has(a.id))
}

/** Whether {@link oneSession} leaves something out of the ammunition of `session` unless it is told to keep it. */
export const hidesLoads = (session: Session, file: Pick<ShotbookFile, 'ammunition'>): boolean =>
  saysLoads(session) ||
  ammunitionIn(file, session).some((a) => Object.keys(withoutLoad(a)).length < Object.keys(a).length)

/** A file that holds only `session` and those of `faces`, `weapons`, `ammunition` and `disciplines`, the user's own, that it uses, with the faces of the disciplines; who opens it is offered each of them, but for a face edited since where a discipline has the new one. The note on a weapon stays with the user, and so do the load, the lot and the note of ammunition unless `withLoads`. */
export function oneSession(
  session: Session,
  file: Pick<ShotbookFile, 'faces' | 'weapons' | 'ammunition' | 'disciplines'> = {},
  withLoads = false,
): ShotbookFile {
  const { faces = [], weapons = [], disciplines = [] } = file
  const used = new Set([session.weaponId, ...session.groups.flatMap((g) => [g.faceId, g.suggestedFaceId, g.weaponId])])
  const set = [session.disciplineId, ...session.groups.map((g) => g.disciplineId)]
  const shot = withAlsoScored(disciplines, set).map(({ retired: _, ...d }) => d)
  const last = (id: string) => facesSince({ faces }, id).at(-1)
  const ofShot = shot.flatMap((d) => d.stages.map((s) => s.faceId))
  const current = new Set(ofShot.map(last))
  // a group on a face edited since counts for the stage on the new one only by the way from one to the other
  const linked = new Set(
    [...ofShot, ...used].flatMap((id) => (id !== undefined && current.has(last(id)) ? facesSince({ faces }, id) : [])),
  )
  const own = faces
    .filter((f) => used.has(f.id) || linked.has(f.id))
    .map(({ retired, ...face }) => (retired?.next !== undefined && linked.has(face.id) ? { ...face, retired } : face))
  const fired = weapons.filter((w) => used.has(w.id)).map(({ retired: _, notes: __, ...weapon }) => weapon)
  const loaded = ammunitionIn(file, session).map(({ retired, ...a }) => ({
    ...(withLoads ? a : withoutLoad(a)),
    // that of the list is nobody's own
    ...(retired && isListedId(a.id) && { retired }),
  }))
  return {
    ...emptyShotbookFile(),
    sessions: [passedOn(session, withLoads)],
    ...(own.length > 0 && { faces: own }),
    ...(fired.length > 0 && { weapons: fired }),
    ...(loaded.length > 0 && { ammunition: loaded }),
    ...(shot.length > 0 && { disciplines: shot }),
  }
}

/** `title` without the characters a file system refuses, at most 60 long; a character of several parts, such as an emoji, stays whole. */
function fileTitle(title: string): string {
  // a zero-width joiner holds the parts of an emoji together
  const clean = title
    .replaceAll(/(?:(?!\u200D)[\p{C}\\/:*?"<>|])+/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
  let short = ''
  for (const { segment } of new Intl.Segmenter().segment(clean)) {
    if (short.length + segment.length > 60) break
    short += segment
  }
  return short.trim()
}

/** The file name of `session`: its date, its name or place, and the end of its id, so that no other session gets the name, also after this one is deleted. */
export const sessionFileName = (session: Session, ending = '.shotbook.json'): string =>
  `${[session.date, fileTitle(sessionName(session) ?? session.place ?? ''), fileTitle(session.id.slice(-4))].filter(Boolean).join(' ')}${ending}`

const keysSorted = (_: string, value: unknown) =>
  isRecord(value) ? Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1))) : value

/** Whether `a` and `b` hold the same. */
export const sameSession = (a: Session, b: Session): boolean =>
  JSON.stringify(a, keysSorted) === JSON.stringify(b, keysSorted)

/** The session that opening `next` adds to the sessions of `here`: its only one, when there are some here; any other file takes their place. */
export const sessionToAdd = (next: ShotbookFile, here: ShotbookFile): Session | undefined =>
  next.sessions.length === 1 && here.sessions.length > 0 ? next.sessions[0] : undefined

/** `file` with `session` more; when its own id is taken under `freeId`, so that both stay, and with `copy` in its name, to tell them apart. */
export function withAdded(file: ShotbookFile, session: Session, freeId: string, copy: string): ShotbookFile {
  const name = sessionName(session)
  const taken = file.sessions.some((s) => s.id === session.id)
  const added = taken ? { ...session, id: freeId, name: name === undefined ? copy : `${name} (${copy})` } : session
  return { ...file, sessions: [...file.sessions, added] }
}
