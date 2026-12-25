import type { Point } from '@rangefoundry/session-model'
import { bullOf, onBulls, type ScoringFace } from '@rangefoundry/shot-groups'

/** Where a shot is on the bull it belongs to. */
export interface ShotPlace {
  /** The number of the bull, as `bullOf` names it; none on a face with one. */
  bull?: number
  /** The bull is for sighting shots, which do not count. */
  sighter: boolean
  /** From the centre of the bull, m. */
  x: number
  y: number
}

/** Where `shot` is on its bull of `face`, as `groupStats` counts it; without several bulls, where it is on the face. */
export function shotPlace(face: Pick<ScoringFace, 'bulls'>, shot: Point): ShotPlace {
  const bull = bullOf(face, shot)
  // a sighting shot is in no group, so `onBulls` leaves it out
  const [counted] = onBulls(face, [shot], shot).shots
  const { x, y } = counted ?? { x: shot.x - (bull?.centre.x ?? 0), y: shot.y - (bull?.centre.y ?? 0) }
  return {
    ...(bull && { bull: bull.number }),
    sighter: bull?.sighter ?? false,
    // to 1e-9 m: a shot on the centre is at 0, not at what the subtraction leaves
    x: Number(x.toFixed(9)),
    y: Number(y.toFixed(9)),
  }
}
