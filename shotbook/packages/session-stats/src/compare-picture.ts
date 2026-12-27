/** The picture of a comparison: the shots of all compared on one scale, with their CEP and the stray shots. */
import type { Point } from '@rangefoundry/session-model'
import { type Si, si } from '@rangefoundry/units'
import { sameDistance } from './smallest.ts'
import { centredShots, type Faces } from './stats.ts'
import type { Compared, StrayShot } from './stray-shot.ts'

/** One of the compared in the picture, about its centre; lengths in m on the target. */
export interface PicturePart {
  shots: Point[]
  cep?: Si<'length'> | undefined
  /** So many of the shots have an estimated place. */
  estimated?: number | undefined
  /** The shots a shown difference rests on, by their number in their group. */
  strays: { number: number; at: Point }[]
}

export interface ComparePicture {
  /** Set where the groups have several distances: every length is then as large as its angle is at this one. */
  distance?: Si<'length'> | undefined
  parts: PicturePart[]
}

/** What to draw of the compared `subjects`, each group about its own centre. Beside one with a distance, a group without has no size to compare and is left out. */
export function comparePicture(
  subjects: readonly Compared[],
  strays: readonly StrayShot[],
  faces: Faces | undefined,
): ComparePicture {
  const all = subjects.map((s) => centredShots(s.groups, faces))
  const distances = all.flat().flatMap(({ group, shots }) => (shots.length > 1 ? (group.distance ?? []) : []))
  const [first] = distances
  const distance = first !== undefined && distances.some((d) => !sameDistance(d, first)) ? first : undefined
  /** How much larger a length of a group is drawn; none for a group that is left out. */
  const scaleOf = (own: number | undefined) => {
    if (first === undefined) return 1
    return own && (distance ?? own) / own
  }
  const parts = subjects.map(({ summary: { cep, estimated } }, i): PicturePart => {
    const shots = (all[i] ?? []).flatMap(({ group, shots: own }) => {
      const k = scaleOf(group.distance)
      if (k === undefined) return []
      return own.map((s) => ({ group, number: s.number, at: { x: si<'length'>(s.x * k), y: si<'length'>(s.y * k) } }))
    })
    const isStray = (shot: Pick<StrayShot, 'group' | 'number'>) =>
      strays.some((s) => !s.velocity && s.of === i && s.group === shot.group && s.number === shot.number)
    return {
      shots: shots.map((s) => s.at),
      cep: distance === undefined ? cep?.onTarget?.length : cep && si(cep.value * distance),
      estimated,
      strays: shots.filter(isStray).map(({ number, at }) => ({ number, at })),
    }
  })
  return { distance, parts }
}
