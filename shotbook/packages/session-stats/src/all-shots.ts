/** The shots of several sessions on one target. */
import type { Point } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import type { PastResult } from './progress.ts'
import { type ScoringRecords, statsOf } from './scoring.ts'
import { faceOn } from './session-results.ts'
import { clearAxes } from './sight.ts'
import { type GroupStats, groupStats } from './stats.ts'

/** The shots on one target face; on one of several bulls each from its own. */
export interface FaceShots {
  faceId: string
  shots: Point[]
  /** Those of all shots as one group, aimed at the middle. */
  stats: GroupStats
  /** How far their centre lies from the middle, m: 0 on an axis where that may be chance. */
  offset: Point
}

const middle: Point = { x: si(0), y: si(0) }

const meanOf = (points: readonly Point[], axis: 'x' | 'y') => points.reduce((a, p) => a + p[axis], 0) / points.length

/** The shots that count of `results`, which are of one discipline, by the face they were shot on; two faces with the same rings are one. */
export function shotsByFace(results: readonly PastResult[], r: ScoringRecords): FaceShots[] {
  const { faces = [], disciplines = [] } = r
  const all = results.flatMap(({ session, disciplineId, groups }) => {
    const discipline = disciplines.find((d) => d.id === disciplineId)
    return groups.flatMap((group) => {
      const { faceId = '' } = group
      const shots = statsOf(group, r).shape?.shots ?? []
      return shots.map((at) => ({ at, session, faceId: (discipline && faceOn(faceId, discipline, faces)) ?? faceId }))
    })
  })
  return [...Map.groupBy(all, (s) => s.faceId)].map(([faceId, of]) => {
    const shots = of.map((s) => s.at)
    const stats = groupStats({ id: faceId, name: '', aim: middle, shots })
    // by session: the sight, the light and the position are the same for all shots of a day, so they are no test of their own
    const days = [...Map.groupBy(of, (s) => s.session).values()].map((day) => {
      const points = day.map((s) => s.at)
      return { x: meanOf(points, 'x') * 1000, y: meanOf(points, 'y') * 1000 }
    })
    const clear = clearAxes(days)
    const on = (axis: 'x' | 'y') => si<'length'>(clear.includes(axis) ? meanOf(shots, axis) : 0)
    return { faceId, shots, stats, offset: { x: on('x'), y: on('y') } }
  })
}
