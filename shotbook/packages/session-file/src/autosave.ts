import { fileVersion, type ShotbookFile } from '@rangefoundry/session-model'
import type { DBSchema, IDBPDatabase, IDBPObjectStore } from 'idb'
import { connection } from './connection.ts'
import { ChangedElsewhereError, ShotbookFileError } from './error.ts'
import type { ReadFile } from './file.ts'
import { fileReader, loadFileReader } from './reader.ts'

/** The text that was stored when a newer app saved for the first time, and when that was. */
export interface KeptCopy {
  text: string
  at: Date
}

/** Keeps the working file between visits. */
export interface AutosaveStore {
  /** The last file saved, or undefined when there is none; throws a `ShotbookFileError` with the stored text when that is unreadable, and a `FileReaderError` when it could not be checked. */
  load(): Promise<ReadFile | undefined>
  /** Throws a `ChangedElsewhereError`, and writes nothing, when the stored copy is not the one last loaded or saved here. */
  save(file: ShotbookFile): Promise<void>
  /** Whether there is a stored copy that is not the one last loaded or saved here; `save` then refuses. */
  changedElsewhere(): Promise<boolean>
  /** The copy from before the last update; the first save after 30 days deletes it. */
  readonly kept: () => Promise<KeptCopy | undefined>
  clear(): Promise<void>
}

/** Which app last made an entry `before`, by the `fileVersion` it knows, and when, ms. The version in the text says nothing of that: a file is written in the oldest one that has all it holds. */
interface BeforeOf {
  app: number
  at: number
}

interface AutosaveSchema extends DBSchema {
  // `current` and `before`: the file text, so a stored copy goes through the same migration and validation as an opened file;
  // `beforeOf` apart from them: a save reads a few bytes, not another whole file
  files: { key: string; value: string | BeforeOf }
}

type Files = IDBPObjectStore<AutosaveSchema, ['files'], 'files', 'readwrite'>

const key = 'current'
const hour = 60 * 60 * 1000
const keepBefore = 30 * 24 * hour

const textIn = (value: string | BeforeOf | undefined) => (typeof value === 'string' ? value : undefined)
const beforeOfIn = (value: string | BeforeOf | undefined) => (typeof value === 'object' ? value : undefined)

const isFull = (error: unknown) => error instanceof DOMException && error.name === 'QuotaExceededError'

/** The stored text as a store last saw it. */
interface Seen {
  known: string | undefined
  /** It is no file this app reads: who saves over it has confirmed that it goes, and the copy from before with it. */
  isUnreadable: boolean
}

/** Writes what the save that replaces `stored` changes of the copy from before: it goes where it may not take the room (`copies`), or is too old; `made` when that copy was, unless this is the first save of a newer app. */
function renewBefore(store: Files, stored: string | undefined, made: number | undefined, copies: boolean) {
  if (made !== undefined) {
    const age = Date.now() - made
    // from the future: the clock was ahead, and nobody knows how old the copy is; a clock set right by minutes is no reason
    return copies && age <= keepBefore && age > -hour ? [] : [store.delete('before')]
  }
  const text = stored === undefined ? [] : [copies ? store.put(stored, 'before') : store.delete('before')]
  return [...text, store.put({ app: fileVersion, at: Date.now() }, 'beforeOf')]
}

/** Stores `text`, and at the first save of a newer app the text it replaces as `before`; without `room` for both, `before` goes. */
async function write(d: IDBPDatabase<AutosaveSchema>, text: string, seen: Seen, room: boolean): Promise<void> {
  const { known, isUnreadable } = seen
  // the check and the writes are one transaction, so no other tab writes in between, and all are stored or none
  const { store, done } = d.transaction('files', 'readwrite')
  const [current, beforeOf] = await Promise.all([store.get(key), store.get('beforeOf')])
  const stored = textIn(current)
  // none: the browser cleared it, and there is nothing to lose; the same text: an earlier try did store it
  if (stored !== undefined && stored !== known && stored !== text) throw new ChangedElsewhereError()
  const last = isUnreadable ? undefined : beforeOfIn(beforeOf)
  const made = last && last.app >= fileVersion ? last.at : undefined
  // the text first: where it fails, no copy has been deleted
  await Promise.all([store.put(text, key), ...renewBefore(store, stored, made, room && !isUnreadable), done])
}

type Connected = ReturnType<typeof connection<AutosaveSchema>>

/** As {@link write}: once more without the copy from before where that fails, as the new work is worth more. A full device says so in many ways, so any error counts. */
async function writeInRoom(connected: Connected, text: string, seen: Seen): Promise<void> {
  try {
    await connected((d) => write(d, text, seen, true))
  } catch (error) {
    if (error instanceof ChangedElsewhereError) throw error
    await connected((d) => write(d, text, seen, false))
  }
}

/** The copy from before the last update, with its day. */
async function keptIn(d: IDBPDatabase<AutosaveSchema>): Promise<KeptCopy | undefined> {
  const { store } = d.transaction('files')
  const [before, of] = await Promise.all([store.get('before'), store.get('beforeOf')])
  const text = textIn(before)
  const made = beforeOfIn(of)
  return text !== undefined && made ? { text, at: new Date(made.at) } : undefined
}

/** An {@link AutosaveStore} in the browser's IndexedDB database `name`, opened on first use and again when the browser drops the connection. */
export function indexedDbAutosave(name = 'shotbook'): AutosaveStore {
  const connected = connection<AutosaveSchema>(
    name,
    (database) => {
      database.createObjectStore('files')
    },
    (error) => error instanceof ChangedElsewhereError || isFull(error),
  )
  // the stored text as this store last saw it: a tab of any app version that wrote since has left another one
  let seen: Seen = { known: undefined, isUnreadable: false }
  const read = async () => textIn(await connected((d) => d.get('files', key)))

  return {
    load: async () => {
      const loading = loadFileReader()
      // a failure counts only once there is something to read; else the first save tries again and tells
      loading.catch(() => {})
      const text = await read()
      if (text === undefined) {
        seen = { known: text, isUnreadable: false }
        return text
      }
      const { readShotbook } = await loading
      // not before: a copy nobody could check is not known, so no save replaces it
      seen = { known: text, isUnreadable: false }
      try {
        return readShotbook(text)
      } catch (error) {
        if (!(error instanceof ShotbookFileError)) throw error
        seen = { known: text, isUnreadable: true }
        throw new ShotbookFileError(error.problems, text, error.details)
      }
    },
    changedElsewhere: async () => {
      const before = seen.known
      const text = await read()
      // a save that ended meanwhile makes this reading the older one
      return text !== undefined && text !== before && seen.known === before
    },
    save: async (file) => {
      // no wait once it is loaded: the page may go away right after a change
      const { serialiseShotbook } = fileReader() ?? (await loadFileReader())
      const text = serialiseShotbook(file)
      await writeInRoom(connected, text, seen)
      seen = { known: text, isUnreadable: false }
    },
    kept: () => connected(keptIn),
    clear: async () => {
      await connected((d) => d.clear('files'))
      seen = { known: undefined, isUnreadable: false }
    },
  }
}
