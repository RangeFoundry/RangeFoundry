/** The shots of several sessions on one target, and how their centre went. */
import { type Group, loadOf, newestOf, type Point, plainText, type Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { hitPlace, spotNames } from './hit-place.ts'
import { changeFrom, type PastResult, type SetAgainst, setAgainst } from './progress.ts'
import { type ScoringRecords, statsOf } from './scoring.ts'
import { distanceFor, faceOn, stageDistances } from './session-results.ts'
import { clearAxes } from './sight.ts'
import { type GroupStats, groupStats } from './stats.ts'

/** A group with shots that count, and the session it was shot in. */
export interface ShotGroup {
  session: Session
  group: Group
}

/** One whose hits have a place: on a target face, or without a `faceId` around the point of aim. */
export interface PlacedGroup extends ShotGroup {
  faceId?: string
  /** That of the group, else of its session or of the discipline, m. */
  distance?: number | undefined
  /** The programme has its face at several distances. */
  isMixed: boolean
  /** Those with the same one lie on one picture. */
  spot: string
}

const middle: Point = { x: si(0), y: si(0) }

const shapeOf = (group: Group, r: ScoringRecords) => statsOf(group, r).shape

/** The shots of a placed group from the middle of its face, or from its point of aim. */
function shotsOf({ group, faceId }: PlacedGroup, r: ScoringRecords): Point[] {
  const { shots = [], aim = middle } = shapeOf(group, r) ?? {}
  return faceId === undefined ? shots.map(({ x, y }) => ({ x: si(x - aim.x), y: si(y - aim.y) })) : shots
}

/** The groups of `results`, which are of one discipline, by the face they were shot on; two faces with the same rings are one. */
export function placedResults(results: readonly PastResult[], r: ScoringRecords): PlacedGroup[] {
  const { faces = [], disciplines = [] } = r
  return results.flatMap(({ session, disciplineId, choice, groups }) => {
    const discipline = disciplines.find((d) => d.id === disciplineId)
    const programme = discipline && { ...discipline, targets: discipline.targets.filter((t) => t.choice === choice) }
    return groups.flatMap((group) => {
      const { faceId: own = '' } = group
      const faceId = (discipline && faceOn(own, discipline, faces)) ?? own
      const stages = programme ? stageDistances(programme, faces, faceId) : []
      const distance = distanceFor(group, session) ?? stages[0]
      if (!shapeOf(group, r)?.shots.length) return []
      return [{ session, group, faceId, distance, isMixed: stages.length > 1, spot: faceId }]
    })
  })
}

/** The groups of `sessions` that `takes`, newest first, by their place, as `hitPlace` has it; `open` are those that wait for their distance or their face. */
export function placedGroups(
  sessions: readonly Session[],
  r: ScoringRecords,
  takes: (group: Group) => boolean,
): { placed: PlacedGroup[]; open: ShotGroup[] } {
  const [placed, open]: [PlacedGroup[], ShotGroup[]] = [[], []]
  const nameOf = spotNames()
  for (const session of newestOf(sessions))
    for (const group of session.groups) {
      const shape = shapeOf(group, r)
      if (!takes(group) || !shape?.shots.length) continue
      const place = hitPlace(group, session, shape.aim)
      if (place) placed.push({ session, group, ...place, ...nameOf(place), isMixed: false })
      else open.push({ session, group })
    }
  return { placed, open }
}

/** `placed` by their spot, the one shot last first; none of a single session, whose own page has its shots. */
export const spotsOf = (placed: readonly PlacedGroup[]): PlacedGroup[][] =>
  [...Map.groupBy(placed, (p) => p.spot).values()].filter((of) => of.some((p) => p.session !== of[0]?.session))

/** How long a step of time is, the shortest first. */
const lengthsOfTime = ['week', 'month', 'quarter', 'year'] as const
export type LengthOfTime = (typeof lengthsOfTime)[number]

/** The hits of a week, a month, a quarter or a year, or of several of them one after the other. */
export interface HitStep {
  /** The first and the last day of the calendar that it covers. */
  first: string
  last: string
  /** So many weeks, months, quarters or years with hits are in it. */
  joined: number
  /** Those of its hits as one group, aimed at the middle; intervals at 0.9. */
  stats: GroupStats
}

/** The shots of one spot. */
export interface HitPosition {
  /** On one of several bulls each from its own. */
  shots: Point[]
  /** Those of all shots as one group, aimed at the middle. */
  stats: GroupStats
  /** How far their centre lies from the middle, m: 0 on an axis where that may be chance. None where the shots come from several distances, by the discipline or by what the groups say: in mm they are no common measure. */
  offset?: Point
  /** The hits step by step, the oldest first, without those of a load ladder or an ammunition test; none without an `offset`, or of fewer than three steps. */
  steps?: { by: LengthOfTime; all: HitStep[] }
  /** The centre of the last `n` sessions from that of the `n` before, m, from `changeFrom` sessions on: 0 on an axis where that may be chance. */
  moved?: Point & { n: number }
  /** Why there is no `moved` from as many sessions on: another weapon, ammunition, load or cartridge has another centre, which would look like a shift. */
  several?: 'weapons' | 'ammunition' | 'loads' | 'cartridges'
}

const meanOf = (points: readonly Readonly<Record<'x' | 'y', number>>[], axis: 'x' | 'y') =>
  points.reduce((a, p) => a + p[axis], 0) / points.length

const centreOf = (points: readonly Point[]): Point => ({ x: si(meanOf(points, 'x')), y: si(meanOf(points, 'y')) })

/** So many steps at most: a year has 13 months with the two it begins and ends in. */
const mostSteps = 13

/** So many hits a step has at least: the CEP of 40 is by chance up to 13 % off, that of 20 up to 19 %. */
const leastHits = 40

const dayLength = 86_400_000
const months = { month: 1, quarter: 3, year: 12 } as const

/** The number of the week, from Monday on, or of the month, the quarter or the year that `day` is in, counted from 1970. */
function indexOf(day: string, by: LengthOfTime): number {
  const at = new Date(day)
  // 1 January 1970 was a Thursday
  if (by === 'week') return Math.floor((at.getTime() / dayLength + 3) / 7)
  return Math.floor(((at.getUTCFullYear() - 1970) * 12 + at.getUTCMonth()) / months[by])
}

/** The first day of the one with that number, in ms. */
const startOf = (index: number, by: LengthOfTime): number =>
  by === 'week' ? (index * 7 - 3) * dayLength : Date.UTC(1970, index * months[by], 1)

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

type Dated = { at: Point; session: Session }

/** `shots` in steps of the shortest length that needs few enough of them from the first day to the last, or of a shorter one where a single old session would leave fewer than three. */
function stepsOf(shots: readonly Dated[]): HitPosition['steps'] {
  const its = shots.filter((s) => s.session.test === undefined)
  const days = its.map((s) => s.session.date).toSorted()
  const [first = '', last = ''] = [days[0], days.at(-1)]
  const fits = lengthsOfTime.findIndex((l) => indexOf(last, l) - indexOf(first, l) < mostSteps)
  const upTo = lengthsOfTime.slice(0, fits < 0 ? undefined : fits + 1)
  return upTo.reduceRight<HitPosition['steps']>((found, by) => found ?? stepsBy(its, by), undefined)
}

/** `its` by the week, month, quarter or year; one of too few hits is joined with the next, the last one with that before. */
function stepsBy(its: readonly Dated[], by: LengthOfTime): HitPosition['steps'] {
  const parts: { at: number[]; shots: Point[] }[] = []
  const join = (at: number[], more: Point[]) => {
    parts.at(-1)?.at.push(...at)
    parts.at(-1)?.shots.push(...more)
  }
  const isFew = () => (parts.at(-1)?.shots.length ?? leastHits) < leastHits
  for (const [index, of] of [...Map.groupBy(its, (s) => indexOf(s.session.date, by))].toSorted(([a], [b]) => a - b)) {
    if (!isFew()) parts.push({ at: [], shots: [] })
    join(
      [index],
      of.map((s) => s.at),
    )
  }
  const rest = isFew() ? parts.pop() : undefined
  if (rest) join(rest.at, rest.shots)
  if (parts.length < 3) return undefined
  return {
    by,
    all: parts.map((part) => ({
      first: isoDay(startOf(part.at[0] ?? 0, by)),
      last: isoDay(startOf((part.at.at(-1) ?? 0) + 1, by) - dayLength),
      joined: part.at.length,
      stats: groupStats({ id: '', name: '', aim: middle, shots: part.shots }, 0.9),
    })),
  }
}

/** The chance below which a change of the centre is shown, for both axes together as for a change of the results. */
const movedLimit = 0.01 / 2

const shiftOf = ({ change, last, before }: SetAgainst) => si<'length'>(change === 'none' ? 0 : (last - before) / 1000)

/** The centres of `days`, mm, the newest first: the newer half against the older one. */
function movedIn(days: readonly { x: number; y: number }[]): HitPosition['moved'] {
  const on = (axis: 'x' | 'y') =>
    setAgainst(
      days.map((d) => d[axis]),
      { limit: movedLimit },
    )
  const [x, y] = [on('x'), on('y')]
  return x && y && { n: x.n, x: shiftOf(x), y: shiftOf(y) }
}

/** What `placed` were shot with several of, as far as they say it. */
function severalIn(placed: readonly PlacedGroup[]): HitPosition['several'] {
  const isSeveral = (of: (group: Group) => string | undefined) =>
    new Set(placed.flatMap((p) => of(p.group) ?? [])).size > 1
  if (isSeveral((g) => g.weaponId)) return 'weapons'
  if (isSeveral((g) => g.ammunitionId)) return 'ammunition'
  // there is no choice of one lot
  if (isSeveral(loadOf) || isSeveral((g) => plainText(g.lot))) return 'loads'
  return isSeveral((g) => g.cartridgeId) ? 'cartridges' : undefined
}

/** Where the shots of `placed` lie, which are of one spot, newest first. */
export function hitPosition(placed: readonly PlacedGroup[], r: ScoringRecords): HitPosition {
  const all = placed.flatMap((p) => shotsOf(p, r).map((at) => ({ at, session: p.session })))
  const shots = all.map((s) => s.at)
  const stats = groupStats({ id: '', name: '', aim: middle, shots })
  const distances = placed.flatMap((p) => p.distance ?? [])
  const far = Math.max(...distances)
  // within a tenth they are one distance, as 25 yd and 25 m
  if (placed.some((p) => p.isMixed) || far - Math.min(...distances) > far / 10) return { shots, stats }
  // by session: the sight, the light and the position are the same for all shots of a day, so they are no test of their own
  const days = [...Map.groupBy(all, (s) => s.session).values()].map((day) => {
    const { x, y } = centreOf(day.map((s) => s.at))
    return { x: x * 1000, y: y * 1000 }
  })
  const clear = clearAxes(days)
  const on = (axis: 'x' | 'y') => {
    const mean = meanOf(shots, axis)
    // one day with many shots can lie across from the other days
    const isSame = Math.sign(mean) === Math.sign(meanOf(days, axis))
    return si<'length'>(clear.includes(axis) && isSame ? mean : 0)
  }
  const steps = stepsOf(all)
  const several = days.length < changeFrom ? undefined : severalIn(placed)
  const moved = several ? undefined : movedIn(days)
  return {
    shots,
    stats,
    offset: { x: on('x'), y: on('y') },
    ...(steps && { steps }),
    ...(moved && { moved }),
    ...(several && { several }),
  }
}
