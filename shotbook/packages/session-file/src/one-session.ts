/** One session as a file of its own, and that file opened where other sessions are. */
import {
  alsoScored,
  emptyShotbookFile,
  facesSince,
  type Session,
  type ShotbookFile,
  sessionName,
} from '@rangefoundry/session-model'
import { isRecord } from './migrate.ts'

/** A file that holds only `session` and those of `faces`, `weapons` and `disciplines`, the user's own, that it uses, with the faces of the disciplines; who opens it is offered each of them, but for a face edited since where a discipline has the new one. The note on a weapon stays with the user. */
export function oneSession(
  session: Session,
  { faces = [], weapons = [], disciplines = [] }: Pick<ShotbookFile, 'faces' | 'weapons' | 'disciplines'> = {},
): ShotbookFile {
  const used = new Set([session.weaponId, ...session.groups.flatMap((g) => [g.faceId, g.suggestedFaceId, g.weaponId])])
  const set = new Set([session.disciplineId, ...session.groups.map((g) => g.disciplineId)])
  const also = new Set(alsoScored(disciplines.filter((d) => set.has(d.id))))
  const shot = disciplines.filter((d) => set.has(d.id) || also.has(d.id)).map(({ retired: _, ...d }) => d)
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
  return {
    ...emptyShotbookFile(),
    sessions: [session],
    ...(own.length > 0 && { faces: own }),
    ...(fired.length > 0 && { weapons: fired }),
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
