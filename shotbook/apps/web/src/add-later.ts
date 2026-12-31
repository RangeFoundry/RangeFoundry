/** The sessions without a discipline, and what one answer sets on many of them at once. */
import { cartridgesOf, type Discipline, type FitCatalog, findById, type TargetFace } from '@rangefoundry/range-catalog'
import {
  disciplinesIn,
  firedIn,
  type Group,
  newestOf,
  type Session,
  type Setup,
  type ShotbookFile,
  shotsFired,
  testOf,
  withDiscipline,
  withSession,
} from '@rangefoundry/session-model'
import {
  distanceAmong,
  distanceFor,
  faceOn,
  groupTotal,
  sameRings,
  scoreOf,
  stageDistances,
} from '@rangefoundry/session-stats'
import { canBe } from './last-session.ts'
import { against, withOpenSet } from './open-values.ts'
import { againstHoles, bulletOf, holeClass } from './session-discipline.ts'
import { goingWith } from './suggestions.ts'

/** What is asked before the discipline, for the targets that lack it. */
export type LaterValues = Pick<Setup, 'distance' | 'cartridgeId'>

/** The bullets, m, that the holes on the photos speak for, by the id of the session and of the group. */
export type LaterBullets = ReadonlyMap<string, ReadonlyMap<string, number>>

/** What an answer is judged by. */
export interface LaterKnown {
  file: ShotbookFile
  catalog: FitCatalog
  bullets?: LaterBullets | undefined
}

/** Sessions on the same faces at the same distances, the newest first. */
export interface LaterRow {
  key: string
  faceIds: string[]
  /** None where no target has one. */
  distances: NonNullable<Group['distance']>[]
  sessions: Session[]
}

const shotIn = ({ groups }: Session): Group[] => groups.filter((g) => shotsFired(g) > 0)

/** Whether a discipline is shot on each of the faces, by the id of the face. */
function shotFaces(faces: readonly TargetFace[], disciplines: readonly Discipline[]): (id: string) => boolean {
  const named = new Set(disciplines.flatMap((d) => (d.hidden ? [] : d.targets.map((t) => t.faceId))))
  const known = new Map<string, boolean>()
  return (id) => {
    const face = findById(faces, id)
    const isShot =
      known.get(id) ??
      (face !== undefined &&
        face.rings.length > 0 &&
        (named.has(id) || faces.some((f) => named.has(f.id) && sameRings(f, face))))
    known.set(id, isShot)
    return isShot
  }
}

/** The sessions that lack only the discipline, the newest first: each target with shots has a face with rings that one is shot on, and it is no ladder or test. */
export function withoutDiscipline(
  { sessions }: ShotbookFile,
  { faces, disciplines }: Pick<FitCatalog, 'faces' | 'disciplines'>,
): Session[] {
  const isShot = shotFaces(faces, disciplines)
  return newestOf(sessions).filter((s) => {
    const shot = shotIn(s)
    return (
      s.disciplineId === undefined &&
      disciplinesIn(s).length === 0 &&
      testOf(s) === undefined &&
      shot.length > 0 &&
      shot.every((g) => g.faceId !== undefined && isShot(g.faceId))
    )
  })
}

/** One shot at several distances has none on purpose. */
const lacksDistance = (group: Group, session: Session): boolean =>
  distanceFor(group, session) === undefined && !group.leftOpen?.includes('distance')

const firedBy = (group: Group, file: ShotbookFile): string | undefined =>
  group.cartridgeId ?? firedIn(file, group)?.cartridgeId

/** `sessions` by their faces and distances, the row with the most of them first. */
export function laterRows(sessions: readonly Session[]): LaterRow[] {
  const rows = new Map<string, LaterRow>()
  for (const session of sessions) {
    const shot = shotIn(session)
    const faceIds = [...new Set(shot.flatMap((g) => g.faceId ?? []))].toSorted()
    const distances = [...new Set(shot.flatMap((g) => distanceFor(g, session) ?? []))].toSorted((a, b) => a - b)
    const key = [...faceIds, ...distances].join(' ')
    const row = rows.get(key) ?? { key, faceIds, distances, sessions: [] }
    row.sessions.push(session)
    rows.set(key, row)
  }
  return [...rows.values()].toSorted((a, b) => b.sessions.length - a.sessions.length)
}

/** `session` with `values` on its targets with shots that lack them. */
export function withLater(file: ShotbookFile, session: Session, values: LaterValues): Session {
  const { distance, cartridgeId } = values
  const idsOf = (lacks: (g: Group) => boolean) => new Set(shotIn(session).flatMap((g) => (lacks(g) ? g.id : [])))
  const at =
    distance === undefined
      ? session
      : withOpenSet(
          session,
          idsOf((g) => lacksDistance(g, session)),
          { distance },
        )
  if (cartridgeId === undefined) return at
  return withOpenSet(
    at,
    idsOf((g) => firedBy(g, file) === undefined),
    { cartridgeId },
  )
}

/** `session` as it is judged: its targets with shots, each at the distance that holds for it. */
const judged = (session: Session): Session => ({
  ...session,
  groups: shotIn(session).map((g) => {
    const distance = distanceFor(g, session)
    return distance === undefined ? g : { ...g, distance }
  }),
})

/** What most of `sessions` look like, to rank the disciplines by: the newest one with as many targets, shots and holes as the most have. */
export function usualOf(sessions: readonly Session[], { file, bullets }: LaterKnown): Session | undefined {
  const looks = (s: Session) =>
    shotIn(s)
      .map((g) => {
        const bullet = bulletOf(g, bullets?.get(s.id))
        return [g.faceId, firedBy(g, file), shotsFired(g), bullet && holeClass(bullet)].join(' ')
      })
      .toSorted()
      .join('\n')
  const all = [...Map.groupBy(sessions, looks).values()]
  return all.toSorted((a, b) => b.length - a.length)[0]?.[0]
}

/** Nearly every discipline of a face is shot elsewhere with something else by somebody: one in ten or fewer is no question. */
const isNearlyAll = (n: number, all: number): boolean => all - n <= all / 10

/** Whether the rules of `disciplines` tell cartridges apart: none is allowed by nearly all of them. */
function areToldByCartridge(disciplines: readonly Discipline[], { rules, cartridges }: FitCatalog): boolean {
  const ofRule = Map.groupBy(disciplines, (d) => rules.find((r) => r.disciplines.includes(d.id)))
  const uses = [...ofRule].flatMap(([rule, its]) => (rule ? [{ n: its.length, rule }] : []))
  const allowedBy = new Map<string, number>()
  for (const { n, rule } of uses)
    for (const { id } of cartridgesOf(rule, cartridges)) allowedBy.set(id, (allowedBy.get(id) ?? 0) + n)
  const ruled = uses.reduce((a, { n }) => a + n, 0)
  const most = Math.max(0, ...allowedBy.values())
  return !isNearlyAll(most, ruled)
}

/** What has to be known before a discipline is offered for `sessions`, which mostly look like `usual`: the distance where those that go with it are shot at several, then the cartridge where their rules tell it apart, or the score of the likeliest one, `first`, rests on it. */
export function laterNeeds(
  { sessions, usual, first }: { sessions: readonly Session[]; usual: Session; first?: string | undefined },
  values: LaterValues,
  { file, catalog, bullets }: LaterKnown,
): (keyof LaterValues)[] {
  const seen = judged(usual)
  const otherHoles = againstHoles(seen.groups, catalog, bullets?.get(usual.id))
  const goesWith = (known: LaterValues) => {
    // only what all of them have in common says which disciplines are left
    const groups = seen.groups.map(({ cartridgeId: _, distance, ...g }): Group => {
      const at = distance ?? known.distance
      return at === undefined ? g : { ...g, distance: at }
    })
    const goes = goingWith(groups, catalog)
    return catalog.disciplines.filter((d) => !d.hidden && !otherHoles.has(d.id) && goes(d).length === groups.length)
  }
  const faceIds = [...new Set(seen.groups.flatMap((g) => g.faceId ?? []))]
  const distancesOf = (d: Discipline) => {
    const on = new Set(faceIds.map((id) => faceOn(id, d, catalog.faces)))
    return stageDistances({ ...d, targets: d.targets.filter((t) => on.has(t.faceId)) }, catalog.faces)
  }
  const asksDistance = () => {
    const all = goesWith({}).map(distancesOf)
    // 25 yd are 25 m
    const uses = [...new Set(all.flat())].map(
      (m) => all.filter((ds) => ds.some((at) => distanceAmong([m], at) !== undefined)).length,
    )
    return !isNearlyAll(Math.max(0, ...uses), all.length)
  }
  const asksCartridge = () => {
    if (areToldByCartridge(goesWith(values), catalog)) return true
    if (first === undefined) return false
    const then = judged(withDiscipline(withLater(file, usual, values), first)).groups
    return then.some((g) => {
      const score = firedBy(g, file) === undefined ? scoreOf(g, catalog) : undefined
      return score && ('issue' in score ? score.issue.code === 'hole-size' : score.assumed?.hole !== undefined)
    })
  }
  const lacks = (of: (g: Group, s: Session) => boolean) => sessions.some((s) => shotIn(s).some((g) => of(g, s)))
  const isAt = lacks(lacksDistance) && asksDistance()
  // which disciplines are left is known once the distance is
  const isFired = (!isAt || values.distance !== undefined) && lacks((g) => firedBy(g, file) === undefined)
  return [...(isAt ? ['distance' as const] : []), ...(isFired && asksCartridge() ? ['cartridgeId' as const] : [])]
}

/** Whether `values` can be those of the targets of `session` that lack them: none has another cartridge, or holes that speak against this one. */
function canHave(session: Session, { cartridgeId }: LaterValues, { file, catalog, bullets }: LaterKnown): boolean {
  if (cartridgeId === undefined) return true
  const shot = shotIn(session)
  const lacking = shot.filter((g) => firedBy(g, file) === undefined)
  if (lacking.length === 0) return true
  const said = [session.cartridgeId, ...shot.map((g) => firedBy(g, file))]
  return (
    said.every((id) => id === undefined || id === cartridgeId) &&
    lacking.every((g) => !against(bulletOf(g, bullets?.get(session.id)), cartridgeId, catalog))
  )
}

/** What an answer does. */
export interface LaterEffect {
  /** The sessions it is for, as they are then. */
  set: Session[]
  /** Those that something speaks against: more shots than the programme, another cartridge or its holes, another face or distance. */
  out: Session[]
  /** How many of `set` get other rings. */
  changed: number
}

/** What `sessions` are once they were shot for the discipline `id` with `values`. */
export function laterEffect(
  sessions: readonly Session[],
  id: string,
  values: LaterValues,
  known: LaterKnown,
): LaterEffect {
  const { file, catalog, bullets } = known
  const can = (s: Session) =>
    canHave(s, values, known) &&
    canBe(id, judged(withLater(file, s, values)), {}, { file, catalog, bullets: bullets?.get(s.id) })
  const by = Map.groupBy(sessions, can)
  const pairs = (by.get(true) ?? []).map((was) => ({ was, now: withDiscipline(withLater(file, was, values), id) }))
  const isOther = ({ was, now }: (typeof pairs)[number]) =>
    was.groups.some((g, i) => {
      const [before, after] = [g, now.groups[i]].map((x) => x && groupTotal(x, catalog)?.rings)
      return before !== undefined && before !== after
    })
  return { set: pairs.map((p) => p.now), out: by.get(false) ?? [], changed: pairs.filter(isOther).length }
}

/** `file` with the sessions of an answer in place of those with their ids. */
export const withSessions = (file: ShotbookFile, sessions: readonly Session[]): ShotbookFile =>
  sessions.reduce((f, s) => withSession(f, s.id, () => s), file)

/** So many sessions without a discipline are worth a line. */
const lineFrom = 2

/** So many more bring it back once it was closed: who never gives a discipline does not close it after each visit. */
const backFrom = 5

/** Whether the line on `n` sessions without a discipline shows, which was closed when there were `closed`. */
export const showsLine = (n: number, closed: number | undefined): boolean =>
  n >= lineFrom && (closed === undefined || n >= closed + backFrom)
