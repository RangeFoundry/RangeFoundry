import { readFileSync } from 'node:fs'
import { emptyShotbookFile } from '@rangefoundry/session-model'
import { deleteDB, openDB } from 'idb'
import { afterEach, expect, it, vi } from 'vitest'
import { ChangedElsewhereError, indexedDbAutosave, parseShotbook, ShotbookFileError } from '../src/index.ts'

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
  await db.put('files', '{"format":"shotbook","version":10,"sessions":[]}', 'current')
  db.close()
  const store = indexedDbAutosave('broken')
  await expect(store.load()).rejects.toBeInstanceOf(ShotbookFileError)
  await expect(store.load()).rejects.toMatchObject({ text: '{"format":"shotbook","version":10,"sessions":[]}' })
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
  await db.put('files', '{"version":10}', 'current')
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
