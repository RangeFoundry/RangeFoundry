/** Keeps the working file in the browser: each change at once, one save at a time, and again when the page is hidden; a page shown again checks whether another tab changed the stored copy. */

import { useText } from '@rangefoundry/range-ui'
import {
  type AutosaveStore,
  ChangedElsewhereError,
  type Changes,
  FileReaderError,
  Saver,
  type SaverEvents,
  ShotbookFileError,
  SlowSaveError,
} from '@rangefoundry/session-file'
import { isEmptyFile, type ShotbookFile } from '@rangefoundry/session-model'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { useEffect, useState } from 'react'
import { readStored, storageBlocked, writeStored } from './stored.ts'

/** Whether `error`, of reading or writing the stored copy, means that the browser keeps nothing for this page. A reload does not help then, so autosave tries at once and says why it fails, before the user types anything; it never replaces a copy it has not read. */
export const isBlocked = (error: unknown) =>
  !(error instanceof ShotbookFileError) &&
  // a copy was found, and only the part that reads it is missing
  !(error instanceof FileReaderError) &&
  (storageBlocked() || (error instanceof DOMException && error.name === 'SecurityError'))

/** What `error` says for who looks into it; nothing where its plain words say all. One bad value may name many fields: the first five. */
export function detailsOf(error: unknown): string | undefined {
  if (error instanceof FileReaderError) return undefined
  return error instanceof ShotbookFileError ? error.details.slice(0, 5).join('; ') || undefined : String(error)
}

/** Why the browser did not store the sessions, in plain words. */
function whyNotStored(error: unknown, t: Translate): string {
  if (error instanceof ChangedElsewhereError) return t('save.changedElsewhere')
  if (error instanceof FileReaderError) return t('reader.missing')
  if (error instanceof SlowSaveError) return t('save.slow')
  if (error instanceof ShotbookFileError) {
    const details = detailsOf(error)
    return `${t('save.invalid', { problems: error.problems.map(t.message).join(' ') })}${details ? ` (${details})` : ''}`
  }
  if (error instanceof DOMException && error.name === 'QuotaExceededError') return t('save.full')
  if (isBlocked(error)) return t('save.blocked')
  return t('save.failed', { error: String(error) })
}

/** Asks the browser not to delete the sessions when space runs low or the app is not used for a while. */
async function keepStorage(): Promise<void> {
  // only in a secure context; it may ask the user, so not again once granted
  if (await navigator.storage?.persisted?.()) return
  await navigator.storage?.persist?.()
}

const storedAtKey = 'shotbook.storedAt'

/** When this browser last stored the sessions; undefined when it is not known. */
function readStoredAt(): Date | undefined {
  const ms = Number(readStored(storedAtKey))
  return ms > 0 ? new Date(ms) : undefined
}

/** Makes the browser ask before it leaves the page. */
const askToStay = (event: Event) => event.preventDefault()

/** Drops that question, for a user who has answered one already. */
export const leaveUnasked = () => window.removeEventListener('beforeunload', askToStay)

/** Whether the store holds the last change. */
interface Autosave {
  /** Why it does not, in plain words. */
  notStored: string | undefined
  /** Because the part of the app that writes files did not load. */
  partMissing: boolean
  /** Because another tab changed the stored copy. */
  changedElsewhere: boolean
  /** When the save under way began, ms; undefined when there is none. */
  savingSince: number | undefined
  /** The stored copy has sessions or own target faces; it may be older than what is shown while a save is under way. */
  holdsWork: boolean
  /** The time of the last save, also of an earlier visit. */
  storedAt: Date | undefined
  /** The same, while that save has the file as it is now. */
  heldAt: Date | undefined
  loaded: Saver['loaded']
  kept: AutosaveStore['kept']
  /** Says before the first save that it will fail with `error`. */
  willFail: (error: unknown) => void
}

let holds: () => Promise<boolean> = () => Promise.resolve(false)
const afterSave = new Set<() => void>()
let before: SaverEvents['before']

/** Whether the sessions as the user has them now are stored: what belongs to them, but is kept elsewhere, must not get ahead of them. */
export const sessionsStored = (): Promise<boolean> => holds()

/** Calls `listener` after each save of the sessions, and when a page shown again finds them stored: another tab may have taken its change back. Gives what ends it. */
export const onSessionsStored = (listener: () => void): (() => void) => {
  afterSave.add(listener)
  return () => afterSave.delete(listener)
}

/** Has each save of the sessions wait for what `ready` gives, which must end soon and never reject. */
export const beforeSessions = (ready: NonNullable<typeof before>): void => {
  before = ready
}

const tellStored = () => {
  for (const listener of afterSave) listener()
}

/** Saves `file` to `store` at each change while `on`. */
export function useAutosave(store: AutosaveStore, file: ShotbookFile, on: boolean, changes: Changes): Autosave {
  const t = useText()
  const [error, setError] = useState<unknown>()
  const [savingSince, setSavingSince] = useState<number>()
  const [held, setHeld] = useState<ShotbookFile>()
  const [storedAt, setStoredAt] = useState(readStoredAt)
  const [saver] = useState(
    () =>
      new Saver(store, {
        before: () => before?.(),
        onResult: setError,
        onSaving: (since) => {
          setSavingSince(since)
          // the browser drops a save that has not ended when the page goes; here and not in an effect, so that no moment is missed
          if (since === undefined) leaveUnasked()
          else window.addEventListener('beforeunload', askToStay)
        },
        onHeld: setHeld,
        onStored: () => {
          const now = new Date()
          setStoredAt(now)
          // where it is refused, the sessions are stored all the same; only the next visit does not know when
          writeStored(storedAtKey, String(now.getTime()))
          tellStored()
        },
      }),
  )

  const { made, shown } = changes
  useEffect(() => {
    holds = () => saver.holds(made)
  }, [saver, made])
  useEffect(() => {
    if (on) saver.save(file, shown)
    else saver.hold()
  }, [saver, file, on, shown])

  // a phone may end a hidden app at any time
  useEffect(() => {
    const onVisibility = () => {
      saver.retry()
      if (on && document.visibilityState === 'visible') void saver.check().then((holdsAll) => holdsAll && tellStored())
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', saver.retry)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', saver.retry)
    }
  }, [saver, on])

  const hasWork = on && !isEmptyFile(file)
  useEffect(() => {
    // refused or not there: the sessions are stored all the same
    if (hasWork) keepStorage().catch((e: unknown) => console.error(e))
  }, [hasWork])

  return {
    notStored: error === undefined ? undefined : whyNotStored(error, t),
    partMissing: error instanceof FileReaderError,
    changedElsewhere: error instanceof ChangedElsewhereError,
    savingSince,
    holdsWork: held !== undefined && !isEmptyFile(held),
    storedAt,
    heldAt: held === file ? storedAt : undefined,
    loaded: saver.loaded,
    kept: store.kept,
    willFail: setError,
  }
}
