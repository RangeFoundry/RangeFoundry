import type { Point } from '@rangefoundry/session-model'
import { bullOf, type ScoringFace } from '@rangefoundry/shot-groups'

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

/** Where `shot` is on the bull of `face` that scores it; without several bulls, where it is on the face. */
export function shotPlace(face: Pick<ScoringFace, 'bulls'>, shot: Point): ShotPlace {
  const bull = bullOf(face, shot)
  const [x, y] = [shot.x - (bull?.centre.x ?? 0), shot.y - (bull?.centre.y ?? 0)]
  return {
    ...(bull && { bull: bull.number }),
    sighter: bull?.sighter ?? false,
    // to 1e-9 m: a shot on the centre is at 0, not at what the subtraction leaves
    x: Number(x.toFixed(9)),
    y: Number(y.toFixed(9)),
  }
}
