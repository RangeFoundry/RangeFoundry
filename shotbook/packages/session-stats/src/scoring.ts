/** Ring scores of groups on their target faces, with the event and hole size the group's discipline and cartridge give. */
import {
  type Group,
  offered,
  type Session,
  type ShotbookFile,
  shotsFired,
  suggestionsFor,
} from '@rangefoundry/session-model'
import type { FaceEvent, FaceLength, ScoringFace } from '@rangefoundry/shot-groups'
import { si } from '@rangefoundry/units'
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

/** The score of `group` on `face` by the nearest of its events that can score it; without a distance only where all events give the same. */
function scoreByDistance(group: Group, face: ScoredFace, bullet: ReturnType<typeof bulletOf>): GroupScoreResult {
  const ruled = bullet === undefined ? face : withoutGauges(face)
  const scoreAs = ({ id }: { id: string }) => groupScore(group, ruled, { event: id, bullet })
  const unknown = groupScore(group, ruled, { bullet })
  if (group.distance !== undefined) {
    // without a bullet the event also gives the hole
    for (const event of nearestFirst(face, group.distance, bullet === undefined)) {
      const found = scoreAs(event)
      if (!('issue' in found)) return found
    }
    return unknown
  }
  const [first = unknown, ...others] = face.events.map(scoreAs)
  return others.every((other) => sameScore(first, other)) ? first : { issue: { code: 'no-distance', params: {} } }
}

/** `group` at the distance its discipline states for `face`, where the group has none of its own and that is the only one. */
function atItsDistance(group: Group, face: ScoredFace, { disciplines = [] }: ScoringRecords): Group {
  const { targets = [] } = disciplines.find((d) => d.id === group.disciplineId) ?? {}
  const [mm, ...others] = new Set(targets.flatMap((t) => (t.faceId === face.id ? (t.distance?.value ?? []) : [])))
  if (group.distance !== undefined || mm === undefined || others.length > 0) return group
  return { ...group, distance: si(mm / 1000) }
}

/** The score of {@link scoreOf}. */
function freshScore(group: Group, r: ScoringRecords): GroupScoreResult | undefined {
  const face = r.faces?.find((f) => f.id === group.faceId)
  if (!face || shotsFired(group) === 0) return undefined
  const chosen = eventOf(group, face, r)
  const bullet = bulletOf(group, r)
  return chosen
    ? groupScore(group, onItsSheet(chosen.face, group, r), { event: chosen.id, bullet })
    : scoreByDistance(atItsDistance(group, face, r), face, bullet)
}

// kept by group, which like a list of records is never changed but replaced: the list of sessions asks again each time it opens
const known = new WeakMap<Group, ScoringRecords & { score: GroupScoreResult | undefined }>()

/**
 * The ring score of `group` on its face: the event the group's discipline shoots on that face or one with the same rings, else the face's
 * event nearest the group's distance that can score it, of events about as near one of the face's own federation where the
 * event gives the hole. The hole is the gauge of the discipline's event; without one, the bullet
 * diameter of the cartridge, and the gauge of that nearest event only when that is unknown too.
 * Without a discipline or a distance, a face has a score only where all its events give the same.
 * Undefined without a face or a shot, or while the faces load.
 */
export function scoreOf(
  group: Group,
  { faces, disciplines, cartridges }: ScoringRecords,
): GroupScoreResult | undefined {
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

/** The pellet of an air gun, whose events need no word on it. */
const pellet = { id: 'pellet', bulletDiameter: { value: 4.5, unit: 'mm' } } as const

/** Whether the score of `group` rests on a hole nobody said: it has no cartridge, and the pellet of an air gun or the one used before would score with another hole than the event does. That one counts also where it is not offered, as beside a photo. The hole that the discipline of the group rules is no guess. */
export function cartridgeOpen(file: ShotbookFile, session: Session, group: Group, r: ScoringRecords): boolean {
  // a miss has no hole
  if (group.cartridgeId !== undefined || group.shots.length === 0) return false
  const now = scoreOf(group, r)
  if (!now || 'issue' in now) return false
  const isOther = (cartridgeId: string | undefined, cartridges = r.cartridges) => {
    const next = cartridgeId === undefined ? undefined : scoreOf({ ...group, cartridgeId }, { ...r, cartridges })
    return next !== undefined && !('issue' in next) && Math.abs(next.hole - now.hole) > 1e-9
  }
  return isOther(pellet.id, [pellet]) || isOther(suggestionsFor(file, session, group).cartridgeId)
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
