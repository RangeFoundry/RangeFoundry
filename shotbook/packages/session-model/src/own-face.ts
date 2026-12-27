/**
 * The target faces the user entered. The sizes behind an id never change: an edit adds a face and retires the one
 * before, and so does a delete, so every group keeps the rings it was shot on. What changes and joins them is in
 * `own-face-edit.ts`, which the first screen does not load.
 */
import type { OwnFace, ShotbookFile } from './model.ts'

/** The faces to offer. */
export const ownFaces = ({ faces = [] }: Pick<ShotbookFile, 'faces'>): OwnFace[] => faces.filter((f) => !f.retired)

/** The face `id` and those that took its place since, the last one at the end. */
export function facesSince({ faces = [] }: Pick<ShotbookFile, 'faces'>, id: string): string[] {
  const ids: string[] = []
  // each once: those of a damaged file may go round in a circle
  for (let next: string | undefined = id; next !== undefined && !ids.includes(next); ) {
    const now: string = next
    ids.push(now)
    next = faces.find((f) => f.id === now)?.retired?.next
  }
  return ids
}

/** The face to offer for a new group after one shot on `id`: the last edited one for an own face, none for a deleted one. */
export function currentFaceId(file: Pick<ShotbookFile, 'faces'>, id: string): string | undefined {
  const last = facesSince(file, id).at(-1)
  return file.faces?.find((f) => f.id === last)?.retired ? undefined : last
}
