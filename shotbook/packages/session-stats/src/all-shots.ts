/** The shots of several sessions on one target, and how their centre went. */
import { type Group, newestOf, type Point, type Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { type PastResult, type SetAgainst, setAgainst } from './progress.ts'
import { type ScoringRecords, statsOf } from './scoring.ts'
import { distanceFor, faceOn, stageDistances } from './session-results.ts'
import { clearAxes } from './sight.ts'
import { type GroupStats, groupStats } from './stats.ts'

/** A group with shots that count on a target face, and the session it was shot in. */
export interface PlacedGroup {
  session: Session
  group: Group
  faceId: string
  /** That of the group, else of its session or of the discipline, m. */
  distance?: number | undefined
  /** The programme has its face at several distances. */
  isMixed: boolean
  /** Those with the same one lie on one picture. */
  spot: string
}

const shotsOf = (group: Group, r: ScoringRecords) => statsOf(group, r).shape?.shots ?? []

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
      if (shotsOf(group, r).length === 0) return []
      return [{ session, group, faceId, distance, isMixed: stages.length > 1, spot: faceId }]
    })
  })
}

/** The groups of `sessions` that `takes`, newest first, by their face and their distance; those without a confirmed face have no place on one. */
export const placedGroups = (
  sessions: readonly Session[],
  r: ScoringRecords,
  takes: (group: Group) => boolean,
): PlacedGroup[] =>
  newestOf(sessions).flatMap((session) =>
    session.groups.flatMap((group) => {
      const { faceId } = group
      if (faceId === undefined || !takes(group) || shotsOf(group, r).length === 0) return []
      const distance = distanceFor(group, session)
      return [{ session, group, faceId, distance, isMixed: false, spot: `${faceId} ${distance}` }]
    }),
  )

/** `placed` by their spot, the one shot last first; none of a single session, whose own page has its shots. */
export const spotsOf = (placed: readonly PlacedGroup[]): PlacedGroup[][] =>
  [...Map.groupBy(placed, (p) => p.spot).values()].filter((of) => of.some((p) => p.session !== of[0]?.session))

/** What one point of a trail is the centre of: more than a session where these are too many to tell apart. */
export type TrailStep = 'session' | 'month' | 'quarter' | 'year'

/** The shots of one spot. */
export interface HitPosition {
  faceId: string
  /** On one of several bulls each from its own. */
  shots: Point[]
  /** Those of all shots as one group, aimed at the middle. */
  stats: GroupStats
  /** How far their centre lies from the middle, m: 0 on an axis where that may be chance. None where the shots come from several distances, by the discipline or by what the groups say: in mm they are no common measure. */
  offset?: Point
  /** The centres one after the other, the oldest first; none without an `offset` or with a single one. */
  trail?: { step: TrailStep; centres: Point[] }
  /** The centre of the last `n` sessions from that of the `n` before, m, from `changeFrom` sessions on: 0 on an axis where that may be chance. */
  moved?: Point & { n: number }
}

const middle: Point = { x: si(0), y: si(0) }

const meanOf = (points: readonly Readonly<Record<'x' | 'y', number>>[], axis: 'x' | 'y') =>
  points.reduce((a, p) => a + p[axis], 0) / points.length

const centreOf = (points: readonly Point[]): Point => ({ x: si(meanOf(points, 'x')), y: si(meanOf(points, 'y')) })

/** So many points of a trail at most: a year has 13 months with the two it begins and ends in. */
const mostCentres = 13

const steps: Record<TrailStep, (s: Session) => unknown> = {
  session: (s) => s,
  month: ({ date }) => date.slice(0, 7),
  quarter: ({ date }) => `${date.slice(0, 4)} ${Math.ceil(Number(date.slice(5, 7)) / 3)}`,
  year: ({ date }) => date.slice(0, 4),
}

type Trail = NonNullable<HitPosition['trail']>

/** The centres of `shots`, newest first, one for each `step`. */
const centresBy = (shots: readonly { at: Point; session: Session }[], step: TrailStep): Trail => ({
  step,
  centres: [...Map.groupBy(shots, (s) => steps[step](s.session)).values()]
    .map((its) => centreOf(its.map((s) => s.at)))
    .toReversed(),
})

/** The trail of `shots`, newest first, in the smallest step that leaves few enough points. */
function trailOf(shots: readonly { at: Point; session: Session }[]): Trail | undefined {
  const all = (['session', 'month', 'quarter', 'year'] as const).map((step) => centresBy(shots, step))
  const trail = all.find((t) => t.centres.length <= mostCentres) ?? all.at(-1)
  return trail && trail.centres.length > 1 ? trail : undefined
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

/** Where the shots of `placed` lie, which are of one spot, newest first. */
export function hitPosition(placed: readonly PlacedGroup[], r: ScoringRecords): HitPosition {
  const { faceId = '' } = placed[0] ?? {}
  const all = placed.flatMap(({ group, session }) => shotsOf(group, r).map((at) => ({ at, session })))
  const shots = all.map((s) => s.at)
  const stats = groupStats({ id: faceId, name: '', aim: middle, shots })
  const distances = placed.flatMap((p) => p.distance ?? [])
  const far = Math.max(...distances)
  // within a tenth they are one distance, as 25 yd and 25 m
  if (placed.some((p) => p.isMixed) || far - Math.min(...distances) > far / 10) return { faceId, shots, stats }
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
  const [trail, moved] = [trailOf(all), movedIn(days)]
  return { faceId, shots, stats, offset: { x: on('x'), y: on('y') }, ...(trail && { trail }), ...(moved && { moved }) }
}
