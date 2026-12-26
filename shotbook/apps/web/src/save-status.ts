/** What the header says about where the work is kept. */

/** A save that takes longer than this shows, ms: one takes 10 to 30, and the words would flicker with each change. */
export const savingAfter = 100

export interface SaveState {
  /** The stored copy has been read, or could not be. */
  loaded: boolean
  /** Changes are saved to the browser; off while a stored copy that could not be read is kept. */
  on: boolean
  /** When the save under way began, ms; undefined when the browser holds the last change. */
  savingSince: number | undefined
  /** The last save, or the check of the stored copy, failed. */
  failed: boolean
  /** The copy in the browser has sessions or own target faces: a new one counts once it is stored, not before. */
  holdsWork: boolean
  /** The file it was last opened from or saved to. */
  fileName: string | undefined
  /** Holds changes not known to be in that file. */
  dirty: boolean
  /** A download of them was started: whether the file is there is not known. */
  downloaded: boolean
}

/** `none`: nothing to say yet, or nothing to keep. */
export type SaveStatusKind = 'none' | 'saving' | 'stored' | 'savedTo' | 'changedSince' | 'downloaded' | 'notSaved'

/** The status of `s` at the time `now`, ms. */
export function saveStatusOf(s: SaveState, now: number): SaveStatusKind {
  if (!s.loaded) return 'none'
  if (s.downloaded && s.dirty) return 'downloaded'
  const kept = s.on && !s.failed
  if (!kept && (s.dirty || !s.fileName)) return 'notSaved'
  if (kept && s.savingSince !== undefined && now - s.savingSince >= savingAfter) return 'saving'
  if (s.fileName) return s.dirty ? 'changedSince' : 'savedTo'
  return s.holdsWork ? 'stored' : 'none'
}
