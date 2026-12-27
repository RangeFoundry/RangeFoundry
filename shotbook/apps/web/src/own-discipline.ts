/** A discipline of the user's own as a record like those of the catalogue: all screens read it as one of them. */
import { type Discipline, ownDistance, ownFederation } from '@rangefoundry/range-catalog'
import { currentFaceId, facesSince, type OwnDiscipline, type OwnFace } from '@rangefoundry/session-model'

/** `m` in mm, without the noise of the factor. */
const length = (m: number) => ({ value: Number((m * 1000).toFixed(6)) })

/**
 * `own` as a record. A stage on a face the user has edited since is shot on the new one; shots on the one before stay
 * where they are and count for the same stage. On a deleted face it stays.
 */
export function ownDisciplineRecord(own: OwnDiscipline, faces: OwnFace[] = []): Discipline {
  const { id, name, stages, tenths, best, retired } = own
  const now = (faceId: string) => currentFaceId({ faces }, faceId) ?? faceId
  const targets = stages.map(({ name: stage, faceId, distance, shots, eventId, alsoScoredAs }) => ({
    faceId: now(faceId),
    distance: length(distance),
    shots,
    ...(stage !== undefined && { stage }),
    ...(eventId !== undefined && { eventId }),
    ...(alsoScoredAs !== undefined && { alsoScoredAs }),
  }))
  const earlier = targets.flatMap(({ faceId }) =>
    faces.flatMap((f) =>
      f.id !== faceId && facesSince({ faces }, f.id).at(-1) === faceId ? { faceId: f.id, now: faceId } : [],
    ),
  )
  return {
    id,
    name,
    federation: ownFederation,
    distance: ownDistance(length(stages[0]?.distance ?? 0).value),
    ...(tenths && { tenths }),
    ...(best !== undefined && { best }),
    targets,
    ...(earlier.length > 0 && { earlier }),
    ...(retired && { hidden: true }),
  }
}
