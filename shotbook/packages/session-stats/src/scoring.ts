/** Ring scores of groups on their target faces, with the event and hole size the group's discipline and cartridge give. */
import {
  type Group,
  measuredFaceId,
  offered,
  type Session,
  type ShotbookFile,
  shotsFired,
  suggestionsFor,
} from '@rangefoundry/session-model'
import type { FaceEvent, FaceGroupScore, FaceLength, ScoringFace } from '@rangefoundry/shot-groups'
import { type Si, si } from '@rangefoundry/units'
import type { Summary } from './compare.ts'
import {
  countedShots,
  type Faces,
  faceOf,
  type GroupScoreResult,
  type GroupStats,
  groupScore,
  groupStats,
  type Score,
  scoreTotal,
} from './stats.ts'

/** What scoring reads of a target face: also the distance of each event, mm, and whose it is, by default the face's federation. */
export interface ScoredFace extends ScoringFace {
  readonly id: string
  readonly federation?: string | undefined
  readonly events: readonly (FaceEvent & { readonly distance: FaceLength; readonly federation?: string | undefined })[]
}

interface ScoredTarget {
  faceId: string
  eventId?: string | undefined
}

/** What scoring and the results of a session read of a discipline: its programme too. */
export interface ScoredDiscipline {
  id: string
  tenths?: boolean | undefined
  /** How many shots count, the best ones, where that is not all of them. */
  best?: number | undefined
  targets: readonly (ScoredTarget & {
    /** The distance of the stage where the discipline states it, else that of its event. */
    distance?: FaceLength | undefined
    stage?: string | undefined
    shots?: number | undefined
    alsoScoredAs?: string | undefined
    /** Only the targets of one number are added up. */
    choice?: number | undefined
  })[]
  /** With `now`, the shots count for the stage on that face. */
  earlier?: readonly (ScoredTarget & { now?: string | undefined })[] | undefined
}

/** The catalogue records scoring reads, such as those of `@rangefoundry/range-catalog`; lengths in mm. */
export interface ScoringRecords {
  faces?: readonly ScoredFace[] | undefined
  disciplines?: readonly ScoredDiscipline[] | undefined
  cartridges?: readonly { id: string; bulletDiameter?: FaceLength | undefined }[] | undefined
}

const findById = <T extends { id: string }>(records: readonly T[], id: string) => records.find((r) => r.id === id)

/** `face` for an event taken by its distance alone, which may be shot with another calibre: its rules stay, its gauge goes. */
const withoutGauges = (face: ScoredFace): ScoredFace => ({
  ...face,
  events: face.events.map(({ gauge: _, ...event }) => event),
})

/** The bullet diameter of the group's cartridge. */
function bulletOf({ cartridgeId }: Group, { cartridges = [] }: ScoringRecords) {
  const cartridge = cartridgeId === undefined ? undefined : findById(cartridges, cartridgeId)
  return cartridge?.bulletDiameter && si<'length'>(cartridge.bulletDiameter.value / 1000)
}

/** Whether two events count every shot of a group alike, or neither can. */
function sameScore(a: GroupScoreResult, b: GroupScoreResult): boolean {
  if ('issue' in a || 'issue' in b) return 'issue' in a && 'issue' in b
  return a.score.shots.every((s, i) => {
    const other = b.score.shots[i]
    return s.value === other?.value && s.decimal === other.decimal && s.innerTen === other.innerTen
  })
}

const ringsOf = (f: Pick<ScoredFace, 'rings'>) => f.rings.map((r) => `${r.value}:${r.diameter.value}`).join(' ')

/** Whether two faces have the same rings, in the same size. */
export const sameRings = (a: Pick<ScoredFace, 'rings'>, b: Pick<ScoredFace, 'rings'>): boolean =>
  ringsOf(a) === ringsOf(b)

/**
 * The event the group's discipline shoots on `face`, and `face` with it. Where the discipline names only another face with
 * the same rings, that one's event counts on `face`: a group keeps its face when the catalogue learns of the right one.
 * With other rings or another sheet, the discipline names the face among its `earlier` targets.
 */
function eventOf(
  { disciplineId }: Group,
  face: ScoredFace,
  { faces = [], disciplines = [] }: ScoringRecords,
): { id: string; face: ScoredFace } | undefined {
  const discipline = disciplines.find((d) => d.id === disciplineId)
  const targets = discipline ? [...discipline.targets, ...(discipline.earlier ?? [])] : []
  const on = (id: string) => targets.find((t) => t.faceId === id)
  const named = on(face.id) ? face : faces.find((f) => on(f.id) && sameRings(f, face))
  const id = named && on(named.id)?.eventId
  return named && id !== undefined ? { id, face: { ...face, events: named.events } } : undefined
}

/** `face`; where it is an `earlier` one of the discipline that stood for a face with the same rings, on the sheet of that one. */
function onItsSheet(face: ScoredFace, { disciplineId = '' }: Group, r: ScoringRecords): ScoredFace {
  const discipline = findById(r.disciplines ?? [], disciplineId)
  if (!discipline?.earlier?.some((t) => t.faceId === face.id && t.now === undefined)) return face
  const meant = r.faces?.find((f) => discipline.targets.some((t) => t.faceId === f.id) && sameRings(f, face))
  return meant ? { ...face, paper: meant.paper } : face
}

/**
 * The events of `face`, those nearest `distance`, m, first. With `ownFirst`, those within a tenth of the distance are
 * equally near, and the ones of the face's own federation lead.
 */
function nearestFirst({ events, federation }: ScoredFace, distance: number, ownFirst: boolean): ScoredFace['events'] {
  type Event = ScoredFace['events'][number]
  // catalogue lengths are mm
  const away = (e: Event) => Math.abs(e.distance.value / 1000 - distance)
  const leads = (e: Event) => ownFirst && away(e) <= distance / 10 && (e.federation ?? federation) === federation
  return events.toSorted((a, b) => Number(leads(b)) - Number(leads(a)) || away(a) - away(b))
}

/** What a score rests on that nobody said, and that other rings could come from. */
export interface Assumed {
  /** Holes of another size that is shot on the face would score otherwise: this one, m, is the smallest usual there, or `fromPhoto`. */
  hole?: Si<'length'> | undefined
  /** The hole was read from the photo of the shots. */
  fromPhoto?: true | undefined
  /** Some rules shot on the face count the hole otherwise: by its edge, as most do. */
  byEdge?: true | undefined
}

/** A score, and what of it is {@link Assumed}. */
export type AssumedScore = FaceGroupScore & { assumed?: Assumed | undefined }

/** A group's ring score on its face with what it assumes, or why it has none. */
export type GroupScoring = AssumedScore | Extract<GroupScoreResult, { issue: unknown }>

/** The bullets of most guns, mm: .22, .30, 9 mm and .45. */
const commonBullets = [5.6, 7.82, 9.03, 11.43]

/** The pellet of an air gun and the usual ball of a musket, mm. */
const [pellet, ball] = [4.5, 14.7]

/** The holes of `face` that its `events`, which count them alike, are shot with, m, the smallest first: their gauges, and the common bullets where most of them name none. Last come those that only some shoot there, never the one assumed: the pellet where an event up to 12 m names no gauge, and the ball where there is one for muskets. */
function usualHoles(events: readonly FaceEvent[], face: ScoredFace): Si<'length'>[] {
  const gauges = events.flatMap((e) => e.gauge?.value ?? [])
  const all = 2 * gauges.length > events.length ? gauges : [...gauges, ...commonBullets]
  const some = [
    ...(face.events.some((e) => !e.gauge && e.distance.value <= 12_000) ? [pellet] : []),
    // in every language of the catalogue, as `dsb-muskete-50-m`
    ...(face.events.some((e) => e.id.includes('musket')) ? [ball] : []),
  ]
  return [...new Set([...all.toSorted((a, b) => a - b), ...some])].map((mm) => si(mm / 1000))
}

const kindOf = (event: FaceEvent | undefined) => event?.scoring ?? 'touch'

/** How a hole counts on a face with `events`: as in all of them, else by its edge where most say so; undefined where nothing is usual. */
function usualKind(events: readonly FaceEvent[]): ReturnType<typeof kindOf> | undefined {
  const kinds = events.map(kindOf)
  const [first = 'touch'] = kinds
  if (kinds.every((k) => k === first)) return first
  return 2 * kinds.filter((k) => k === 'touch').length > kinds.length ? 'touch' : undefined
}

const isScored = (r: GroupScoreResult): r is FaceGroupScore => !('issue' in r)

/** Whether each shot has the same ring in both. */
const sameValues = (a: FaceGroupScore, b: FaceGroupScore): boolean =>
  a.score.shots.every((s, i) => s.value === b.score.shots[i]?.value)

/** `scored` without the tenths and the inner tens that not all `others` give: its rings alone are sure. */
function sureOf(scored: FaceGroupScore, others: readonly FaceGroupScore[]): FaceGroupScore {
  const shots = scored.score.shots.map((s, i) => ({
    ...s,
    innerTen: s.innerTen && others.every((o) => o.score.shots[i]?.innerTen),
  }))
  const lost = scored.score.shots.filter((s, i) => s.innerTen && !shots[i]?.innerTen).length
  const score = { ...scored.score, shots, innerTenCount: scored.score.innerTenCount - lost }
  if (others.every((o) => o.score.shots.every((s, i) => s.decimal === shots[i]?.decimal))) return { ...scored, score }
  const { decimalTotal: _, ...rings } = score
  return { ...scored, score: { ...rings, shots: shots.map(({ decimal: __, ...s }) => s) } }
}

/** The score of `group` on `face` where its `events` do not settle it: with the `bullet`, else the smallest of the usual holes, and by what is usual of the rules; it says so where another one gives other rings, or tenths where these count. Undefined where the rules give other rings and none is usual. */
function assumedScore(
  group: Group,
  face: ScoredFace,
  events: ScoredFace['events'],
  { bullet, inTenths }: Pick<ScoredWith, 'bullet' | 'inTenths'>,
): GroupScoring | undefined {
  const known = usualKind(events)
  const kind = known ?? 'touch'
  const usual = events.filter((e) => kindOf(e) === kind)
  const ruled = withoutGauges(face)
  const by = (event: FaceEvent | undefined, hole: Si<'length'>) =>
    groupScore(group, ruled, { event: event?.id, bullet: hole })
  const [hole, ...otherHoles] = bullet === undefined ? usualHoles(usual, face) : [bullet]
  if (hole === undefined) return undefined
  const scored = by(usual[0], hole)
  if (!isScored(scored)) return scored
  const withOthers = otherHoles.map((h) => by(usual[0], h)).filter(isScored)
  const otherRules = [...new Map(events.map((e) => [kindOf(e), e])).values()].filter((e) => kindOf(e) !== kind)
  const byOthers = otherRules.map((e) => by(e, hole)).filter(isScored)
  const differs = (o: FaceGroupScore) => !(inTenths ? sameScore(scored, o) : sameValues(scored, o))
  const assumed: Assumed = {
    ...(withOthers.some(differs) && { hole }),
    ...(byOthers.some(differs) && { byEdge: true }),
  }
  if (assumed.byEdge && known === undefined) return undefined
  return Object.keys(assumed).length > 0 ? { ...scored, assumed } : sureOf(scored, [...withOthers, ...byOthers])
}

/** What a score is worked out with. */
interface ScoredWith {
  /** Of the cartridge, or as the photo shows it. */
  bullet: Si<'length'> | undefined
  /** The cartridge says it. */
  isSaid: boolean
  /** The discipline counts tenths. */
  inTenths: boolean
}

/** `scored`, by an event taken for its distance alone, with what that assumes: the hole of its gauge, and that no other event as near counts the hole otherwise. With a cartridge it assumes nothing. */
function withAssumed(
  scored: FaceGroupScore,
  event: ScoredFace['events'][number],
  { group, face, bullet, isSaid, inTenths }: ScoredWith & { group: Group; face: ScoredFace },
): AssumedScore {
  if (isSaid || kindOf(event) !== 'touch') return scored
  const near = face.events.filter((e) => e.distance.value === event.distance.value)
  const ruled = withoutGauges(face)
  const hole = si<'length'>(scored.hole)
  const by = (e: FaceEvent, size = hole) => groupScore(group, ruled, { event: e.id, bullet: size })
  const differs = (o: FaceGroupScore) => !(inTenths ? sameScore(scored, o) : sameValues(scored, o))
  const touching = face.events.filter((e) => kindOf(e) === 'touch')
  const holes = bullet === undefined ? usualHoles(touching, face) : []
  const withOthers = holes.map((h) => by(event, h)).filter(isScored)
  const byOthers = near.flatMap((e) => (kindOf(e) === 'touch' ? [] : by(e))).filter(isScored)
  const assumed: Assumed = {
    ...(withOthers.some(differs) && { hole }),
    ...(byOthers.some(differs) && { byEdge: true }),
  }
  return Object.keys(assumed).length > 0 ? { ...scored, assumed } : sureOf(scored, [...withOthers, ...byOthers])
}

/** The score of `group` on `face` by the nearest of its events that can score it; without a distance that of all its events, or the usual one. */
function scoreByDistance(group: Group, face: ScoredFace, how: ScoredWith): GroupScoring {
  const { bullet } = how
  const ruled = bullet === undefined ? face : withoutGauges(face)
  const scoreAs = ({ id }: { id: string }) => groupScore(group, ruled, { event: id, bullet })
  if (group.distance !== undefined) {
    // without a bullet the event also gives the hole
    for (const event of nearestFirst(face, group.distance, bullet === undefined)) {
      const found = scoreAs(event)
      if (isScored(found)) return withAssumed(found, event, { group, face, ...how })
    }
  }
  const [first = groupScore(group, ruled, { bullet }), ...others] = face.events.map(scoreAs)
  if (isScored(first) && others.every((other) => sameScore(first, other))) return first
  return assumedScore(group, face, face.events, how) ?? { issue: { code: 'no-distance', params: {} } }
}

/** `group` at the distance its discipline states for `face`, where the group has none of its own and that is the only one. */
function atItsDistance(group: Group, face: ScoredFace, { disciplines = [] }: ScoringRecords): Group {
  const { targets = [] } = disciplines.find((d) => d.id === group.disciplineId) ?? {}
  const [mm, ...others] = new Set(targets.flatMap((t) => (t.faceId === face.id ? (t.distance?.value ?? []) : [])))
  if (group.distance !== undefined || mm === undefined || others.length > 0) return group
  return { ...group, distance: si(mm / 1000) }
}

/** The score of `group` with its cartridge, or without one with the `read` hole. */
function scoreWith(group: Group, r: ScoringRecords, read?: Si<'length'>): GroupScoring | undefined {
  const face = r.faces?.find((f) => f.id === group.faceId)
  if (!face || shotsFired(group) === 0) return undefined
  const chosen = eventOf(group, face, r)
  const said = bulletOf(group, r)
  const how = { bullet: said ?? read, isSaid: said !== undefined, inTenths: countsTenths(group, r) }
  if (!chosen) return scoreByDistance(atItsDistance(group, face, r), face, how)
  const sheet = onItsSheet(chosen.face, group, r)
  const scored = groupScore(group, sheet, { event: chosen.id, bullet: how.bullet })
  if (isScored(scored) || scored.issue.code !== 'hole-size') return scored
  // its rule is known, and only the hole is not
  const rule = sheet.events.find((e) => e.id === chosen.id)
  const usual = sheet.events.filter((e) => kindOf(e) === kindOf(rule))
  return assumedScore(group, sheet, rule ? [rule, ...usual] : usual, how)
}

/** The score of {@link scoreOf}: the hole read from the photo counts only where one would be assumed without it. */
function freshScore(group: Group, r: ScoringRecords): GroupScoring | undefined {
  const { holeFromPhoto: hole } = group
  const score = scoreWith(group, r)
  if (hole === undefined || !score || !isScored(score) || score.assumed?.hole === undefined) return score
  const read = scoreWith(group, r, hole)
  return read && isScored(read) ? { ...read, assumed: { ...read.assumed, hole, fromPhoto: true } } : score
}

/** `group` with the `hole`, m, that its photo clearly shows, as {@link Group.holeFromPhoto}: only where it gives other rings than the one assumed without it, by the face the photo shows until that is confirmed. */
export function withPhotoHole(group: Group, hole: number | undefined, r: ScoringRecords): Group {
  const { holeFromPhoto: _, ...plain } = group
  if (hole === undefined) return plain
  const read = { ...plain, holeFromPhoto: si<'length'>(hole) }
  const faceId = measuredFaceId(group)
  const [without, withIt] = [plain, read].map((g) => scoreOf({ ...g, ...(faceId !== undefined && { faceId }) }, r))
  const isOther = without && withIt && isScored(without) && isScored(withIt) && !sameValues(without, withIt)
  return isOther ? read : plain
}

// kept by group, which like a list of records is never changed but replaced: the list of sessions asks again each time it opens
const known = new WeakMap<Group, ScoringRecords & { score: GroupScoring | undefined }>()

/**
 * The ring score of `group` on its face: the event the group's discipline shoots on that face or one with the same rings, else the face's
 * event nearest the group's distance that can score it, of events about as near one of the face's own federation where the
 * event gives the hole. The hole is the gauge of the discipline's event; without one, the bullet
 * diameter of the cartridge, and the gauge of that nearest event only when that is unknown too.
 * Where that leaves the hole or the rule open, the score is by the hole read from the photo and what is usual on the face, and says what it assumes where
 * that changes the rings; a face without a usual rule has no score then.
 * Undefined without a face or a shot, or while the faces load.
 */
export function scoreOf(group: Group, { faces, disciplines, cartridges }: ScoringRecords): GroupScoring | undefined {
  const last = known.get(group)
  if (last && last.faces === faces && last.disciplines === disciplines && last.cartridges === cartridges)
    return last.score
  const score = freshScore(group, { faces, disciplines, cartridges })
  known.set(group, { faces, disciplines, cartridges, score })
  return score
}

/** The statistics of `group`, each shot from its bull of the face once the faces load. */
export const statsOf = (group: Group, { faces = [] }: ScoringRecords): GroupStats =>
  groupStats(group, undefined, faceOf(group, faces))

/** Whether shots of `group` score: on its face, or on one that its discipline is shot on. */
export function canScore({ faceId, disciplineId }: Group, { faces = [], disciplines = [] }: ScoringRecords): boolean {
  const ids =
    faceId === undefined ? disciplines.find((d) => d.id === disciplineId)?.targets.map((t) => t.faceId) : [faceId]
  return faces.some((f) => ids?.includes(f.id) && f.rings.length > 0)
}

/** Whether the discipline of `group` counts tenths; without one, whole rings count. */
export const countsTenths = ({ disciplineId }: Group, { disciplines = [] }: ScoringRecords): boolean =>
  disciplineId !== undefined && findById(disciplines, disciplineId)?.tenths === true

/** The total of `group`, or undefined when it does not score. */
export function groupTotal(group: Group, r: ScoringRecords): Score | undefined {
  const s = scoreOf(group, r)
  return s && !('issue' in s) ? scoreTotal(s, countsTenths(group, r)) : undefined
}

/** The sum of `scores`, or undefined without one: in tenths only where every one of them has tenths, and counted in tenths only where every discipline counts them. */
export function sumOf(scores: readonly Score[]): Score | undefined {
  if (scores.length === 0) return undefined
  const tenths = scores.flatMap((s) => s.tenths ?? [])
  return {
    rings: scores.reduce((a, s) => a + s.rings, 0),
    tenths: tenths.length < scores.length ? undefined : Math.round(tenths.reduce((a, x) => a + x, 0) * 10) / 10,
    countsTenths: scores.every((s) => s.countsTenths),
  }
}

/** The points per shot over all scored ones of `groups`, as `compare` takes them: in whole rings, and in tenths where every scored group has them. */
export function pointsPerShot(
  groups: readonly Group[],
  r: ScoringRecords,
): Pick<Summary, 'score' | 'scoreTenths' | 'countsTenths'> {
  const scored = groups.flatMap((g) => {
    const [total, shotCount] = [groupTotal(g, r), countedShots(statsOf(g, r))]
    return total === undefined || shotCount === 0 ? [] : [{ ...total, shotCount }]
  })
  const sum = sumOf(scored)
  if (!sum) return {}
  const shotCount = scored.reduce((a, s) => a + s.shotCount, 0)
  return {
    score: { value: si(sum.rings / shotCount) },
    scoreTenths: sum.tenths === undefined ? undefined : { value: si(sum.tenths / shotCount) },
    countsTenths: sum.countsTenths,
  }
}

/** Whether the rings of `group` rest on something nobody said: what the score {@link Assumed}, or that it was not shot with the cartridge used before, where that would give other rings, or tenths where these count. That one counts also where it is not offered, as beside a photo. The hole that the discipline of the group rules is no guess. */
export function cartridgeOpen(file: ShotbookFile, session: Session, group: Group, r: ScoringRecords): boolean {
  const now = scoreOf(group, r)
  if (!now || 'issue' in now) return false
  if (now.assumed) return true
  // a miss has no hole
  if (group.cartridgeId !== undefined || group.shots.length === 0) return false
  const { cartridgeId } = suggestionsFor(file, session, group)
  const next = cartridgeId === undefined ? undefined : scoreOf({ ...group, cartridgeId }, r)
  if (!next || 'issue' in next) return false
  return !(countsTenths(group, r) ? sameScore(now, next) : sameValues(now, next))
}

/** Whether `group` has shots that count but no score yet, as its face, its distance or the hole is not given: its session or its discipline, also one only suggested, speaks of a face with rings. Shots on plain paper wait for none, whatever an earlier session was shot on, nor do those whose face the user has cleared. */
export function awaitsScore(file: ShotbookFile, session: Session, group: Group, r: ScoringRecords): boolean {
  if (countedShots(statsOf(group, r)) === 0) return false
  if (group.faceId !== undefined) {
    const score = scoreOf(group, r)
    return score !== undefined && 'issue' in score && ['no-distance', 'hole-size'].includes(score.issue.code)
  }
  if (group.leftOpen?.includes('faceId')) return false
  const said = suggestionsFor({ ...file, sessions: [session] }, session, group, r.disciplines)
  return canScore({ ...group, ...offered(said, group) }, r)
}

/** Whether the sizes of `group` rest on a face nobody confirmed: a sheet of several bulls that a photo search recognised. */
export const faceOpen = (group: Group, { faces }: { faces?: Faces | undefined }): boolean =>
  group.faceId === undefined && group.shots.length > 0 && (faceOf(group, faces).bulls?.length ?? 0) > 1
