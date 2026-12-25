/** Whether the browser refused to delete a photo: the screen of its group is left by then, so every screen says so. Apart from photos.ts, which the first screen does not load. */
import { useSyncExternalStore } from 'react'

let notDeleted = false
const listeners = new Set<() => void>()

export function sayNotDeleted(value: boolean): void {
  notDeleted = value
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useNotDeleted = (): boolean => useSyncExternalStore(subscribe, () => notDeleted)
