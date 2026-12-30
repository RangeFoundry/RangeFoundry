import type { Group, Point } from '@rangefoundry/session-model'
import type { DBSchema, IDBPTransaction } from 'idb'
import { connection } from './connection.ts'

/** The straightened photo of a group and its place on the target, m: x right, y up. It is kept in this browser and never in a session file. */
export interface GroupPhoto {
  id: string
  sessionId: string
  groupId: string
  /** The JPEG as bytes: WebKit loses the file behind a Blob when its record is written back. */
  picture: ArrayBuffer
  left: number
  top: number
  width: number
  height: number
  /** Where the shots of its group are or were. Ids such as "g1" repeat between files; these places do not. */
  places: readonly Point[]
  /** The group has no shots left to tell it by. */
  emptied?: boolean
  /** The bullet its holes clearly speak for, m. */
  bullet?: number
}

/** A change of the store. */
export interface PhotoStep {
  /** The photos it put in; none when all photos were deleted in between, also in another tab. */
  photos: readonly GroupPhoto[]
  /** The photos it took out. */
  gone: readonly GroupPhoto[]
  /** Takes it back, which is a step too: its own way back does it again. */
  back: () => Promise<PhotoStep>
}

/** What waits for the sessions to be stored. */
export interface Unwritten {
  added: readonly GroupPhoto[]
  /** Whether a photo is to be deleted. */
  deletes: boolean
}

/**
 * Keeps the photos of the groups between visits. A change holds at once for this store, but reaches the disk only when
 * the sessions it belongs to are there: else a reload would bring back sessions whose photos are gone or are others'.
 * It rejects, and changes nothing, when the browser refuses it then.
 */
export interface PhotoStore {
  /** The photo of the group; undefined for a group of another file with the same ids. */
  find(sessionId: string, group: Group): Promise<GroupPhoto | undefined>
  /** Deletes `old` and stores `next` in its place, or several of new groups, all or none; either may be missing. */
  swap(old: GroupPhoto | undefined, next: GroupPhoto | GroupPhoto[] | undefined): Promise<PhotoStep>
  /** Notes where the shots of the photo's group are now, so that `find` knows the group again; nothing when the photo is gone. */
  follow(photo: GroupPhoto, shots: readonly Point[]): Promise<void>
  /** Deletes the photos of these groups. */
  take(sessionId: string, groups: readonly Group[]): Promise<PhotoStep>
  /** Copies the photos of these groups for the same groups of another session, or for its group `groupId`, in place of what those have there already, as a move that was cut short leaves it: it would show once the copy is removed. `newId` gives each its id. */
  copy(
    sessionId: string,
    groups: readonly Group[],
    to: { sessionId: string; groupId?: string },
    newId: () => string,
  ): Promise<PhotoStep>
  /** Writes the changes that waited, if the sessions are stored now; when the browser refuses them they go on waiting. */
  settle(): Promise<void>
  unwritten(): Unwritten
  /** What is on the disk. */
  usage(): Promise<{ count: number; bytes: number }>
  /** Deletes all photos for good, whatever the sessions: no undo from before brings one back. */
  clear(): Promise<void>
}

interface PhotoSchema extends DBSchema {
  photos: { key: string; value: GroupPhoto; indexes: { group: [string, string] } }
  /** `cleared`: how often all photos were deleted. */
  counts: { key: 'cleared'; value: number }
}

type Change = IDBPTransaction<PhotoSchema, ['photos', 'counts'], 'readwrite'>

const samePlace = (a: Point, b: Point) => a.x === b.x && a.y === b.y

const holdsOne = ({ places }: GroupPhoto, shots: readonly Point[]) =>
  shots.some((s) => places.some((p) => samePlace(p, s)))

const isOf = (photo: GroupPhoto, { shots }: Group) =>
  shots.length === 0 ? photo.emptied === true : holdsOne(photo, shots)

/** A change that waits: the photo as it is to be, or undefined to delete it. */
interface Waiting {
  photo: GroupPhoto | undefined
  /** It is put in; else it is only written over the one there, which another tab may have deleted. */
  added: boolean
}

const clearedIn = async (tx: Change) => (await tx.objectStore('counts').get('cleared')) ?? 0

/** `photo` with the places of `shots`; undefined when it needs no change. */
function followed(photo: GroupPhoto, shots: readonly Point[]): GroupPhoto | undefined {
  const emptied = shots.length === 0
  if (emptied ? photo.emptied : !photo.emptied && holdsOne(photo, shots)) return undefined
  const places = holdsOne(photo, shots) ? photo.places : [...photo.places, ...shots.map(({ x, y }) => ({ x, y }))]
  return { ...photo, emptied, places }
}

/** Writes the changes `due`, unless all photos were deleted since `cleared`. */
async function writeIn(tx: Change, due: readonly [string, Waiting][], cleared: number): Promise<void> {
  const photos = tx.objectStore('photos')
  if ((await clearedIn(tx)) !== cleared) return
  for (const [id, { photo, added }] of due)
    if (!photo) await photos.delete(id)
    else if (added || (await photos.get(id))) await photos.put(photo)
}

function connect(name: string) {
  const connected = connection<PhotoSchema>(name, (database) => {
    database.createObjectStore('photos', { keyPath: 'id' }).createIndex('group', ['sessionId', 'groupId'])
    database.createObjectStore('counts')
  })
  /** Runs `work` in one transaction, which is dropped when it fails. */
  const run = <T>(work: (tx: Change) => Promise<T>): Promise<T> =>
    connected(async (d) => {
      const tx = d.transaction(['photos', 'counts'], 'readwrite')
      try {
        const result = await work(tx)
        await tx.done
        return result
      } catch (e) {
        tx.done.catch(() => undefined)
        try {
          tx.abort()
        } catch {
          // it has ended by itself
        }
        throw e
      }
    })
  return { connected, run }
}

/** The photos on the disk with the changes that wait for `stored`, which tells whether the sessions as they are now are stored. */
function photosWaiting(name: string, stored: () => Promise<boolean>) {
  const { connected, run } = connect(name)
  let waiting: ReadonlyMap<string, Waiting> = new Map()
  let cleared = 0
  /** How often all photos were deleted; what waited since before the last time goes too. */
  const countCleared = async () => {
    const now = (await connected((d) => d.get('counts', 'cleared'))) ?? 0
    if (now !== cleared) waiting = new Map()
    cleared = now
    return now
  }
  const settle = async () => {
    const due = [...waiting]
    // a change made while this waits is not in `due`: its sessions may not be stored
    if (due.length === 0 || !(await stored())) return
    await run((tx) => writeIn(tx, due, cleared))
    waiting = new Map([...waiting].filter(([id, w]) => !due.some(([dueId, d]) => dueId === id && d === w)))
  }
  return {
    connected,
    run,
    settle,
    countCleared,
    waiting: () => [...waiting.values()],
    get: async (id: string) => {
      const change = waiting.get(id)
      return change ? change.photo : connected((d) => d.get('photos', id))
    },
    /** The photos of `group`, in the session under the id `groupId`; not those of another file with the same ids. */
    of: async (sessionId: string, group: Group, groupId = group.id) => {
      const there = await connected((d) => d.getAllFromIndex('photos', 'group', [sessionId, groupId]))
      const changed = [...waiting.values()].flatMap(({ photo }) => photo ?? [])
      return [
        ...there.filter(({ id }) => !waiting.has(id)),
        ...changed.filter((photo) => photo.sessionId === sessionId && photo.groupId === groupId),
      ].filter((photo) => isOf(photo, group))
    },
    /** Deletes `gone` and puts `photos` in, or changes nothing. */
    change: async (gone: readonly GroupPhoto[], photos: readonly GroupPhoto[], added = true) => {
      const before = waiting
      const next = new Map(before)
      for (const { id } of gone) next.set(id, { photo: undefined, added: false })
      for (const photo of photos) next.set(photo.id, { photo, added: added || before.get(photo.id)?.added === true })
      waiting = next
      try {
        await settle()
      } catch (e) {
        waiting = before
        throw e
      }
    },
  }
}

/** A {@link PhotoStore} in the browser's IndexedDB database `name`. `stored` tells whether the sessions as they are now are stored; call `settle` once they are. One change at a time. */
export function indexedDbPhotos(stored: () => Promise<boolean>, name = 'shotbook-photos'): PhotoStore {
  const { connected, run, settle, countCleared, waiting, get, of, change } = photosWaiting(name, stored)
  /** Puts the photos `put` in place of `out`, which another tab may have deleted. A step back or again puts none when all photos were deleted since it was at `cleared`. */
  const exchange = async (p: {
    out?: readonly GroupPhoto[]
    put?: readonly GroupPhoto[]
    cleared?: number
  }): Promise<PhotoStep> => {
    const { out = [], put = [], cleared } = p
    const now = await countCleared()
    // as they are now: their shots may have moved since
    const found = await Promise.all(out.map(({ id }) => get(id)))
    const gone = found.filter((photo) => photo !== undefined)
    const photos = cleared === undefined || cleared === now ? put : []
    await change(gone, photos)
    return { photos, gone, back: () => exchange({ out: photos, put: gone, cleared: now }) }
  }
  /** The photos of `groups`, in the session under the id `groupId` if given. */
  const photosOf = async (sessionId: string, groups: readonly Group[], groupId?: string) => {
    await countCleared()
    return (await Promise.all(groups.map((g) => of(sessionId, g, groupId)))).flat()
  }
  return {
    find: async (sessionId, group) => (await photosOf(sessionId, [group]))[0],
    swap: (old, next) => exchange({ out: old ? [old] : [], put: next ? [next].flat() : [] }),
    follow: async ({ id }, shots) => {
      await countCleared()
      const kept = await get(id)
      const next = kept && followed(kept, shots)
      if (next) await change([], [next], false)
    },
    take: async (sessionId, groups) => exchange({ out: await photosOf(sessionId, groups) }),
    copy: async (sessionId, groups, to, newId) => {
      const out = await photosOf(to.sessionId, groups, to.groupId)
      const photos = await photosOf(sessionId, groups)
      return exchange({ out, put: photos.map((photo) => ({ ...photo, ...to, id: newId() })) })
    },
    settle,
    unwritten: () => ({
      added: waiting().flatMap(({ photo, added }) => (photo && added ? photo : [])),
      deletes: waiting().some(({ photo }) => !photo),
    }),
    usage: async () => {
      const all = await connected((d) => d.getAll('photos'))
      return { count: all.length, bytes: all.reduce((sum, p) => sum + p.picture.byteLength, 0) }
    },
    clear: () =>
      run(async (tx) => {
        await tx.objectStore('photos').clear()
        await tx.objectStore('counts').put((await clearedIn(tx)) + 1, 'cleared')
      }),
  }
}
