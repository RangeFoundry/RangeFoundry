import type { ShotbookFile } from '@rangefoundry/session-model'
import type { DBSchema } from 'idb'
import { connection } from './connection.ts'
import { ChangedElsewhereError, ShotbookFileError } from './error.ts'
import type { ReadFile } from './file.ts'
import { fileReader, loadFileReader } from './reader.ts'

/** Keeps the working file between visits. */
export interface AutosaveStore {
  /** The last file saved, or undefined when there is none; throws a `ShotbookFileError` with the stored text when that is unreadable, and a `FileReaderError` when it could not be checked. */
  load(): Promise<ReadFile | undefined>
  /** Throws a `ChangedElsewhereError`, and writes nothing, when the stored copy is not the one last loaded or saved here. */
  save(file: ShotbookFile): Promise<void>
  /** Whether there is a stored copy that is not the one last loaded or saved here; `save` then refuses. */
  changedElsewhere(): Promise<boolean>
  clear(): Promise<void>
}

interface AutosaveSchema extends DBSchema {
  // the file text, so a stored copy goes through the same migration and validation as an opened file
  files: { key: string; value: string }
}

const key = 'current'

/** An {@link AutosaveStore} in the browser's IndexedDB database `name`, opened on first use and again when the browser drops the connection. */
export function indexedDbAutosave(name = 'shotbook'): AutosaveStore {
  const connected = connection<AutosaveSchema>(
    name,
    (database) => {
      database.createObjectStore('files')
    },
    (error) => error instanceof ChangedElsewhereError,
  )
  // the stored text as this store last saw it: a tab of any app version that wrote since has left another one
  let known: string | undefined
  const read = () => connected((d) => d.get('files', key))

  return {
    load: async () => {
      const loading = loadFileReader()
      // a failure counts only once there is something to read; else the first save tries again and tells
      loading.catch(() => {})
      const text = await read()
      if (text === undefined) {
        known = text
        return text
      }
      const { readShotbook } = await loading
      // not before: a copy nobody could check is not known, so no save replaces it
      known = text
      try {
        return readShotbook(text)
      } catch (error) {
        throw error instanceof ShotbookFileError ? new ShotbookFileError(error.problems, text, error.details) : error
      }
    },
    changedElsewhere: async () => {
      const before = known
      const text = await read()
      // a save that ended meanwhile makes this reading the older one
      return text !== undefined && text !== before && known === before
    },
    save: async (file) => {
      // no wait once it is loaded: the page may go away right after a change
      const { serialiseShotbook } = fileReader() ?? (await loadFileReader())
      const text = serialiseShotbook(file)
      await connected(async (d) => {
        // the check and the write are one transaction, so no other tab writes in between
        const tx = d.transaction('files', 'readwrite')
        const stored = await tx.store.get(key)
        // none: the browser cleared it, and there is nothing to lose; the same text: an earlier try did store it
        if (stored !== undefined && stored !== known && stored !== text) throw new ChangedElsewhereError()
        await Promise.all([tx.store.put(text, key), tx.done])
      })
      known = text
    },
    clear: async () => {
      await connected((d) => d.delete('files', key))
      known = undefined
    },
  }
}
