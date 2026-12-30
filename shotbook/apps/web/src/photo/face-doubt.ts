/** Which of two faces that look the same but differ in size a photo shows, and whether only the user can say it. */
import { foundNothing } from '@rangefoundry/photo-marks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import { isAnother } from '@rangefoundry/target-recognition'
import type { Detection } from './protocol.ts'
import type { PhotoState } from './use-photo.ts'

interface Shown {
  found: Pick<Detection, 'holeSize' | 'sizeClear'> | undefined
  scale: PhotoState['scale']
}

/** The common bullet the holes clearly speak for, m. */
export const sizeFound = ({ found, scale }: Shown): number | undefined =>
  found?.sizeClear && scale && !foundNothing(scale) ? found.holeSize : undefined

/** The black areas of two faces differ clearly in size from this ratio on: the catalogue has none between a few percent and more than this. */
const anotherSize = 1.2
/** The holes that a bullet leaves, m. */
const [narrowest, widest] = [0.004, 0.013]

/** The faces clearly larger or smaller than `own` that the photo may show as well, each with its holes, m: only those on which they would be of a bullet too. */
function twinsOf({ scale }: Shown, own: TargetFace, size: number | undefined) {
  return (scale?.alternatives ?? []).flatMap((face) => {
    const ratio = face.blackDiameter.value / own.blackDiameter.value
    if (face.photoSearch === false || Math.max(ratio, 1 / ratio) < anotherSize) return []
    const hole = size === undefined ? undefined : size * ratio
    return hole === undefined || (hole >= narrowest && hole <= widest) ? [{ face, hole }] : []
  })
}

const isOf = (bullet: number | undefined, hole: number | undefined): boolean =>
  bullet !== undefined && hole !== undefined && !isAnother(hole, bullet)

/** The other face of a guess that the `bullet`, m, tells to be the right one: its holes fit there, and on no other. */
export function faceByBullet(
  found: Pick<Detection, 'scale' | 'holeSize' | 'sizeClear'>,
  faces: readonly TargetFace[],
  bullet: number | undefined,
): TargetFace | undefined {
  const { scale } = found
  const own = findById(faces, scale?.face?.id ?? '')
  const size = sizeFound({ found, scale })
  if (!own || scale?.source !== 'guessed' || isOf(bullet, size)) return undefined
  const [first, ...others] = twinsOf({ found, scale }, own, size).filter((t) => isOf(bullet, t.hole))
  return others.length === 0 ? first?.face : undefined
}

/** What the sessions say that tells two faces apart. */
export interface FaceHints {
  /** Of the cartridge known or suggested, m. */
  bullet?: number | undefined
  /** The face used last in this session. */
  last?: string | undefined
  /** The bullets, m, that each of the user's own faces was shot with; none for one that no session has, and no entry where a bullet is not known. */
  shotWith?: ReadonlyMap<string, readonly number[]> | undefined
}

/** Whether the holes are none that a shot leaves on the face: too wide, or with none of the known bullet that `fits` too narrow. */
const isNoShot = ({ scale }: Shown, size: number | undefined, fits: boolean): boolean =>
  scale?.tooWide === true || (!fits && size !== undefined && size < narrowest)

/** Whether the holes on the photo are none that a shot leaves on its face, or it shows another face as well that is clearly larger or smaller, on which they would be those of a bullet too, and nothing in `hints` tells the two apart: only the user knows which it is. */
export function isFaceUnclear(shown: Shown, faces: readonly TargetFace[], hints: FaceHints = {}): boolean {
  const { bullet, last, shotWith } = hints
  const own = findById(faces, shown.scale?.face?.id ?? '')
  if (!own) return false
  const size = sizeFound(shown)
  const fits = isOf(bullet, size)
  if (isNoShot(shown, size, fits)) return true
  const all = twinsOf(shown, own, size)
  const fitting = all.filter((t) => isOf(bullet, t.hole))
  if (!fits && fitting.length > 0) return true
  const twins = fits ? fitting : all
  // an own face only where the holes would be those it was shot with
  const isLikely = ({ face, hole }: (typeof twins)[number]) =>
    shotWith?.get(face.id)?.some((b) => hole === undefined || isOf(b, hole)) ?? true
  return own.id !== last && twins.some(isLikely)
}
