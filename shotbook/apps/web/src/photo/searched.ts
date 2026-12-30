/** What searches of photos gave, kept with the file while the app has it: several photos are searched before each opens. The photo itself is not kept. */
import { useSyncExternalStore } from 'react'
import type { Detection, DetectRequest } from './protocol.ts'

/** What the user or the sessions said for the search. */
const saidIn = ({ scale, faces, insist, wide, cartridges, holeDiameter }: DetectRequest): string => {
  const ids = [scale.by === 'search' ? scale.stated : [], faces].map((all) => all.map((f) => f.id))
  return JSON.stringify([ids, insist, wide, cartridges, holeDiameter])
}

interface Searched {
  said: string
  /** The faces the user is likely to shoot: which of several a guess is about. */
  prefer: readonly string[]
  found: Detection
}
const all = new WeakMap<File, Searched>()

/** Keeps what a search for the scale of `photo` gave, but not where it ran without the hole model: that may be there the next time. */
export function keepSearch(photo: File, request: DetectRequest, found: Detection): void {
  if (request.scale.by !== 'search' || found.modelLate || found.modelProblem) return
  all.set(photo, { said: saidIn(request), prefer: request.prefer, found })
}

/** What the same search of `photo` gave before: also where the user has said nothing more of faces that look the same than which one it took. */
export function searchedBefore(photo: File, request: DetectRequest): Detection | undefined {
  const kept = all.get(photo)
  if (!kept || request.scale.by !== 'search' || kept.said !== saidIn(request)) return undefined
  const { face, alternatives = [] } = kept.found.scale ?? {}
  const likeliest = (prefer: readonly string[]) =>
    prefer.find((id) => id === face?.id || alternatives.some((f) => f.id === id))
  // of faces that look the same another one may be likelier now, or none any more
  const likely = likeliest(request.prefer)
  return likely === face?.id || likely === likeliest(kept.prefer) ? kept.found : undefined
}

let searching: File | undefined
const watching = new Set<() => void>()
const watch = (tell: () => void) => {
  watching.add(tell)
  return () => watching.delete(tell)
}
const setSearching = (photo: File | undefined): void => {
  searching = photo
  for (const tell of watching) tell()
}

/** Says that `photo` is searched, until the call it gives. */
export function beginSearch(photo: File): () => void {
  setSearching(photo)
  return () => {
    if (searching === photo) setSearching(undefined)
  }
}
/** Says that nothing is searched any more: the searches end with their screen. */
export const endSearches = (): void => setSearching(undefined)
/** The photo that is searched now. */
export const useSearching = (): File | undefined => useSyncExternalStore(watch, () => searching)
