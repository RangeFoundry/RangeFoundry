/** Adding, editing, deleting and joining the target faces the user entered. */
import type { Group, OwnFace, ShotbookFile } from './model.ts'

/** What a face scores and is drawn by: all but its id, its name and whether it is offered. */
export type FaceSizes = Omit<OwnFace, 'id' | 'name' | 'retired'>

const sizeKey = ({ rings, innerTen, blackDiameter, paper }: FaceSizes) =>
  JSON.stringify([
    rings.map((r) => [r.value, r.diameter, r.white]),
    innerTen,
    blackDiameter,
    paper?.width,
    paper?.height,
  ])

export const sameSizes = (a: FaceSizes, b: FaceSizes): boolean => sizeKey(a) === sizeKey(b)

/** `faces` with `id` no longer offered; `next` takes its place. */
const retired = (faces: readonly OwnFace[], id: string, next?: string): OwnFace[] =>
  faces.map((f) => (f.id === id ? { ...f, retired: next === undefined ? {} : { next } } : f))

/** `file` with `face`, in place of the face `replaces` where one is given: that one goes when it has the same id, as a new name alone does not change what a group scored. */
export function withOwnFace(file: ShotbookFile, face: OwnFace, replaces?: string): ShotbookFile {
  const { faces = [] } = file
  if (replaces === face.id) return { ...file, faces: faces.map((f) => (f.id === replaces ? face : f)) }
  return { ...file, faces: [...(replaces === undefined ? faces : retired(faces, replaces, face.id)), face] }
}

/** `file` that no longer offers the face `id`. */
export const withoutOwnFace = (file: ShotbookFile, id: string): ShotbookFile => ({
  ...file,
  faces: retired(file.faces ?? [], id),
})

/** `file` with those of `faces` it does not have, and without offering one that is retired in `faces`; the same file when that changes nothing. */
export function withFaces(file: ShotbookFile, faces: readonly OwnFace[] = []): ShotbookFile {
  const { faces: here = [] } = file
  const theirs = new Map(faces.map((f) => [f.id, f]))
  const joined = here.map((f) => {
    const old = theirs.get(f.id)?.retired
    return old && !f.retired ? { ...f, retired: old } : f
  })
  const known = new Set(here.map((f) => f.id))
  const more = faces.filter((f) => !known.has(f.id))
  const isSame = more.length === 0 && joined.every((f, i) => f === here[i])
  return isSame ? file : { ...file, faces: [...joined, ...more] }
}

/** `next`, to be joined with `file`: a face whose id stands for other sizes there gets an id of its own, with its groups, so that both keep their score; the same one when it is opened again. `freeId` makes one. */
export function withFreeFaceIds(
  next: ShotbookFile,
  file: Pick<ShotbookFile, 'faces'>,
  freeId: () => string,
): ShotbookFile {
  const { faces = [] } = next
  const { faces: here = [] } = file
  const used = new Set(faces.map((f) => f.id))
  const free = new Map<string, string>()
  for (const face of faces) {
    if (!here.some((f) => f.id === face.id && !sameSizes(f, face))) continue
    // the one it got when the same file was opened before
    const copy = here.find((f) => !used.has(f.id) && f.name === face.name && sameSizes(f, face))
    const id = copy?.id ?? freeId()
    used.add(id)
    free.set(face.id, id)
  }
  if (free.size === 0) return next
  const idOf = (id: string) => free.get(id) ?? id
  const moved = (g: Group): Group => ({
    ...g,
    ...(g.faceId !== undefined && { faceId: idOf(g.faceId) }),
    ...(g.suggestedFaceId !== undefined && { suggestedFaceId: idOf(g.suggestedFaceId) }),
  })
  return {
    ...next,
    sessions: next.sessions.map((s) => ({ ...s, groups: s.groups.map(moved) })),
    faces: faces.map((f) => ({
      ...f,
      id: idOf(f.id),
      ...(f.retired?.next !== undefined && { retired: { next: idOf(f.retired.next) } }),
    })),
  }
}
