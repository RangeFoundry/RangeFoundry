/** What a group is shot with, what to suggest for it, and what was used lately. */
import type { Group, Session, ShotbookFile } from './model.ts'
import { firedIn, suggestibleAmmunition } from './own-ammunition.ts'
import { currentFaceId } from './own-face.ts'
import { ownWeapons } from './own-weapon.ts'

/** The values of a group's setup; here, apart from the schemas, so that a first screen does not load the validator. */
export const setupKeys = ['cartridgeId', 'faceId', 'distance', 'disciplineId', 'weaponId', 'ammunitionId'] as const

export type SetupKey = (typeof setupKeys)[number]

/** What a group is shot with. A session has all but the face, to suggest to its groups. The `lot` is one of its ammunition and goes with that. The position and the rest are no `SetupKey`: they are never suggested or asked for. */
export type Setup = Pick<Group, SetupKey | 'lot' | PlaceKey>

/** How a group is shot, apart from its setup keys. */
export const placeKeys = ['position', 'rest'] as const

type PlaceKey = (typeof placeKeys)[number]

/** The positions and the rests to choose from; any other text is the user's own. */
export const positions = ['prone', 'kneeling', 'standing', 'sitting'] as const
export const rests = ['unsupported', 'bipod', 'sandbag', 'rest', 'sling', 'machine rest'] as const

/** The position and the rest that `session` says for a new group. */
export const placeOf = ({ position, rest }: Setup): SetupChange => ({ position, rest })

/** What suggestions read of a discipline of the catalogue. */
export interface SuggestedDiscipline {
  id: string
  targets: readonly { faceId: string }[]
  /** The faces it had before: a saved group keeps them, a new one is not shot on them. */
  earlier?: readonly { faceId: string }[] | undefined
  /** No longer offered: a saved group keeps it, a new one gets none. */
  hidden?: boolean | undefined
}

/** Where a suggested value comes from: the photo of the group, the weapon or the ammunition set on it, the discipline set on it or its session, the target before in the session, what the session itself says for the next one, or an earlier session. */
export type SuggestionSource = 'photo' | 'weapon' | 'ammunition' | 'discipline' | 'before' | 'session' | 'earlier'

/** Most recent choices offered. */
const recentCount = 5

/** The sessions of each file sorted so far: the list of sessions asks for every group. A change makes a new file. */
const sorted = new WeakMap<ShotbookFile, Session[]>()

/** `sessions`, newest first; of one day, the session made last comes first. */
export const newestOf = (sessions: readonly Session[]): Session[] =>
  sessions.toReversed().toSorted((a, b) => b.date.localeCompare(a.date))

/** The sessions of `file` as {@link newestOf} orders them. */
export function newestFirst(file: ShotbookFile): readonly Session[] {
  const known = sorted.get(file)
  if (known) return known
  const sessions = newestOf(file.sessions)
  sorted.set(file, sessions)
  return sessions
}

/** The lots noted of the ammunition `ammunitionId`, each once, that of the newest session first. */
export const lotsOf = (file: ShotbookFile, ammunitionId: string): string[] => [
  ...new Set(
    newestFirst(file)
      .flatMap((s) => [...s.groups.toReversed(), s])
      .flatMap((x) => (x.ammunitionId === ammunitionId && x.lot !== undefined ? [x.lot] : [])),
  ),
]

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

/** The groups of `session` before `group`, or all without one. */
function groupsBefore({ groups }: Session, group: Group | undefined): Group[] {
  const at = groups.findIndex((g) => g.id === group?.id)
  return at < 0 ? groups : groups.slice(0, at)
}

/** Whether what `session` says for its next target is what the last group before `group`, or of all, was shot with: else the user has set it. */
export function isFromBefore(session: Session, key: SetupKey, group?: Group): boolean {
  const now: Setup = session
  const last = groupsBefore(session, group).findLast((g) => g[key] !== undefined)
  return last !== undefined && last[key] === now[key]
}

/** The lot of the ammunition that `session` says for `group`: that of the last group before it with ammunition, where that has the same, else that of the session, which is the one of its last group. */
export function lotFor(session: Session, group: Group): string | undefined {
  const last = groupsBefore(session, group).findLast((g) => g.ammunitionId !== undefined)
  return (last && last.ammunitionId === session.ammunitionId ? last : session).lot
}

/** What may be suggested, and where it comes from. */
interface Said {
  from: SuggestionSource
  setup: Setup
  /** The day of the earlier session that says it. */
  date?: string
}

/** The session and its groups before `group`, or all without one, the last first. The session has what was said last, for the next group: one in between goes by those before it. */
function saidBefore(session: Session, group: Group | undefined): Said[] {
  const groups = groupsBefore(session, group)
    .toReversed()
    .map((setup): Said => ({ from: 'before', setup }))
  const own: Said = { from: 'session', setup: session }
  return groups.length < session.groups.length - 1 ? [...groups, own] : [own, ...groups]
}

/** The cartridge of the ammunition or the weapon set on `item`. */
function saidByOwn(file: ShotbookFile, item: Setup): Said[] {
  const fired = firedIn(file, item)
  return fired ? [{ from: fired.from, setup: { cartridgeId: fired.cartridgeId } }] : []
}

/** What may be suggested to `group`, or without one to `session`, the likeliest first. */
function sourcesFor(
  file: ShotbookFile,
  session: Session,
  group: Group | undefined,
  disciplines: readonly SuggestedDiscipline[],
): Said[] {
  const sessions = newestFirst(file)
  const earlier = sessions.slice(sessions.findIndex((s) => s.id === session.id) + 1)
  const [faceId, ...others] = facesFor(session, group, disciplines)
  // with shots it is asked which of several faces they are on: another group does not know
  const isAsked = others.length > 0 && (group?.shots.length ?? 0) > 0
  return [
    ...saidByOwn(file, group ?? session),
    ...(group?.suggestedFaceId === undefined
      ? []
      : [{ from: 'photo' as const, setup: { faceId: group.suggestedFaceId } }]),
    ...(faceId !== undefined && others.length === 0 ? [{ from: 'discipline' as const, setup: { faceId } }] : []),
    ...saidBefore(session, group).map(({ from, setup }) => ({
      from,
      setup: isAsked && from === 'before' ? withSetup(setup, { faceId: undefined }) : setup,
    })),
    // the discipline says more of the face than another day does
    ...earlier.flatMap((s) =>
      [...s.groups.toReversed(), s].map((setup: Setup) => ({
        from: 'earlier' as const,
        setup: faceId === undefined ? setup : withSetup(setup, { faceId: undefined }),
        date: s.date,
      })),
    ),
  ]
}

/** `faceId`, or the face `discipline` has now where that is one it had before. */
const presentFace = (faceId: string | undefined, discipline: SuggestedDiscipline | undefined): string | undefined =>
  discipline?.earlier?.some((t) => t.faceId === faceId) ? discipline.targets[0]?.faceId : faceId

/** The id of the one of `own` that is still offered. */
const stillOwn = (own: readonly { id: string }[], id: string | undefined) => own.find((o) => o.id === id)?.id

/** The lot to offer of the own load `ammunitionId` on the day `on`: `last`, the one it was shot with on the day `since`, or the newest batch loaded after that. None loaded after the day itself. */
function newestLot(
  { ammunition = [] }: Pick<ShotbookFile, 'ammunition'>,
  ammunitionId: string | undefined,
  { on, since = '', last }: { on: string; since?: string | undefined; last?: string | undefined },
): string | undefined {
  const { batches = [] } = ammunition.find((a) => a.id === ammunitionId) ?? {}
  const later = batches.filter(({ loadedOn = '' }) => loadedOn > since && loadedOn <= on)
  return later.reduce((a, b) => ((b.loadedOn ?? '') >= (a?.loadedOn ?? '') ? b : a), later[0])?.lot ?? last
}

/** The lot to suggest with `ammunitionId`: `last`, which one of `sources` says, or where that is an earlier session, a batch loaded since. */
function lotSince(
  file: ShotbookFile,
  { on, ammunitionId, last }: { on: string; ammunitionId: string | undefined; last: string | undefined },
  sources: readonly Said[],
): string | undefined {
  const since = sources.find((s) => s.setup.ammunitionId !== undefined)?.date
  return since === undefined ? last : newestLot(file, ammunitionId, { on, since, last })
}

/** The lot to offer where the user picks the ammunition `ammunitionId` for `session`: the one used last there or before it, unless a batch was loaded since. */
export function lotToOffer(file: ShotbookFile, session: Session, ammunitionId: string): string | undefined {
  const used = (s: Session) => [...s.groups.toReversed(), s].find((x) => x.ammunitionId === ammunitionId)
  const here = used(session)
  if (here) return here.lot
  const sessions = newestFirst(file)
  const last = sessions.find((s) => s.id !== session.id && s.date <= session.date && used(s))
  return newestLot(file, ammunitionId, { on: session.date, since: last?.date, last: last && used(last)?.lot })
}

/**
 * What to suggest for each value that `group`, or without one `session`, does not have: the cartridge of the ammunition or the weapon it
 * has; the face a photo search recognised, else the only face of the discipline set on the group or the session, else what the session and the groups
 * before it, then the next older session with such a value say; no face of an older session where a discipline is set, nor
 * of a group before it once `group` has shots and the discipline is shot on several faces. It
 * counts for nothing until the user confirms it; {@link offered} leaves out what the group has left open. What a discipline
 * is shot on comes from `disciplines`: with them, too, a face that the discipline had before gives way to the one it has
 * now, unless a photo shows it, and a hidden discipline is not suggested; nor is a weapon or ammunition the user has deleted.
 */
export function suggestionsFor(
  file: ShotbookFile,
  session: Session,
  group?: Group,
  disciplines: readonly SuggestedDiscipline[] = [],
): Setup {
  const sources = sourcesFor(file, session, group, disciplines)
  const now: Setup = group ?? session
  const from = (key: SetupKey): Setup =>
    (now[key] === undefined && sources.find((s) => s.setup[key] !== undefined)?.setup) || {}
  const { cartridgeId } = from('cartridgeId')
  const { distance } = from('distance')
  const { weaponId } = from('weaponId')
  const { ammunitionId, lot: last } = from('ammunitionId')
  const { disciplineId } = from('disciplineId')
  // a session has no face to suggest one for
  const { faceId: used } = group ? from('faceId') : {}
  const shot = disciplines.find((d) => d.id === (now.disciplineId ?? disciplineId))
  // the shots of the group count from the face its own photo showed
  const isSeen = used === undefined || used === group?.suggestedFaceId
  const faceId = isSeen ? used : presentFace(currentFaceId(file, used), shot)
  return withSetup(
    {},
    {
      cartridgeId,
      faceId,
      distance,
      disciplineId: shot?.hidden ? undefined : disciplineId,
      weaponId: stillOwn(ownWeapons(file), weaponId),
      ammunitionId: stillOwn(suggestibleAmmunition(file), ammunitionId),
      lot: lotSince(file, { on: session.date, ammunitionId, last }, sources),
    },
  )
}

/** Where each value of {@link suggestionsFor} comes from. */
export function suggestionSources(
  file: ShotbookFile,
  session: Session,
  group?: Group,
  disciplines: readonly SuggestedDiscipline[] = [],
): { [K in SetupKey]?: SuggestionSource } {
  const sources = sourcesFor(file, session, group, disciplines)
  const of = (key: SetupKey) => {
    const from = sources.find((s) => s.setup[key] !== undefined)?.from
    return from === 'session' && isFromBefore(session, key, group) ? 'before' : from
  }
  return Object.fromEntries(setupKeys.map((key) => [key, of(key)]))
}

/** The part of `suggested` to offer: all but what `group` has left open. */
export function offered(suggested: Setup, group?: Pick<Group, 'leftOpen'>): Setup {
  return withSetup(
    {},
    partOf(
      suggested,
      setupKeys.filter((key) => !group?.leftOpen?.includes(key)),
    ),
  )
}

export type SetupChange = { [K in keyof Setup]?: Setup[K] | undefined }

/** What `setup` says for `keys`, undefined where it says nothing. The lot comes with its ammunition, and never without: who takes a part of a setup takes it here. */
export const partOf = (setup: SetupChange, keys: readonly SetupKey[]): SetupChange => ({
  ...Object.fromEntries(keys.map((key) => [key, setup[key]])),
  ...(keys.includes('ammunitionId') && { lot: setup.lot }),
})

/** A text as it is compared, such as a lot: capitals and spaces around it make no other one. */
export const plainText = (text: string | undefined): string | undefined => text?.trim().toLowerCase()

/** What a session says for its groups; the face is that of each group alone. */
const saidForAll = ({ faceId: _, ...setup }: Setup): SetupChange => ({
  ...partOf(
    setup,
    setupKeys.filter((key) => key !== 'faceId'),
  ),
  position: setup.position,
  rest: setup.rest,
})

/** `session` with what it tests, and what it and its groups were shot with, in `was`; all else stays as it is now, and so do groups made since. */
export const withSetupOf = ({ test: _now, ...session }: Session, was: Session): Session => ({
  ...withSetup(session, saidForAll(was)),
  ...(was.test && { test: was.test }),
  groups: session.groups.map((group) => {
    const before = was.groups.find((g) => g.id === group.id)
    if (!before) return group
    const { leftOpen: _, loadChange: __, holeFromPhoto: ___, ...rest } = group
    const { leftOpen, loadChange, holeFromPhoto } = before
    return {
      ...withSetup(rest, saidForAll(before)),
      ...(leftOpen && { leftOpen }),
      ...(loadChange && { loadChange }),
      ...(holeFromPhoto !== undefined && { holeFromPhoto }),
    }
  }),
})

/** `item` with each of `values` set, or taken away where it is undefined. A lot is set only with its ammunition, and goes with it. */
export function withSetup<T extends Setup>(item: T, values: SetupChange): T {
  const next = { ...item, ...values }
  for (const key of [...setupKeys, ...placeKeys]) if (next[key] === undefined) delete next[key]
  const isNew = 'ammunitionId' in values && ('lot' in values || values.ammunitionId !== item.ammunitionId)
  const lot = isNew ? values.lot : item.lot
  if (lot && next.ammunitionId !== undefined) next.lot = lot
  else delete next.lot
  return next
}

/** The hole read from the photo of `was`, where it still counts on the group `next`, once `values` are set: no cartridge says it, and the face is the one it was measured by. */
function keptHole(was: Group, values: SetupChange, next: Setup): Pick<Group, 'holeFromPhoto'> {
  const { holeFromPhoto, faceId, suggestedFaceId } = was
  const isMeasured = values.faceId === undefined || values.faceId === (faceId ?? suggestedFaceId)
  return holeFromPhoto !== undefined && next.cartridgeId === undefined && isMeasured ? { holeFromPhoto } : {}
}

/** `group` with each of `values` set, or cleared where it is undefined: a cleared value stays open. Shots keep a cleared face as `suggestedFaceId`: it is offered no longer, but their places may come from its rings. A change of the load goes with the ammunition it was one of, and the hole read from the photo once there is a cartridge, or another face than it was measured by. */
export function withGroupSetup(was: Group, values: SetupChange): Group {
  const { leftOpen = [], suggestedFaceId, loadChange, holeFromPhoto: _, ...group } = was
  const cleared = group.shots.length > 0 && values.faceId === undefined ? (group.faceId ?? suggestedFaceId) : undefined
  const measured = 'faceId' in values ? cleared : suggestedFaceId
  const next = withSetup(group, values)
  const isLoaded = next.ammunitionId === group.ammunitionId
  const open = setupKeys.filter((key) => (key in values ? values[key] === undefined : leftOpen.includes(key)))
  return {
    ...next,
    ...(loadChange && isLoaded && { loadChange }),
    ...keptHole(was, values, next),
    // gone once the user has said what the face is
    ...(measured !== undefined && { suggestedFaceId: measured }),
    ...(open.length > 0 && { leftOpen: open }),
  }
}

/** The discipline that all groups of `session` have, or without a group its own; undefined where they differ or one has none. */
export function disciplineOf({ disciplineId, groups: [first, ...others] }: Session): string | undefined {
  if (!first) return disciplineId
  return others.every((g) => g.disciplineId === first.disciplineId) ? first.disciplineId : undefined
}

/** The disciplines set on the groups of `session`, each once: one, but in older sessions. */
export const disciplinesIn = ({ groups }: Session): string[] => [
  ...new Set(groups.flatMap((g) => g.disciplineId ?? [])),
]

/** `session` with its discipline set, or cleared where it is undefined, on it and on all its groups; a set one ends its `test`, which has no rings. Changed at the group `at` of a session of several, it stays apart from the others: only those with the discipline of that group take it. */
export function withDiscipline(given: Session, disciplineId: string | undefined, at?: string): Session {
  const { test: _, ...untested } = given
  const session = disciplineId === undefined ? given : untested
  const was = disciplinesIn(session).length > 1 ? session.groups.find((g) => g.id === at) : undefined
  const takes = (g: Group) =>
    !was || g.id === at || (g.disciplineId !== undefined && g.disciplineId === was.disciplineId)
  return {
    ...withSetup(session, { disciplineId }),
    groups: session.groups.map((g) => (takes(g) ? withGroupSetup(g, { disciplineId }) : g)),
  }
}

/** What `session` tests, as long as no discipline is set on it or a group: then it has a table by load or ammunition in place of rings. */
export const testOf = (session: Session): Session['test'] =>
  session.disciplineId === undefined && disciplinesIn(session).length === 0 ? session.test : undefined

/** `session` shot as `test`, or as none: its discipline goes, on it and on all its groups. */
export function withTest(session: Session, test: Session['test']): Session {
  const { test: _, ...plain } =
    disciplinesIn(session).length > 0 || session.disciplineId ? withDiscipline(session, undefined) : session
  return { ...plain, ...(test && { test }) }
}

/** `session` with `values` set on its group `id`; the discipline among them holds for the whole session, as {@link withDiscipline} says. */
export function withSetupAt(session: Session, id: string, values: SetupChange): Session {
  const next = 'disciplineId' in values ? withDiscipline(session, values.disciplineId, id) : session
  return { ...next, groups: next.groups.map((g) => (g.id === id ? withGroupSetup(g, values) : g)) }
}

/** The discipline a new group of `session` takes over, first the one its groups share, as the page shows that: none that is no longer offered, as `disciplines` say; while they load only the shared one. */
export function nextDiscipline(session: Session, disciplines?: readonly SuggestedDiscipline[]): string | undefined {
  const shared = disciplineOf(session)
  if (!disciplines) return shared
  const id = shared ?? session.disciplineId
  return disciplines.some((d) => d.id === id && d.hidden) ? undefined : id
}

/** `group` with `asked`, by default its face, to be suggested or asked for again, where it was left open. */
export function withAsked(group: Group, asked: SetupKey = 'faceId'): Group {
  const { leftOpen = [], ...rest } = group
  const open = leftOpen.filter((key) => key !== asked)
  return open.length > 0 ? { ...group, leftOpen: open } : rest
}

/** The face whose rings may have measured the shots of `group`, also once the user has cleared it. */
export const measuredFaceId = ({ faceId, suggestedFaceId }: Group): string | undefined => faceId ?? suggestedFaceId

/** The face the shots of `group` count from: its own, else the one a photo search recognised, before the user confirms or clears it. */
export const shotFaceId = (group: Group): string | undefined =>
  group.leftOpen?.includes('faceId') ? group.faceId : measuredFaceId(group)

/** The face `group` keeps when a photo shows another: its own, and a recognised one once shots count from it. */
export const keptFaceId = (group: Group): string | undefined =>
  group.shots.length > 0 ? shotFaceId(group) : group.faceId

/** `group` with the face a photo search recognised to confirm, unless it keeps the one it has. */
export function withPhotoFace(group: Group, faceId: string | undefined): Group {
  if (faceId === undefined || keptFaceId(group) !== undefined) return group
  return { ...withAsked(group), suggestedFaceId: faceId }
}
