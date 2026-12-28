/** What the hits of a group are placed on, and whether the results may have something without a discipline. */
import { distanceOf, type Group, type Point, type Session } from '@rangefoundry/session-model'
import { smallSampleShots } from './stats.ts'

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

/** Whether the results may have something of the groups of `sessions` without a discipline: from two sessions with shots on, or `smallSampleShots` of one session with a cartridge and a distance, the least of a size. Generous, as the first screen has no catalogue: the page tells what is missing. */
export function hasFreeResults(sessions: readonly Session[]): boolean {
  const free = sessions
    .map((s) => s.groups.filter((g) => g.disciplineId === undefined && g.shots.length > 0))
    .filter((groups) => groups.length > 0)
  const sized = free.flat().filter((g) => g.cartridgeId !== undefined && g.distance !== undefined)
  return free.length > 1 || sized.reduce((n, g) => n + g.shots.length, 0) >= smallSampleShots
}
