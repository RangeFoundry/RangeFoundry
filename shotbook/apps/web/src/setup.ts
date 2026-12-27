/** What a group is shot with, and what its setup offers once a discipline is picked: what that is shot with. */
import type { Discipline, TargetFace } from '@rangefoundry/range-catalog'
import type { Group, Session, Setup, ShotbookFile } from '@rangefoundry/session-model'
import { withSetup } from '@rangefoundry/session-model'
import { stageDistances } from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'

/** What the user has set for `group`, or without one for the next group of `session`; a suggestion counts only once it is confirmed. */
export const setupOf = (session: Session, group?: Group): Setup => {
  const { cartridgeId, disciplineId, distance } = group ?? session
  return withSetup({}, { cartridgeId, disciplineId, faceId: group?.faceId, distance })
}

/** What the groups of the other sessions of `file` were shot with. */
export const shotBefore = (file: ShotbookFile, session: Session): Setup[] =>
  file.sessions.filter((s) => s.id !== session.id).flatMap((s) => s.groups.map((g) => setupOf(s, g)))

/** The faces a discipline is shot on, each once. */
export const facesOf = (d: Discipline | undefined): string[] => [...new Set(d?.targets.map((t) => t.faceId))]

/** What a discipline is shot with, where the session or the group has something else. */
export type Offer = Pick<Setup, 'distance' | 'faceId'>

/** What to offer after `discipline` was picked for `now`, a group or a session: its distance, unless `faces` tell of several, and for a group its face when it has only one; undefined when all is so already. */
export function offerOf(
  discipline: Discipline,
  now: Setup,
  forGroup: boolean,
  faces: readonly TargetFace[] = [],
): Offer | undefined {
  const distance = discipline.distance.value / 1000
  const isOther = now.distance === undefined || Math.abs(distance - now.distance) > 0.01
  const [faceId, ...others] = facesOf(discipline)
  const offer: Offer = {
    ...(isOther && stageDistances(discipline, faces).length < 2 && { distance: si(distance) }),
    ...(forGroup && faceId !== undefined && others.length === 0 && faceId !== now.faceId && { faceId }),
  }
  return Object.keys(offer).length > 0 ? offer : undefined
}
