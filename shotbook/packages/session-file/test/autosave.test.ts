import { readFileSync } from 'node:fs'
import { emptyShotbookFile, fileVersion } from '@rangefoundry/session-model'
import { deleteDB, openDB } from 'idb'
import { afterEach, expect, it, vi } from 'vitest'
import { ChangedElsewhereError, indexedDbAutosave, parseShotbook, ShotbookFileError } from '../src/index.ts'
import { migrate } from '../src/migrate.ts'

vi.mock('../src/migrate.ts', async (original) => {
  const real = await original<typeof import('../src/migrate.ts')>()
  return { ...real, migrate: vi.fn<typeof real.migrate>(real.migrate) }
})

afterEach(() => vi.restoreAllMocks())

const file = parseShotbook(readFileSync(new URL('./fixtures/v1.shotbook.json', import.meta.url), 'utf8'))

it('loads nothing before the first save', async () => {
  await expect(indexedDbAutosave('empty').load()).resolves.toBeUndefined()
})

it('loads what was saved last, also through a new store', async () => {
  const store = indexedDbAutosave('saves')
  await store.save(emptyShotbookFile())
  await store.save(file)
  await expect(store.load()).resolves.toEqual({ file })
  await expect(indexedDbAutosave('saves').load()).resolves.toEqual({ file })
  await expect(indexedDbAutosave('other').load()).resolves.toBeUndefined()
})

it('writes the file text at once, waiting for no import: the page may go away right after a change', async () => {
  const store = indexedDbAutosave('at-once')
  await store.save(file)
  const next = emptyShotbookFile()
  const saving = store.save(next)
  // a text written later would hold these sessions
  next.sessions = file.sessions
  await saving
  await expect(store.load()).resolves.toEqual({ file: emptyShotbookFile() })
})

it('clears the saved file', async () => {
  const store = indexedDbAutosave('clears')
  await store.save(file)
  await store.clear()
  await expect(store.load()).resolves.toBeUndefined()
})

it('refuses to save an invalid file and keeps the last good one', async () => {
  const store = indexedDbAutosave('invalid')
  await store.save(file)
  await expect(store.save({ ...file, sessions: [...file.sessions, ...file.sessions] })).rejects.toThrow(
    'sessions[2].id: duplicate id "2026-12-06-a"',
  )
  await expect(store.load()).resolves.toEqual({ file })
})

it('throws on an unreadable stored copy instead of losing it', async () => {
  const db = await openDB('broken', 1, { upgrade: (database) => database.createObjectStore('files') })
  await db.put('files', '{"format":"shotbook","version":11,"sessions":[]}', 'current')
  db.close()
  const store = indexedDbAutosave('broken')
  await expect(store.load()).rejects.toBeInstanceOf(ShotbookFileError)
  await expect(store.load()).rejects.toMatchObject({ text: '{"format":"shotbook","version":11,"sessions":[]}' })
  // the user chose to replace it
  await store.save(file)
  await expect(store.load()).resolves.toEqual({ file })
})

it('refuses to overwrite what another tab stored since, until it is loaded', async () => {
  const [a, b] = [indexedDbAutosave('tabs'), indexedDbAutosave('tabs')]
  await a.load()
  await b.load()
  await a.save(file)
  await expect(b.save(emptyShotbookFile())).rejects.toBeInstanceOf(ChangedElsewhereError)
  await expect(b.save(emptyShotbookFile())).rejects.toBeInstanceOf(ChangedElsewhereError)
  await expect(a.load()).resolves.toEqual({ file })
  await b.load()
  await b.save(emptyShotbookFile())
  await expect(a.save(file)).rejects.toBeInstanceOf(ChangedElsewhereError)
})

it('stores again after the browser cleared the stored copy', async () => {
  const store = indexedDbAutosave('cleared')
  await store.save(file)
  await indexedDbAutosave('cleared').clear()
  await store.save(emptyShotbookFile())
  await expect(store.load()).resolves.toEqual({ file: emptyShotbookFile() })
})

it('opens the database again when the browser dropped the connection', async () => {
  const opened: IDBDatabase[] = []
  const open = indexedDB.open.bind(indexedDB)
  vi.spyOn(indexedDB, 'open').mockImplementation((...args) => {
    const request = open(...args)
    request.addEventListener('success', () => opened.push(request.result))
    return request
  })
  const store = indexedDbAutosave('dropped')
  await store.save(emptyShotbookFile())
  opened.at(-1)?.close()
  await store.save(file)
  opened.at(-1)?.close()
  await expect(store.load()).resolves.toEqual({ file })
  expect(opened).toHaveLength(3)
})

it('tries again after the database did not open', async () => {
  const newer = await openDB('refused', 2)
  const store = indexedDbAutosave('refused')
  await expect(store.save(file)).rejects.toMatchObject({ name: 'VersionError' })
  newer.close()
  await deleteDB('refused')
  await store.save(file)
  await expect(store.load()).resolves.toEqual({ file })
})

it('takes the same text as its own when it is already stored', async () => {
  const [a, b] = [indexedDbAutosave('same'), indexedDbAutosave('same')]
  await a.load()
  await b.save(file)
  // such as after a try that did store it and then failed
  await a.save(file)
  await a.save(emptyShotbookFile())
  await expect(b.load()).resolves.toEqual({ file: emptyShotbookFile() })
})

it('tells that another tab changed the stored copy, also to an unreadable one, until it is loaded or changed back', async () => {
  const [a, b] = [indexedDbAutosave('changed'), indexedDbAutosave('changed')]
  await expect(b.changedElsewhere()).resolves.toBe(false)
  await a.save(emptyShotbookFile())
  await b.load()
  await expect(b.changedElsewhere()).resolves.toBe(false)
  await a.save(file)
  await expect(b.changedElsewhere()).resolves.toBe(true)
  // asking accepts nothing
  await expect(b.save({ ...file, sessions: [] })).rejects.toBeInstanceOf(ChangedElsewhereError)
  await a.save(emptyShotbookFile())
  await expect(b.changedElsewhere()).resolves.toBe(false)
  await a.save(file)
  await b.load()
  await expect(b.changedElsewhere()).resolves.toBe(false)
  const db = await openDB('changed', 1)
  await db.put('files', '{"version":11}', 'current')
  db.close()
  await expect(b.changedElsewhere()).resolves.toBe(true)
})

it('does not take its own save for one of another tab', async () => {
  const store = indexedDbAutosave('own')
  await store.save(emptyShotbookFile())
  const [, changed] = await Promise.all([store.save(file), store.changedElsewhere()])
  expect(changed).toBe(false)
})

it('opens a stored version 1 copy without writing it, then stores it as the current version with every velocity in the list', async () => {
  const v1 = readFileSync(new URL('./fixtures/v1.shotbook.json', import.meta.url), 'utf8')
  const db = await openDB('v1', 1, { upgrade: (database) => database.createObjectStore('files') })
  await db.put('files', v1, 'current')
  const store = indexedDbAutosave('v1')
  const loaded = await store.load()
  await expect(db.get('files', 'current')).resolves.toBe(v1)
  await store.save(loaded?.file ?? emptyShotbookFile())
  expect(JSON.parse(String(await db.get('files', 'current')))).toEqual({ ...file, version: 5 })
  db.close()
})

it('tells the change of another tab with an older app, which wrote an older version', async () => {
  const v2 = readFileSync(new URL('./fixtures/v2.shotbook.json', import.meta.url), 'utf8')
  const store = indexedDbAutosave('versions')
  await store.save(file)
  const db = await openDB('versions', 1)
  await db.put('files', v2, 'current')
  await expect(store.changedElsewhere()).resolves.toBe(true)
  await expect(store.save({ ...file, sessions: [] })).rejects.toBeInstanceOf(ChangedElsewhereError)
  expect(await db.get('files', 'current')).toBe(v2)
  await expect(store.load()).resolves.toMatchObject({ file: parseShotbook(v2) })
  db.close()
})

it('gives an old stored copy unchanged with what this app does not keep of it, until it is saved anew', async () => {
  const text = readFileSync(new URL('./fixtures/v1.shotbook.json', import.meta.url), 'utf8')
  const db = await openDB('old', 1, { upgrade: (database) => database.createObjectStore('files') })
  await db.put('files', text, 'current')
  db.close()
  const store = indexedDbAutosave('old')
  const old = { data: text, losses: ['shotVelocities'] }
  await expect(store.load()).resolves.toEqual({ file, old })
  await expect(store.load()).resolves.toEqual({ file, old })
  await store.save(file)
  await expect(store.load()).resolves.toEqual({ file })
})

const v5 = readFileSync(new URL('./fixtures/v5.shotbook.json', import.meta.url), 'utf8')
const day = 24 * 60 * 60 * 1000

/** What the database `name` holds under each key, after each of `entries` was put there. */
async function entriesOf(name: string, entries: Record<string, unknown> = {}) {
  const db = await openDB(name, 1, { upgrade: (database) => database.createObjectStore('files') })
  for (const [key, value] of Object.entries(entries)) await db.put('files', value, key)
  const [current, before, beforeOf] = await Promise.all(
    ['current', 'before', 'beforeOf'].map((k) => db.get('files', k)),
  )
  db.close()
  return { current, before, beforeOf }
}

/** The browser has no room for the values under `keys`, and says so with an error of this `name`; the number of times a save was tried. */
function full(keys: string[], name = 'QuotaExceededError') {
  const put = Reflect.get(IDBObjectStore.prototype, 'put')
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
    if (typeof key === 'string' && keys.includes(key)) throw new DOMException('No room.', name)
    return put.call(this, value, key)
  })
  const opened = vi.spyOn(IDBDatabase.prototype, 'transaction')
  return () => opened.mock.calls.filter(([, mode]) => mode === 'readwrite').length
}

it('keeps the text from before an update at the first save after it, and leaves it alone at the next ones', async () => {
  await entriesOf('update', { current: v5, before: 'older', beforeOf: { app: fileVersion - 1, at: 1 } })
  const store = indexedDbAutosave('update')
  const loaded = await store.load()
  const at = Date.now()
  const now = vi.spyOn(Date, 'now').mockReturnValue(at)
  // written as version 5 again, so only the number of the app tells that it is a newer one
  const renamed = (name: string) => ({
    ...emptyShotbookFile(),
    ...loaded?.file,
    sessions: [{ ...file.sessions[0], name }],
  })
  for (const [i, name] of ['a', 'b', 'c'].entries()) {
    now.mockReturnValue(at + i * day)
    await store.save(parseShotbook(JSON.stringify(renamed(name))))
  }
  const { current, before, beforeOf } = await entriesOf('update')
  expect(JSON.parse(current)).toMatchObject({ version: 5, sessions: [{ name: 'c' }] })
  expect(before).toBe(v5)
  expect(beforeOf).toEqual({ app: fileVersion, at })
  await expect(store.kept()).resolves.toEqual({ text: v5, at: new Date(at) })
})

it("keeps no copy of the user's own first text", async () => {
  const store = indexedDbAutosave('new')
  await store.save(file)
  await store.save(emptyShotbookFile())
  await expect(entriesOf('new')).resolves.toMatchObject({ before: undefined, beforeOf: { app: fileVersion } })
  await expect(store.kept()).resolves.toBeUndefined()
})

// the second as Chromium says it when the disk itself is full; on such an error a new connection is tried first
it.each([
  ['QuotaExceededError', 2],
  ['DataError', 3],
])('stores the new work without the copy from before where there is no room for both: %s', async (error, tries) => {
  const name = `full-${error}`
  await entriesOf(name, { current: v5 })
  const store = indexedDbAutosave(name)
  await store.load()
  const saves = full(['before'], error)
  await store.save(file)
  expect(saves()).toBe(tries)
  const { current, before, beforeOf } = await entriesOf(name)
  expect(parseShotbook(current)).toEqual(file)
  expect([before, beforeOf]).toEqual([undefined, { app: fileVersion, at: expect.any(Number) }])
})

it('leaves the old text where there is no room at all', async () => {
  await entriesOf('fuller', { current: v5 })
  const store = indexedDbAutosave('fuller')
  await store.load()
  full(['before', 'current'])
  await expect(store.save(file)).rejects.toMatchObject({ name: 'QuotaExceededError' })
  expect((await entriesOf('fuller')).current).toBe(v5)
})

it('gives up the copy from before when a later save has no room, and only once the new text is stored', async () => {
  const beforeOf = { app: fileVersion, at: Date.now() }
  await entriesOf('later', { current: v5, before: v5, beforeOf })
  const store = indexedDbAutosave('later')
  await store.load()
  const saves = full(['current'])
  await expect(store.save(file)).rejects.toMatchObject({ name: 'QuotaExceededError' })
  expect(saves()).toBe(2)
  vi.restoreAllMocks()
  await expect(entriesOf('later')).resolves.toEqual({ current: v5, before: v5, beforeOf })
  const put = vi.spyOn(IDBObjectStore.prototype, 'put')
  put.mockImplementationOnce(() => {
    throw new DOMException('Quota exceeded.', 'QuotaExceededError')
  })
  await store.save(file)
  put.mockRestore()
  const { current, before } = await entriesOf('later')
  expect(parseShotbook(current)).toEqual(file)
  expect(before).toBeUndefined()
})

it('does not read a copy of which a step loses a shot', async () => {
  await entriesOf('lossy', { current: v5 })
  const store = indexedDbAutosave('lossy')
  vi.mocked(migrate).mockImplementationOnce((data) => {
    const lossy = structuredClone(data) as { sessions: { groups: { shots: unknown[] }[] }[] }
    lossy.sessions[0]?.groups[0]?.shots.pop()
    return { ...lossy, version: fileVersion }
  })
  await expect(store.load()).rejects.toMatchObject({ text: v5, details: ['shots: 4 stored, 3 read'] })
  await expect(entriesOf('lossy')).resolves.toEqual({ current: v5, before: undefined, beforeOf: undefined })
})

interface Lists {
  sessions: { groups: { shots: unknown[]; velocities?: unknown[] }[] }[]
  faces: unknown[]
  weapons: unknown[]
}

it.each<[string, (data: Lists) => unknown[] | undefined]>([
  ['sessions: 3 stored, 2 read', (data) => data.sessions],
  ['groups: 5 stored, 4 read', (data) => data.sessions[1]?.groups],
  ['velocities: 5 stored, 4 read', (data) => data.sessions[0]?.groups[0]?.velocities],
  ['faces: 3 stored, 2 read', (data) => data.faces],
  ['weapons: 2 stored, 1 read', (data) => data.weapons],
])('does not read a file of which a step loses one entry: %s', (detail, listIn) => {
  const data = JSON.parse(readFileSync(new URL('./fixtures/v9.shotbook.json', import.meta.url), 'utf8'))
  // no shot and no velocity goes with it
  data.sessions[1].groups.push({ id: 'empty', name: 'Empty', aim: { x: 0, y: 0 }, shots: [] })
  vi.mocked(migrate).mockImplementationOnce((given) => {
    const lossy = structuredClone(given) as Lists
    listIn(lossy)?.pop()
    return { ...lossy, version: fileVersion }
  })
  expect(() => parseShotbook(JSON.stringify(data))).toThrow(expect.objectContaining({ details: [detail] }))
})

it('reads a healthy copy with deleted entries nobody uses, a weapon that is none, and ammunition of the list that becomes own', async () => {
  const data = JSON.parse(readFileSync(new URL('./fixtures/v9.shotbook.json', import.meta.url), 'utf8'))
  data.weapons.push({ id: 'w3', name: 'Unused', retired: true })
  data.disciplines.push({ ...data.disciplines[1], id: 'd3' })
  data.ammunition.push({ id: 'a4', name: 'Unused', kind: 'factory', retired: true })
  data.ammunition.push({ id: 'list:other', name: 'Other', kind: 'factory', lot: '7' })
  data.sessions[1].weaponId = 'gone'
  await entriesOf('healthy', { current: JSON.stringify(data) })
  const loaded = await indexedDbAutosave('healthy').load()
  expect(loaded?.file.weapons).toHaveLength(3)
  expect(loaded?.file.ammunition).toHaveLength(6)
  // the own entry is there already: reading makes one of the two
  data.ammunition.push(loaded?.file.ammunition?.at(-1))
  expect(parseShotbook(JSON.stringify(data)).ammunition).toHaveLength(6)
})

it('deletes the copy from before once the user gave up a copy that could not be read', async () => {
  await entriesOf('gone', { current: '{}', before: v5, beforeOf: { app: fileVersion, at: Date.now() } })
  const store = indexedDbAutosave('gone')
  await expect(store.load()).rejects.toBeInstanceOf(ShotbookFileError)
  await expect(store.kept()).resolves.toMatchObject({ text: v5 })
  await store.save(emptyShotbookFile())
  await store.save(file)
  await expect(entriesOf('gone')).resolves.toMatchObject({ before: undefined, beforeOf: { app: fileVersion } })
})

it('deletes the copy from before at the first save after 30 days, and one of a clock that was ahead', async () => {
  for (const [name, days, left] of [
    ['days-29', 29, v5],
    ['days-31', 31, undefined],
    ['minutes-ahead', -5 / (24 * 60), v5],
    ['days-ahead', -20, undefined],
  ] as const) {
    const beforeOf = { app: fileVersion, at: Date.now() - days * day }
    await entriesOf(name, { before: v5, beforeOf })
    await indexedDbAutosave(name).save(file)
    await expect(entriesOf(name)).resolves.toMatchObject({ before: left, beforeOf })
  }
})
