/** Group, velocity and pooled statistics of the session model on top of shot-groups and statistics: values in SI typed with `Si<kind>`, sizes also as the angle they subtend at the group's distance; no IO, no formatting. */
import { type Group, type Point, type Session, type Shot, shotFaceId } from '@rangefoundry/session-model'
import {
  type CompassPoint,
  dispersionEllipse,
  type FaceGroupScore,
  type GroupEllipse,
  type GroupIssue,
  type GroupStatistics,
  groupStatistics,
  onBulls,
  type PooledValues,
  pooledGroupStatistics,
  type ScoringFace,
  scoreGroupOnFace,
  subtendedAngle,
  timesAt,
} from '@rangefoundry/shot-groups'
import {
  type Diagnostic,
  InputError,
  need,
  velocityStatistics,
  velocityStatisticsWithin,
} from '@rangefoundry/statistics'
import { conversions, type QuantityKind, type Si, si } from '@rangefoundry/units'
import { type Scatter, scatterOf } from './difference-test.ts'

export { timesAt }

/** Below this many included shots, sizes are a weak estimate: `smallSample` is set. */
export const smallSampleShots = 5

/** Whether the mean radius of a group of `shots` reads clearly low, as its CEP does: by √((n - 1) / n), 18 % at 3 shots and 11 % at 5. In a session the shots of each group count, not their total; its CEP reads low by the total. */
export const readsLow = (shots: number): boolean => shots >= 3 && shots <= 5

/** Below this many included shots, the ellipses of the SD are uncertain. */
export const fewForEllipse = 10

/** From so many hits on a map shows where they are densest; below, two areas are chance too often, and the bell curve of the spread stands for them. */
export const fromHits = 50

/** So many hits are drawn on their map; of more only those outside its areas. */
export const mostOnMap = 100

/** Two-sided confidence interval in SI. */
export interface Range<K extends QuantityKind> {
  lower: Si<K>
  upper: Si<K>
}

/** An angle in rad, and the same angle in MOA and in mil (milliradian). */
export interface Angular {
  angle: Si<'angle'>
  moa: number
  mil: number
}

/** A length on the target, m, with the angle it subtends at the group's distance, when that is known. */
export interface Size extends Partial<Angular> {
  length: Si<'length'>
}

/** A pooled size: `length` only when every pooled group has the same distance. */
export type PooledSize = Angular & { length?: Si<'length'> }

/** Group centre minus point of aim, on a face with several bulls each shot from its nearest bull; `compass` with N up, `centre` when they coincide. */
export interface AimOffset {
  /** Horizontal, right positive. */
  dx: Size
  /** Vertical, up positive. */
  dy: Size
  distance: Size
  compass: CompassPoint
}

/** Where the values of a group lie on the target, m, to draw them: on a face with several bulls all from the centre of one bull, as they are counted. */
export interface GroupShape {
  /** The shots that count. */
  shots: Point[]
  aim: Point
  centre: Point
  /** The two shots of the extreme spread. */
  spread?: readonly [Point, Point] | undefined
  /** Width and height, about the shots. */
  box?: { left: number; right: number; bottom: number; top: number } | undefined
  /** 1 SD along the longest direction of the group and across it. */
  ellipse?: GroupEllipse | undefined
}

/** Velocity values of one string, m/s; intervals valid for normally distributed velocities. */
export interface VelocityStats {
  count: number
  mean: Si<'velocity'>
  /** From 2 shots, divisor n - 1. */
  standardDeviation?: Si<'velocity'>
  extremeSpread: Si<'velocity'>
  min: Si<'velocity'>
  max: Si<'velocity'>
  confidenceLevel: number
  /** Student t interval of the mean, from 2 shots. */
  meanInterval?: Range<'velocity'>
  /** Chi-square interval of the standard deviation, from 3 shots. */
  standardDeviationInterval?: Range<'velocity'>
}

/** The included velocities: the string without cold-bore shots, and the cold-bore shots apart. */
export interface VelocityPart {
  velocity?: VelocityStats | undefined
  /** What the test of the velocity SD reads. */
  velocityScatter?: Scatter | undefined
  /** The included cold-bore velocities. */
  coldBore: Si<'velocity'>[]
  /** In a session, the groups with velocities: from 2 on, the standard deviation is within groups. */
  stringCount?: number
  /** In a session, its velocities are of several cartridges, or of groups that do not all say theirs: a mean and an extreme spread over all of them describe nothing. */
  mixedCartridges?: true
}

/** Statistics of one group; excluded shots, and sighting shots on a face with bulls for them, are left out of every value. A size needs 2 included shots, the aim offset 1. */
export interface GroupStats extends VelocityPart {
  id: string
  distance?: Si<'length'> | undefined
  /** The included shots; velocities are not in it. */
  shotCount: number
  excludedCount: number
  /** Shots on a bull for sighting shots, excluded ones too; neither in `shotCount` nor in `excludedCount`. */
  sighterCount: number
  /** Shots that missed the paper: they count 0 in a score, and in no size. */
  missCount: number
  /** Fewer than `smallSampleShots` included shots. */
  smallSample: boolean
  /** Some included shot is {@link isMeasured}: the sizes are no finer than that one. */
  measured?: boolean | undefined
  /** So many included shots have an estimated place, on that of another, as nobody can place them in a torn hole: what counts from all places is about so. */
  estimated?: number | undefined
  confidenceLevel: number
  extremeSpread?: Size | undefined
  meanRadius?: Size | undefined
  /** Radius about the centre that holds half of the shots, for round, tall and slanted groups. */
  cep?: Size | undefined
  /** Interval of the CEP at `confidenceLevel`: the longer the group is for its width, the wider. */
  cepInterval?: { lower: Size; upper: Size } | undefined
  /** Degrees of freedom of `cepInterval`: from shots - 1 for shots strung in a line to twice that for a round group. */
  cepDegreesOfFreedom?: number | undefined
  /** What the test of the CEP reads, in angle; without a distance none. */
  cepScatter?: Scatter | undefined
  width?: Size | undefined
  height?: Size | undefined
  aimOffset?: AimOffset | undefined
  /** From 1 included shot. */
  shape?: GroupShape | undefined
  /** A value of the group is so far off that nothing can be worked out: only the counts are there. */
  failed?: true
}

/** The groups of a session with a distance pooled, each about its own centre, in angle at its own distance; values need a group of 2 included shots. */
export interface PooledStats {
  /** Groups with a distance and 2 included shots or more, the ones pooled. */
  groupCount: number
  shotCount: number
  groupSizes: number[]
  smallSample: boolean
  /** So many of the shots have an estimated place, see {@link GroupStats}. */
  estimated?: number | undefined
  confidenceLevel: number
  cep?: PooledSize
  cepInterval?: { lower: PooledSize; upper: PooledSize }
  /** Degrees of freedom of `cepInterval`. */
  cepDegreesOfFreedom?: number
  /** What the test of the CEP reads, in angle. */
  cepScatter?: Scatter | undefined
  radialStandardDeviation?: PooledSize
  /** Average of the groups' extreme spreads. */
  meanExtremeSpread?: PooledSize
  /** Average of the groups' mean radii. */
  meanRadius?: PooledSize
}

/** Statistics of a session: each group, the groups pooled, and all its velocities, their standard deviation within groups. */
export interface SessionStats extends VelocityPart {
  id: string
  groups: GroupStats[]
  pooled: PooledStats
}

/** The steps in which a place is typed: 0.001 mm and 0.0001 in, m. */
const typedSteps = [1e-6, 2.54e-6]

/** Whether the place of a shot lies between the steps of a typed one, as one measured on a photo does. A tap on the drawn target is not rounded: it mostly does too, but may meet a step by chance. The file does not say it, and so groups of older files tell it too. */
export const isMeasured = ({ x, y }: { x: number; y: number }): boolean =>
  ![x, y].every((m) => typedSteps.some((step) => Math.abs(m / step - Math.round(m / step)) < 1e-3))

/** How many of `points` lie on the very place of one before them. */
export const stackedIn = (points: readonly { x: number; y: number }[]): number =>
  timesAt(points).filter((n) => n === 0).length

/** Whether `shots` that count have a measured place, and how many of those an estimated one: no two holes on a photo have the very same middle, but typed places may. */
function measuredIn(shots: readonly { excluded?: boolean | undefined; isMeasured: boolean; onSheet: Point }[]) {
  const measured = shots.filter((s) => !s.excluded && s.isMeasured)
  return { measured: measured.length > 0, estimated: stackedIn(measured.map((s) => s.onSheet)) || undefined }
}

const angular = (angle: number): Angular => ({
  angle: si(angle),
  moa: angle / conversions.MOA.factor,
  mil: angle * 1000,
})

const size = (length: number, distance: number | undefined): Size => ({
  length: si(length),
  ...(distance !== undefined && angular(subtendedAngle(length, distance))),
})

const pooledSize = (angle: number, length: number | undefined): PooledSize => ({
  ...angular(angle),
  ...(length === undefined ? {} : { length: si<'length'>(length) }),
})

/** The CEP of the app and its interval, on every screen: the elliptical one. The circular one is too large for a tall or wide group, up to 23 %, and its interval too narrow. */
const cepOf = ({ cepElliptical: value, confidence }: Pick<GroupStatistics, 'cepElliptical' | 'confidence'>) =>
  value === undefined || !confidence
    ? undefined
    : { value, interval: confidence.cepElliptical, degreesOfFreedom: confidence.ellipticalDegreesOfFreedom }

const meanOf = (values: number[]) => values.reduce((a, x) => a + x, 0) / values.length

/** Velocity statistics, m/s, with typed units. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same values with their brand
const branded = (v: ReturnType<typeof velocityStatistics>) => v as VelocityStats | undefined

/** The included velocities of `group`: the cold-bore ones or the others. */
const velocitiesOf = (group: Group, coldBore: boolean) =>
  (group.velocities ?? []).flatMap((r) => (r.excluded || (r.coldBore === true) !== coldBore ? [] : [r.velocity]))

/** What the test of the SD of `strings` reads. */
const velocityScatter = (strings: readonly (readonly number[])[]) =>
  scatterOf(strings.map((string) => string.map((x) => ({ x, y: 0 }))))

/** What the test of a CEP reads of `groups`: their included shots, on a face with several bulls from `onBulls`, in angle at their distance; `degreesOfFreedom` are those of the CEP. */
function cepScatter(
  groups: readonly { shots: readonly Pick<Shot, 'x' | 'y' | 'excluded'>[]; distance?: number | undefined }[],
  degreesOfFreedom = 0,
): Scatter | undefined {
  const angles = groups.flatMap(({ shots, distance }) =>
    distance === undefined
      ? []
      : [shots.flatMap((s) => (s.excluded ? [] : [{ x: s.x / distance, y: s.y / distance }]))],
  )
  const less = angles.reduce((a, shots) => a + Math.max(shots.length - 1, 0), 0)
  // 0.50 to 0.55 by the shape, worked out; the lower one, since the few shots of a round group look less round than it is
  return scatterOf(angles, (0.5 * less) / degreesOfFreedom)
}

/** The share of shots inside an ellipse of 1 SD. */
const insideOneSd = 1 - Math.exp(-0.5)

const pointOf = ({ x, y }: { x: number; y: number }): Point => ({ x: si(x), y: si(y) })

/** The shape of the group with the statistics `g`. */
function shapeOf(g: GroupStatistics, shots: readonly Shot[], aim: { x: number; y: number }): GroupShape | undefined {
  if (!g.centre) return undefined
  const included = shots.filter((s) => !s.excluded).map(pointOf)
  const [xs, ys] = [included.map((s) => s.x), included.map((s) => s.y)]
  return {
    shots: included,
    aim: pointOf(aim),
    centre: pointOf(g.centre),
    ...(g.extremePair && {
      spread: [pointOf(g.extremePair[0]), pointOf(g.extremePair[1])],
      box: { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) },
      ellipse: dispersionEllipse(g, insideOneSd),
    }),
  }
}

/** Beyond these a value is damaged or mistyped, m: a shot from the centre of the target, across and up; and a distance. */
const [farthestShot, farthestDistance] = [1000, 10_000]

const isInReach = ({ distance = si(0), aim, shots }: Group) =>
  distance <= farthestDistance &&
  [aim, ...shots.filter((s) => !s.excluded)].every((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= farthestShot)

/** Whether the 4th power of each of `values`, which the intervals take, is still a number. */
const workable = (values: readonly (number | undefined)[]) => values.every((x = 0) => Number.isFinite(x ** 4))

const missesOf = ({ misses = 0 }: Group) => misses

/** The statistics of {@link groupStats}; throws an `InputError` when a value is too far off to work with. */
function workedOut(group: Group, confidenceLevel: number, face: Pick<ScoringFace, 'bulls'>): GroupStats {
  const { distance } = group
  need(isInReach(group), 'a shot or the distance of the group is too far off')
  // told before onBulls moves the shots of a bull
  const shots = group.shots.map((s) => ({ ...s, isMeasured: isMeasured(s), onSheet: { x: s.x, y: s.y } }))
  const counted = onBulls(face, shots, group.aim)
  // no value read from it depends on the distance
  const g = groupStatistics({ ...counted, distance: distance ?? 1, confidenceLevel })
  const at = (length: number | undefined) => (length === undefined ? undefined : size(length, distance))
  const offset = g.aimOffset
  const velocity = branded(velocityStatistics(velocitiesOf(group, false), confidenceLevel))
  const lengths = [offset?.distance, g.extremeSpread]
  need(
    workable([...lengths, ...lengths.map((x = 0) => x / (distance ?? 1)), velocity?.mean, velocity?.extremeSpread]),
    'a value of the group is too far off',
  )
  const cep = cepOf(g)
  return {
    id: group.id,
    distance,
    shotCount: g.shotCount,
    excludedCount: g.excludedCount,
    sighterCount: group.shots.length - counted.shots.length,
    missCount: missesOf(group),
    smallSample: g.shotCount < smallSampleShots,
    ...measuredIn(counted.shots),
    confidenceLevel,
    extremeSpread: at(g.extremeSpread),
    meanRadius: at(g.meanRadius),
    cep: at(cep?.value),
    cepInterval: cep && {
      lower: size(cep.interval.lower, distance),
      upper: size(cep.interval.upper, distance),
    },
    cepDegreesOfFreedom: cep?.degreesOfFreedom,
    cepScatter: cepScatter([{ shots: counted.shots, distance }], cep?.degreesOfFreedom),
    width: at(g.width),
    height: at(g.height),
    aimOffset: offset && {
      dx: size(offset.dx, distance),
      dy: size(offset.dy, distance),
      distance: size(offset.distance, distance),
      compass: offset.compass,
    },
    shape: shapeOf(g, counted.shots, counted.aim),
    velocity,
    velocityScatter: velocityScatter([velocitiesOf(group, false)]),
    coldBore: velocitiesOf(group, true),
  }
}

function freshStats(group: Group, confidenceLevel: number, face: Pick<ScoringFace, 'bulls'>): GroupStats {
  try {
    return workedOut(group, confidenceLevel, face)
  } catch (error) {
    if (!(error instanceof InputError)) throw error
    const { length: shotCount } = group.shots.filter((s) => !s.excluded)
    return {
      id: group.id,
      distance: group.distance,
      shotCount,
      excludedCount: group.shots.length - shotCount,
      sighterCount: 0,
      missCount: missesOf(group),
      smallSample: shotCount < smallSampleShots,
      confidenceLevel,
      coldBore: [],
      failed: true,
    }
  }
}

interface Known {
  level: number
  bulls: ScoringFace['bulls']
  stats: GroupStats
}

// kept by group, which is never changed but replaced: the list of sessions asks again at each part of the catalogue that loads
const known = new WeakMap<Group, Known>()

/** The shots that count for a score: the included ones and the misses. */
export const countedShots = ({ shotCount, missCount }: Pick<GroupStats, 'shotCount' | 'missCount'>): number =>
  shotCount + missCount

/** Statistics of `group`, without angles when it has no distance; intervals at `confidenceLevel` (two-sided, default 0.95); on a `face` with several bulls each shot counts from the bull it belongs to, and sighting shots do not count. One that cannot be worked out is `failed`, so that it does not take the others with it. */
export function groupStats(group: Group, confidenceLevel = 0.95, face: Pick<ScoringFace, 'bulls'> = {}): GroupStats {
  const last = known.get(group)
  if (last && last.level === confidenceLevel && last.bulls === face.bulls) return last.stats
  const stats = freshStats(group, confidenceLevel, face)
  known.set(group, { level: confidenceLevel, bulls: face.bulls, stats })
  return stats
}

/** Faces the groups may be on; only their bulls are read. */
export type Faces = readonly (Pick<ScoringFace, 'bulls'> & { id: string })[]

/** The bulls of the face `group` is on, else of the one its photo showed, whose sheet its shots are placed on; none without either, or while the `faces` load. */
export const faceOf = (group: Group, faces: Faces = []): Pick<ScoringFace, 'bulls'> =>
  faces.find((f) => f.id === shotFaceId(group)) ?? {}

/** The CEP of pooled groups from the values `inAngle`, as a length too where `onTarget` has one. */
function pooledCep(inAngle: PooledValues, onTarget: Partial<PooledValues>): Partial<PooledStats> | undefined {
  const [cep, length] = [cepOf(inAngle), cepOf(onTarget)]
  return (
    cep && {
      cep: pooledSize(cep.value, length?.value),
      cepInterval: {
        lower: pooledSize(cep.interval.lower, length?.interval.lower),
        upper: pooledSize(cep.interval.upper, length?.interval.upper),
      },
      cepDegreesOfFreedom: cep.degreesOfFreedom,
    }
  )
}

/** The groups of `session` pooled; `groups` are their statistics, for the mean radius. */
function pooledStats(session: Session, groups: readonly GroupStats[], level: number, faces: Faces): PooledStats {
  const counted = session.groups.flatMap((g) =>
    g.distance === undefined ? [] : [{ shots: onBulls(faceOf(g, faces), g.shots, g.aim).shots, distance: g.distance }],
  )
  const p = pooledGroupStatistics(counted, level)
  const a = p.angular
  // a group has the angle of a mean radius exactly when it is pooled: a distance, and 2 included shots or more
  const radii = groups.flatMap(({ meanRadius: r }) => (r?.angle === undefined ? [] : [{ ...r, angle: r.angle }]))
  return {
    groupCount: p.groupCount,
    shotCount: p.shotCount,
    groupSizes: p.groupSizes,
    smallSample: p.shotCount < smallSampleShots,
    estimated: groups.reduce((n, g) => n + ((g.meanRadius?.angle !== undefined && g.estimated) || 0), 0) || undefined,
    confidenceLevel: level,
    ...(a && {
      ...pooledCep(a, p),
      cepScatter: cepScatter(counted, a.confidence.ellipticalDegreesOfFreedom),
      radialStandardDeviation: pooledSize(a.radialStandardDeviation, p.radialStandardDeviation),
      meanExtremeSpread: pooledSize(a.meanExtremeSpread, p.meanExtremeSpread),
      meanRadius: pooledSize(
        meanOf(radii.map((r) => r.angle)),
        p.radialStandardDeviation === undefined ? undefined : meanOf(radii.map((r) => r.length)),
      ),
    }),
  }
}

/** Whether `groups`, each with velocities, are several of which not all are known to have one cartridge. */
const areMixed = ([first, ...others]: readonly Group[]): boolean =>
  others.some((g) => g.cartridgeId === undefined || g.cartridgeId !== first?.cartridgeId)

/** Statistics of `session`: each group, and of those that can be worked out the groups pooled, and all velocities, their standard deviation within groups; intervals at `confidenceLevel` (default 0.95); on those of `faces` with several bulls each shot counts from its own. */
export function sessionStats(session: Session, confidenceLevel = 0.95, faces: Faces = []): SessionStats {
  const groups = session.groups.map((g) => groupStats(g, confidenceLevel, faceOf(g, faces)))
  const rest = session.groups.filter((_, i) => !groups[i]?.failed)
  const strings = rest.map((g) => velocitiesOf(g, false))
  return {
    id: session.id,
    groups,
    pooled: pooledStats({ ...session, groups: rest }, groups, confidenceLevel, faces),
    velocity: branded(velocityStatisticsWithin(strings, confidenceLevel)),
    velocityScatter: velocityScatter(strings),
    coldBore: rest.flatMap((g) => velocitiesOf(g, true)),
    stringCount: strings.filter((s) => s.length > 0).length,
    ...(areMixed(rest.filter((_, i) => strings[i]?.length)) && { mixedCartridges: true }),
  }
}

/** A shot about the centre of its group. */
interface CentredShot extends Point {
  /** From 1, as the list of its group numbers it. */
  number: number
}

/** The included shots of each of `groups` about its own centre: the spread, wherever the groups were aimed; on those of `faces` with several bulls each from its own, without the sighting shots. */
export function centredShots(
  groups: readonly Group[],
  faces: Faces | undefined,
): { group: Group; shots: CentredShot[] }[] {
  return groups.map((group) => {
    const numbered = group.shots.map((s, i) => ({ ...s, number: i + 1 }))
    const shots = onBulls(faceOf(group, faces), numbered, group.aim).shots.filter((s) => !s.excluded)
    const cx = shots.reduce((a, s) => a + s.x, 0) / shots.length
    const cy = shots.reduce((a, s) => a + s.y, 0) / shots.length
    return { group, shots: shots.map((s) => ({ x: si(s.x - cx), y: si(s.y - cy), number: s.number })) }
  })
}

/** All of {@link centredShots} in one list. */
export const spread = (groups: readonly Group[], faces: Faces | undefined): Point[] =>
  centredShots(groups, faces).flatMap((g) => g.shots)

export { bullOf, type GroupEllipse, type NamedBull, type RingScore } from '@rangefoundry/shot-groups'

/** Why a group has no ring score: no hole size, ring marks that do not fit, a face without scoring rings, or a face or distance nobody has set. */
export type ScoreIssue = GroupIssue | Diagnostic<'no-rings'> | Diagnostic<'no-face'> | Diagnostic<'no-distance'>

/** A group's ring score on its face, or why it has none. */
export type GroupScoreResult = FaceGroupScore | { issue: ScoreIssue }

/** Ring score of `group` on `face`, from the face's event `event` gauge, else the `bullet` diameter, m; the face sits at the target origin, since shots are stored from the face centre; an issue when the face has no rings or the hole size is unknown. */
export function groupScore(
  group: Group,
  face: ScoringFace & { id: string },
  options: { event?: string | undefined; bullet?: Si<'length'> | undefined } = {},
): GroupScoreResult {
  if (face.rings.length === 0) return { issue: { code: 'no-rings', params: {} } }
  return scoreGroupOnFace(face, { id: face.id, event: options.event }, { shots: group.shots }, options.bullet)
}

/** A score of a shot, a group or a session. */
export interface Score {
  rings: number
  /** The same in tenths, where the face can do them. */
  tenths?: number | undefined
  /** Whether its discipline counts these tenths, not whole rings. */
  countsTenths: boolean
}

/** The total of a group's score. */
export const scoreTotal = ({ score }: FaceGroupScore, countsTenths: boolean): Score => ({
  rings: score.total,
  tenths: score.decimalTotal,
  countsTenths: countsTenths && score.decimalTotal !== undefined,
})
