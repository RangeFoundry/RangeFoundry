/** The shots of several sessions on one target. */
import type { Point } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import type { PastResult } from './progress.ts'
import { type ScoringRecords, statsOf } from './scoring.ts'
import { distanceFor, faceOn, stageDistances } from './session-results.ts'
import { clearAxes } from './sight.ts'
import { type GroupStats, groupStats } from './stats.ts'

/** The shots on one target face; on one of several bulls each from its own. */
export interface FaceShots {
  faceId: string
  shots: Point[]
  /** Those of all shots as one group, aimed at the middle. */
  stats: GroupStats
  /** How far their centre lies from the middle, m: 0 on an axis where that may be chance. None where the shots come from several distances, by the discipline or by what the groups say: in mm they are no common measure. */
  offset?: Point
}

const middle: Point = { x: si(0), y: si(0) }

const meanOf = (points: readonly Readonly<Record<'x' | 'y', number>>[], axis: 'x' | 'y') =>
  points.reduce((a, p) => a + p[axis], 0) / points.length

/** The shots that count of `results`, which are of one discipline, by the face they were shot on; two faces with the same rings are one. */
export function shotsByFace(results: readonly PastResult[], r: ScoringRecords): FaceShots[] {
  const { faces = [], disciplines = [] } = r
  const all = results.flatMap(({ session, disciplineId, choice, groups }) => {
    const discipline = disciplines.find((d) => d.id === disciplineId)
    const programme = discipline && { ...discipline, targets: discipline.targets.filter((t) => t.choice === choice) }
    return groups.flatMap((group) => {
      const { faceId: own = '' } = group
      const faceId = (discipline && faceOn(own, discipline, faces)) ?? own
      const stages = programme ? stageDistances(programme, faces, faceId) : []
      const isMixed = stages.length > 1
      const distance = distanceFor(group, session) ?? stages[0]
      const shots = statsOf(group, r).shape?.shots ?? []
      return shots.map((at) => ({ at, session, faceId, isMixed, distance }))
    })
  })
  return [...Map.groupBy(all, (s) => s.faceId)].map(([faceId, of]) => {
    const shots = of.map((s) => s.at)
    const stats = groupStats({ id: faceId, name: '', aim: middle, shots })
    const distances = of.flatMap((s) => s.distance ?? [])
    const far = Math.max(...distances)
    // within a tenth they are one distance, as 25 yd and 25 m
    if (of.some((s) => s.isMixed) || far - Math.min(...distances) > far / 10) return { faceId, shots, stats }
    // by session: the sight, the light and the position are the same for all shots of a day, so they are no test of their own
    const days = [...Map.groupBy(of, (s) => s.session).values()].map((day) => {
      const points = day.map((s) => s.at)
      return { x: meanOf(points, 'x') * 1000, y: meanOf(points, 'y') * 1000 }
    })
    const clear = clearAxes(days)
    const on = (axis: 'x' | 'y') => {
      const mean = meanOf(shots, axis)
      // one day with many shots can lie across from the other days
      const isSame = Math.sign(mean) === Math.sign(meanOf(days, axis))
      return si<'length'>(clear.includes(axis) && isSame ? mean : 0)
    }
    return { faceId, shots, stats, offset: { x: on('x'), y: on('y') } }
  })
}
