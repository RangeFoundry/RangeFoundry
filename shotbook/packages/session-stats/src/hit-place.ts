/** What the hits of a group are placed on, and whether the results have something without a discipline. Needs no catalogue: the first screen asks it. */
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
export function hitPlace(group: Group, session: Session, aim: Point = group.aim): HitPlace | undefined {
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

const counted = ({ shots }: Group) => shots.filter((s) => !s.excluded).length

/** Whether `groups` have `smallSampleShots` with one cartridge at one distance, the least of a size. */
function hasSize(groups: readonly Group[]): boolean {
  const by = new Map<string, number>()
  for (const group of groups) {
    const { cartridgeId, distance } = group
    const n = counted(group)
    if (cartridgeId === undefined || distance === undefined || n < 2) continue
    const key = `${distance} ${cartridgeId}`
    by.set(key, (by.get(key) ?? 0) + n)
  }
  return [...by.values()].some((n) => n >= smallSampleShots)
}

/** Whether the groups of `sessions` without a discipline have a size, or hits at one place in two sessions. */
// shortcut: takes the aim on a sheet of several bulls from the sheet's middle, load its face if a sheet shot on other bulls each time goes missing
export function hasFreeResults(sessions: readonly Session[]): boolean {
  const free = sessions.map((session) => ({
    session,
    groups: session.groups.filter((g) => g.disciplineId === undefined && counted(g) > 0),
  }))
  if (hasSize(free.flatMap((f) => f.groups))) return true
  const [nameOf, seen] = [spotNames(), new Map<string, Session>()]
  return free.some(({ session, groups }) =>
    groups.some((group) => {
      const place = hitPlace(group, session)
      if (!place) return false
      const { spot } = nameOf(place)
      const first = seen.get(spot) ?? session
      seen.set(spot, first)
      return first !== session
    }),
  )
}
