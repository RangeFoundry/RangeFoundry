/** The photos shared from this device, kept in the browser: without its delete secret nobody can delete a photo. */
import { type DBSchema, type IDBPDatabase, type OpenDBCallbacks, openDB } from 'idb'

export interface SharedPhoto {
  id: string
  /** Deletes the photo on the server. */
  secret: string
  /** When the user said yes, ms. */
  at: number
  shots: number
  /** The name sent with it. */
  name?: string | undefined
  /** The user allowed it on the public photo page. */
  isPublic: boolean
  /** `lost`: the server does not know the photo and so did not delete it. */
  state: 'waiting' | 'sent' | 'deleting' | 'lost'
  /** Uploads begun that the server did not refuse: over 0 it may have the photo even when no answer came. */
  open: number
  /** The upload, until it is sent; as bytes, since WebKit loses the file behind a Blob when its record is written back. */
  body?: ArrayBuffer | undefined
}

interface Schema extends DBSchema {
  photos: { key: string; value: SharedPhoto }
}

export interface SharedStore {
  /** The newest first. */
  all: () => Promise<SharedPhoto[]>
  add: (photo: SharedPhoto) => Promise<void>
  /** Replaces the photo by what `edit` gives, or removes it for undefined; gives what is stored then. No other tab writes in between. */
  change: (id: string, edit: (photo: SharedPhoto) => SharedPhoto | undefined) => Promise<SharedPhoto | undefined>
}

type Upgrade = NonNullable<OpenDBCallbacks<Schema>['upgrade']>

const create: Upgrade = (db) => {
  db.createObjectStore('photos', { keyPath: 'id' })
}

export function sharedStore(name = 'shotbook-shared-photos'): SharedStore {
  // a connection for each call: a browser can drop one that stays open
  const using = async <T>(run: (db: IDBPDatabase<Schema>) => Promise<T>, upgrade = create): Promise<T> => {
    const db = await openDB<Schema>(name, 1, { upgrade })
    try {
      return await run(db)
    } finally {
      db.close()
    }
  }
  return {
    all: async () => {
      let isNew = false
      const read = using(
        (db) => db.getAll('photos'),
        // no database yet: none is made to read it, so that who never shares gets none
        (_db, _old, _new, tx) => {
          isNew = true
          tx.done.catch(() => {})
          tx.abort()
        },
      )
      const photos = await read.catch((error: unknown) => {
        if (isNew) return []
        throw error
      })
      return photos.toSorted((a, b) => b.at - a.at)
    },
    add: async (photo) => {
      await using((db) => db.add('photos', photo))
    },
    change: (id, edit) =>
      using(async (db) => {
        const tx = db.transaction('photos', 'readwrite')
        const held = await tx.store.get(id)
        const next = held && edit(held)
        if (next) await tx.store.put(next)
        else if (held) await tx.store.delete(id)
        await tx.done
        return next
      }),
  }
}
