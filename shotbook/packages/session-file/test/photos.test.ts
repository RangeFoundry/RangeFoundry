import { readFileSync } from 'node:fs'
import type { Group, Shot } from '@rangefoundry/session-model'
import { expect, it, vi } from 'vitest'
import { type GroupPhoto, indexedDbPhotos, type PhotoStore, parseShotbook } from '../src/index.ts'

const file = parseShotbook(readFileSync(new URL('./fixtures/v1.shotbook.json', import.meta.url), 'utf8'))
const groups = file.sessions.flatMap((s) => s.groups)
const [a, b] = groups
if (!a?.shots[0] || !b?.shots[0]) throw new Error('the fixture has two groups with shots')
/** A group of another file that has the ids of `a`, with other shots. */
const stranger: Group = { ...b, id: a.id }

/** A store in the database `name`; `sessions.stored` tells whether the sessions are stored. */
const photos = (name: string, sessions = { stored: true }) =>
  indexedDbPhotos(() => Promise.resolve(sessions.stored), name)

const photoOf = (group: Group, id = `photo of ${group.name}`, size = 3): GroupPhoto => ({
  id,
  sessionId: 's',
  groupId: group.id,
  picture: new ArrayBuffer(size),
  left: -0.1,
  top: 0.1,
  width: 0.2,
  height: 0.2,
  places: group.shots.map(({ x, y }) => ({ x, y })),
})

it('finds the photo of a group, also through a new store', async () => {
  const photo = photoOf(a)
  await photos('finds').swap(undefined, photo)
  const again = photos('finds')
  expect((await again.find('s', a))?.id).toBe(photo.id)
  await expect(again.find('other', a)).resolves.toBeUndefined()
  await expect(again.find('s', b)).resolves.toBeUndefined()
})

it('tells apart the groups of two files with the same ids, and keeps the photo of each', async () => {
  const store = photos('two files')
  await store.swap(undefined, photoOf(a))
  await expect(store.find('s', stranger)).resolves.toBeUndefined()
  await store.swap(undefined, photoOf(stranger, 'theirs'))
  expect((await store.find('s', a))?.id).toBe(photoOf(a).id)
  expect((await store.find('s', stranger))?.id).toBe('theirs')
})

it('finds the photo after every shot of the group moved, and after Undo put them back', async () => {
  const store = photos('follows')
  const shots = a.shots.map((s): Shot => ({ ...s, x: b.shots[0]?.x ?? s.x }))
  const photo = photoOf(a)
  await store.swap(undefined, photo)
  await store.follow(photo, shots)
  expect((await store.find('s', { ...a, shots }))?.id).toBe(photo.id)
  expect((await store.find('s', a))?.id).toBe(photo.id)
})

it('keeps the photo with a group whose shots were all deleted, and deletes it with that group', async () => {
  const store = photos('emptied')
  const [photo, empty] = [photoOf(a), { ...a, shots: [] }]
  await store.swap(undefined, photo)
  // a group of another file with these ids and no shots
  await expect(store.find('s', empty)).resolves.toBeUndefined()
  await store.take('s', [empty])
  await expect(store.usage()).resolves.toMatchObject({ count: 1 })

  await store.follow(photo, [])
  expect((await store.find('s', empty))?.id).toBe(photo.id)
  const taken = await store.take('s', [empty])
  await expect(store.usage()).resolves.toMatchObject({ count: 0 })
  await taken.back()
  await store.follow(photo, a.shots)
  expect((await store.find('s', a))?.id).toBe(photo.id)
  await expect(store.find('s', empty)).resolves.toBeUndefined()
})

it('replaces and takes photos, puts them back, and counts what is kept', async () => {
  const store = photos('lifetime')
  const [old, next] = [photoOf(a, 'old', 10), photoOf(a, 'next', 20)]
  await store.swap(undefined, old)
  const swapped = await store.swap(old, next)
  await store.swap(undefined, photoOf(b, 'b', 5))
  await expect(store.usage()).resolves.toEqual({ count: 2, bytes: 25 })
  const taken = await store.take('s', [a])
  await expect(store.usage()).resolves.toEqual({ count: 1, bytes: 5 })
  expect((await taken.back()).photos.map((p) => p.id)).toEqual(['next'])
  const undone = await swapped.back()
  expect(undone.photos.map((p) => p.id)).toEqual(['old'])
  expect((await store.find('s', a))?.picture.byteLength).toBe(10)
  await expect(store.usage()).resolves.toEqual({ count: 2, bytes: 15 })
  // Redo, and Undo of that
  const redone = await undone.back()
  expect(redone.photos.map((p) => p.id)).toEqual(['next'])
  await expect(store.usage()).resolves.toEqual({ count: 2, bytes: 25 })
  await redone.back()
  expect((await store.find('s', a))?.id).toBe('old')
})

it('copies the photos of a session for its duplicate, and takes the copies back alone', async () => {
  const store = photos('copies')
  await store.swap(undefined, photoOf(a))
  await store.swap(undefined, photoOf(stranger, 'theirs'))
  const copied = await store.copy('s', [a, b], { sessionId: 'duplicate' }, () => 'copy')
  expect((await store.find('duplicate', a))?.id).toBe('copy')
  await expect(store.find('duplicate', b)).resolves.toBeUndefined()
  await copied.back()
  await expect(store.find('duplicate', a)).resolves.toBeUndefined()
  expect((await store.find('s', a))?.id).toBe(photoOf(a).id)
  // under another id, where the session has a group with this one
  await store.copy('s', [a], { sessionId: 'duplicate', groupId: 'new' }, () => 'moved')
  expect((await store.find('duplicate', { ...a, id: 'new' }))?.id).toBe('moved')
  await expect(store.find('duplicate', a)).resolves.toBeUndefined()
})

it('copies to a place in place of what the group has there, which the way back brings again', async () => {
  const store = photos('old copy')
  await store.swap(undefined, { ...photoOf(a, 'left behind'), sessionId: 'back' })
  await store.swap(undefined, { ...photoOf(stranger, 'theirs'), sessionId: 'back' })
  await store.swap(undefined, photoOf(a))
  const copied = await store.copy('s', [a], { sessionId: 'back', groupId: a.id }, () => 'copy')
  const copy = await store.find('back', a)
  expect(copy?.id).toBe('copy')
  const removed = await store.swap(copy, undefined)
  await expect(store.find('back', a)).resolves.toBeUndefined()
  expect((await store.find('back', stranger))?.id).toBe('theirs')
  await removed.back()
  await copied.back()
  expect((await store.find('back', a))?.id).toBe('left behind')
})

it('brings no photo again by Redo after all were deleted', async () => {
  const store = photos('redo')
  const undone = await (await store.swap(undefined, photoOf(a))).back()
  await store.clear()
  expect((await undone.back()).photos).toEqual([])
  await expect(store.usage()).resolves.toMatchObject({ count: 0 })
})

it('brings back no photo after another tab deleted all of them', async () => {
  const [store, tab] = [photos('tabs'), photos('tabs')]
  const [photo, other] = [photoOf(a), photoOf(b)]
  const moved = b.shots.map((s): Shot => ({ ...s, x: a.shots[0]?.x ?? s.x }))
  await store.swap(undefined, photo)
  await store.swap(undefined, other)
  const taken = await store.take('s', [a])
  await tab.clear()
  expect((await taken.back()).photos).toEqual([])
  // still on the screen here
  await store.follow(other, moved)
  const swapped = await store.swap(other, undefined)
  expect((await swapped.back()).photos).toEqual([])
  await expect(store.usage()).resolves.toEqual({ count: 0, bytes: 0 })
  // a new photo is kept, and comes back
  await store.swap(undefined, photo)
  await (await store.swap(photo, undefined)).back()
  await expect(store.usage()).resolves.toMatchObject({ count: 1 })
})

it('keeps the photo before when the browser does not take the next one', async () => {
  const store = photos('refused')
  await store.swap(undefined, photoOf(a))
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('no room', 'QuotaExceededError')
  })
  await expect(store.swap(photoOf(a), photoOf(a, 'next'))).rejects.toThrow('no room')
  put.mockRestore()
  expect((await store.find('s', a))?.id).toBe(photoOf(a).id)
})

const both: Group = { ...a, shots: [...a.shots, ...b.shots] }
const changes: [string, (store: PhotoStore) => Promise<unknown>, Group, string | undefined][] = [
  ['taking the photo of a group', (store) => store.take('s', [a]), a, undefined],
  ['taking the photos of a session', (store) => store.take('s', [a, b]), a, undefined],
  ['removing a photo', (store) => store.swap(photoOf(a), undefined), a, undefined],
  [
    'replacing a photo with its shots',
    (store) => store.swap(photoOf(a), photoOf({ ...b, id: a.id }, 'next')),
    stranger,
    'next',
  ],
  ['adding the shots of a second photo', (store) => store.swap(photoOf(a), photoOf(both, 'next')), both, 'next'],
]
it.each(changes)(
  '%s deletes the photo before only once the sessions are stored, and has put in the next by then',
  async (name, change, after, id) => {
    await photos(name).swap(undefined, photoOf(a))
    const sessions = { stored: false }
    const store = photos(name, sessions)
    const onDisk = () => photos(name).find('s', a)
    await change(store)
    expect((await store.find('s', after))?.id).toBe(id)
    await store.settle()
    // a reload brings back the group with the shots it had: its photo is there, and no other
    expect((await onDisk())?.id).toBe(photoOf(a).id)
    // and one of the sessions as they are now finds the next
    expect((await photos(name).find('s', after))?.id).toBe(id ?? photoOf(a).id)
    await expect(store.usage()).resolves.toMatchObject({ count: id ? 2 : 1 })
    sessions.stored = true
    await store.settle()
    expect((await photos(name).find('s', after))?.id).toBe(id)
    await expect(store.usage()).resolves.toMatchObject({ count: id ? 1 : 0 })
    expect(store.deletes()).toBe(false)
  },
)

it('is found on the disk by the shots before and after a move while the sessions are not stored', async () => {
  const name = 'ahead'
  const sessions = { stored: true }
  const store = photos(name, sessions)
  const photo = photoOf(a)
  const empty = { ...a, shots: [] }
  const found = () =>
    Promise.all([a, stranger, empty].map(async (g) => (await photos(name).find('s', g)) !== undefined))
  await store.swap(undefined, photo)
  sessions.stored = false
  await store.follow(photo, stranger.shots)
  expect(await found()).toEqual([true, true, false])
  sessions.stored = true
  await store.follow(photo, [])
  sessions.stored = false
  await store.follow(photo, a.shots)
  expect(await found()).toEqual([true, true, true])
  sessions.stored = true
  await store.settle()
  expect(await found()).toEqual([true, true, false])
})

it('undoes a change that still waits, and leaves the disk as it was', async () => {
  await photos('waits').swap(undefined, photoOf(a))
  const sessions = { stored: false }
  const store = photos('waits', sessions)
  const taken = await store.take('s', [a])
  await taken.back()
  sessions.stored = true
  await store.settle()
  expect((await photos('waits').find('s', a))?.id).toBe(photoOf(a).id)
})

it('writes nothing that waited once another tab deleted all photos', async () => {
  const sessions = { stored: false }
  const store = photos('waits, cleared', sessions)
  await store.swap(undefined, photoOf(a))
  await store.follow(photoOf(a), [])
  await photos('waits, cleared').clear()
  sessions.stored = true
  await store.settle()
  await expect(store.usage()).resolves.toMatchObject({ count: 0 })
  await expect(store.find('s', a)).resolves.toBeUndefined()
})

it('goes on waiting when the browser refuses what waited', async () => {
  const sessions = { stored: false }
  const store = photos('waits, refused', sessions)
  await store.swap(undefined, photoOf(a))
  await store.take('s', [a])
  sessions.stored = true
  const refused = vi.spyOn(IDBObjectStore.prototype, 'delete').mockImplementation(() => {
    throw new DOMException('no room', 'QuotaExceededError')
  })
  await expect(store.settle()).rejects.toThrow('no room')
  refused.mockRestore()
  expect(store.deletes()).toBe(true)
  await store.settle()
  await expect(store.usage()).resolves.toMatchObject({ count: 0 })
})
