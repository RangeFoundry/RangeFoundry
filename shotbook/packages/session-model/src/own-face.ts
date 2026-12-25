/**
 * The target faces the user entered. The sizes behind an id never change: an edit adds a face and retires the one
 * before, and so does a delete, so every group keeps the rings it was shot on. What changes and joins them is in
 * `own-face-edit.ts`, which the first screen does not load.
 */
import type { OwnFace, ShotbookFile } from './model.ts'

/** The faces to offer. */
export const ownFaces = ({ faces = [] }: Pick<ShotbookFile, 'faces'>): OwnFace[] => faces.filter((f) => !f.retired)

/** The face to offer for a new group after one shot on `id`: the last edited one for an own face, none for a deleted one. */
export function currentFaceId({ faces = [] }: ShotbookFile, id: string): string | undefined {
  let current: string | undefined = id
  // no more steps than faces: those of a damaged file may go round in a circle
  for (let i = 0; i <= faces.length; i++) {
    const old = faces.find((f) => f.id === current)?.retired
    if (!old) return current
    current = old.next
  }
  return undefined
}
