/** What the hits of a group are placed on. */
import { distanceOf, type Group, type Point, type Session } from '@rangefoundry/session-model'

/** Where the hits of a group lie: on its face, or without a `faceId` around its point of aim. */
export interface HitPlace {
  faceId?: string
  /** m */
  distance: number
}

/** An aim set by hand no farther than this from the middle, m, is meant to be there. */
const aimedAtMiddle = 0.001

/** The place of `group`, with its `aim` from the middle of its bull; undefined while its distance is open, or its face is only suggested: its shots count from the middle of that. */
export function hitPlace(group: Group, session: Session, aim: Point): HitPlace | undefined {
  const { faceId, suggestedFaceId } = group
  const distance = group.distance ?? distanceOf(session)
  if (distance === undefined || (faceId === undefined && suggestedFaceId !== undefined)) return undefined
  const isOnFace = faceId !== undefined && Math.hypot(aim.x, aim.y) <= aimedAtMiddle
  return { ...(isOnFace && { faceId }), distance }
}

/** Gives one name to the places that go together: those on one face, or around the point of aim, at one distance. Half a tenth of a metre is what a distance typed in yards is rounded by: 109.4 yd are 100 m. */
export function spotNames(): (place: HitPlace) => { spot: string; distance: number } {
  const known: number[] = []
  return ({ faceId = 'aim', distance: own }) => {
    let distance = known.find((d) => Math.abs(d - own) <= 0.05)
    if (distance === undefined) {
      distance = own
      known.push(own)
    }
    return { spot: `${faceId} ${distance}`, distance }
  }
}
