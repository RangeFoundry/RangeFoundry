/** What a group is shot with, what to suggest for it, and what was used lately. */
import type { Group, Session, ShotbookFile } from './model.ts'
import { currentFaceId } from './own-face.ts'

/** The values of a group's setup; here, apart from the schemas, so that a first screen does not load the validator. */
export const setupKeys = ['cartridgeId', 'faceId', 'distance', 'disciplineId'] as const

export type SetupKey = (typeof setupKeys)[number]

/** What a group is shot with. A session has all but the face, to suggest to its groups. */
export type Setup = Pick<Group, SetupKey>

/** What suggestions read of a discipline of the catalogue. */
export interface SuggestedDiscipline {
  id: string
  targets: readonly { faceId: string }[]
  /** The faces it had before: a saved group keeps them, a new one is not shot on them. */
  earlier?: readonly { faceId: string }[] | undefined
  /** No longer offered: a saved group keeps it, a new one gets none. */
  hidden?: boolean | undefined
}

/** Most recent choices offered. */
const recentCount = 5

/** The sessions of each file sorted so far: the list of sessions asks for every group. A change makes a new file. */
const sorted = new WeakMap<ShotbookFile, Session[]>()

/** The sessions of `file`, newest first; of one day, the session made last comes first. */
export function newestFirst(file: ShotbookFile): readonly Session[] {
  const known = sorted.get(file)
  if (known) return known
  const sessions = file.sessions.toReversed().toSorted((a, b) => b.date.localeCompare(a.date))
  sorted.set(file, sessions)
  return sessions
}

/** The values `used` gives for the sessions of `file`, each once, those of the newest session first. */
export function recent<T>(file: ShotbookFile, used: (s: Session) => readonly (T | undefined)[]): T[] {
  const values = newestFirst(file)
    .flatMap(used)
    .filter((v) => v !== undefined)
  return [...new Set(values)].slice(0, recentCount)
}

/** The faces, each once, that the discipline set on `group` is shot on, else the one set on its `session`; none once the group has left it open, or for one of the session that is no longer offered. */
export function facesFor(
  session: Session,
  group: Group | undefined,
  disciplines: readonly SuggestedDiscipline[],
): string[] {
  const isOpen = group?.leftOpen?.includes('disciplineId')
  const chosen = disciplines.find((d) =>
    group?.disciplineId === undefined
      ? !isOpen && !d.hidden && d.id === session.disciplineId
      : d.id === group.disciplineId,
  )
  return [...new Set(chosen?.targets.map((t) => t.faceId))]
}

/** The session and its groups before `group`, or all without one, the last first. The session has what was said last, for the next group: one in between goes by those before it. */
function saidBefore(session: Session, group: Group | undefined): Setup[] {
  const at = group ? session.groups.findIndex((g) => g.id === group.id) : session.groups.length
  const groups = session.groups.slice(0, at).toReversed()
  return at < session.groups.length - 1 ? [...groups, session] : [session, ...groups]
}

/** What may be suggested to `group`, or without one to `session`, the likeliest first. */
function sourcesFor(
  file: ShotbookFile,
  session: Session,
  group: Group | undefined,
  disciplines: readonly SuggestedDiscipline[],
): Setup[] {
  const sessions = newestFirst(file)
  const earlier = sessions.slice(sessions.findIndex((s) => s.id === session.id) + 1)
  const [faceId, ...others] = facesFor(session, group, disciplines)
  // with shots it is asked which of several faces they are on: another group does not know
  const isAsked = others.length > 0 && (group?.shots.length ?? 0) > 0
  return [
    ...(group?.suggestedFaceId === undefined ? [] : [{ faceId: group.suggestedFaceId }]),
    ...(faceId !== undefined && others.length === 0 ? [{ faceId }] : []),
    ...saidBefore(session, group).map((s) => (isAsked && s !== session ? withSetup(s, { faceId: undefined }) : s)),
    // the discipline says more of the face than another day does
    ...earlier
      .flatMap((s): Setup[] => [...s.groups.toReversed(), s])
      .map((s) => (faceId === undefined ? s : withSetup(s, { faceId: undefined }))),
  ]
}

/** `faceId`, or the face `discipline` has now where that is one it had before. */
const presentFace = (faceId: string | undefined, discipline: SuggestedDiscipline | undefined): string | undefined =>
  discipline?.earlier?.some((t) => t.faceId === faceId) ? discipline.targets[0]?.faceId : faceId

/**
 * What to suggest for each value that `group`, or without one `session`, does not have: the face a photo search
 * recognised, else the only face of the discipline set on the group or the session, else what the session and the groups
 * before it, then the next older session with such a value say; no face of an older session where a discipline is set, nor
 * of a group before it once `group` has shots and the discipline is shot on several faces. It
 * counts for nothing until the user confirms it; {@link offered} leaves out what the group has left open. What a discipline
 * is shot on comes from `disciplines`: with them, too, a face that the discipline had before gives way to the one it has
 * now, unless a photo shows it, and a hidden discipline is not suggested.
 */
export function suggestionsFor(
  file: ShotbookFile,
  session: Session,
  group?: Group,
  disciplines: readonly SuggestedDiscipline[] = [],
): Setup {
  const sources = sourcesFor(file, session, group, disciplines)
  const now: Setup = group ?? session
  const from = (key: keyof Setup): Setup => (now[key] === undefined && sources.find((s) => s[key] !== undefined)) || {}
  const { cartridgeId } = from('cartridgeId')
  const { distance } = from('distance')
  const { disciplineId } = from('disciplineId')
  // a session has no face to suggest one for
  const { faceId: used } = group ? from('faceId') : {}
  const shot = disciplines.find((d) => d.id === (now.disciplineId ?? disciplineId))
  // the shots of the group count from the face its own photo showed
  const isSeen = used === undefined || used === group?.suggestedFaceId
  const faceId = isSeen ? used : presentFace(currentFaceId(file, used), shot)
  return withSetup({}, { cartridgeId, faceId, distance, disciplineId: shot?.hidden ? undefined : disciplineId })
}

/** The part of `suggested` to offer: all but what `group` has left open. */
export function offered(suggested: Setup, group?: Pick<Group, 'leftOpen'>): Setup {
  const rest = { ...suggested }
  for (const key of group?.leftOpen ?? []) delete rest[key]
  return rest
}

export type SetupChange = { [K in SetupKey]?: Setup[K] | undefined }

/** `item` with each of `values` set, or taken away where it is undefined. */
export function withSetup<T extends Setup>(item: T, values: SetupChange): T {
  const next = { ...item, ...values }
  for (const key of setupKeys) if (next[key] === undefined) delete next[key]
  return next
}

/** The values the next target of a session is offered; the face is the one its photo shows. */
const nextKeys = ['cartridgeId', 'distance', 'disciplineId'] as const

/** What the next target of `session` is offered, all from one place, as values of several groups may not belong together: what the session itself says, else its last group with any of it. */
export function nextSetup(session: Session): Setup {
  const from = [session, ...session.groups.toReversed()].find((s) => nextKeys.some((key) => s[key] !== undefined))
  return withSetup({}, Object.fromEntries(nextKeys.map((key) => [key, from?.[key]])))
}

/** `after`, where its last group was just given another setup than in `before`, with that as its own setup: it is offered to the next group. A value the group does not have stays on offer, unless it is that of a group before it; one taken away there stays too. */
export function withNextSetup(before: Session, after: Session): Session {
  const [was, now] = [before.groups.at(-1), after.groups.at(-1)]
  if (!was || !now || was.id !== now.id) return after
  if (!nextKeys.some((key) => now[key] !== undefined && was[key] !== now[key])) return after
  const isOfAnother = (key: (typeof nextKeys)[number]) => after.groups.some((g) => g !== now && g[key] === after[key])
  const values = nextKeys.map((key) => [key, now[key] ?? (isOfAnother(key) ? undefined : after[key])])
  return withSetup(after, Object.fromEntries(values))
}

/** `group` with each of `values` set, or cleared where it is undefined: a cleared value stays open. */
export function withGroupSetup({ leftOpen = [], suggestedFaceId, ...group }: Group, values: SetupChange): Group {
  const open = setupKeys.filter((key) => (key in values ? values[key] === undefined : leftOpen.includes(key)))
  return {
    ...withSetup(group, values),
    // the user has said what the face is, or that it stays open
    ...(suggestedFaceId !== undefined && !('faceId' in values) && { suggestedFaceId }),
    ...(open.length > 0 && { leftOpen: open }),
  }
}

/** `group` with its face to be suggested or asked for again, where it was left open. */
export function withFaceAsked({ leftOpen = [], ...group }: Group): Group {
  const open = leftOpen.filter((key) => key !== 'faceId')
  return { ...group, ...(open.length > 0 && { leftOpen: open }) }
}

/** The face the shots of `group` count from: its own, else the one a photo search recognised, before the user confirms it. */
export const shotFaceId = ({ faceId, suggestedFaceId }: Group): string | undefined => faceId ?? suggestedFaceId

/** The face `group` keeps when a photo shows another: its own, and a recognised one once shots count from it. */
export const keptFaceId = (group: Group): string | undefined =>
  group.shots.length > 0 ? shotFaceId(group) : group.faceId

/** `group` with the face a photo search recognised to confirm, unless it keeps the one it has. */
export function withPhotoFace(group: Group, faceId: string | undefined): Group {
  if (faceId === undefined || keptFaceId(group) !== undefined) return group
  return { ...withFaceAsked(group), suggestedFaceId: faceId }
}
