import {
  type AutosaveStore,
  ChangedElsewhereError,
  FileReaderError,
  type OldFile,
  oneSession,
  ShotbookFileError,
  serialiseShotbook,
} from '@rangefoundry/session-file'
import {
  emptyShotbookFile,
  newGroup,
  newSession,
  type OwnFace,
  ownDisciplineSchema,
  ownFaceSchema,
  ownFaces,
  type Session,
  type ShotbookFile,
  withOwnDiscipline,
  withOwnFace,
  withoutOwnFace,
  withSession,
  withShared,
} from '@rangefoundry/session-model'
import { message } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { onSessionsStored, sessionsStored } from '../src/autosave.ts'
import { BookProvider, useBook } from '../src/book.tsx'

/** A store holding `stored`, or failing to read when it is an error. */
function storeWith(stored: ShotbookFile | Error | undefined, old?: OldFile) {
  return {
    load: vi.fn<AutosaveStore['load']>(() =>
      stored instanceof Error
        ? Promise.reject(stored)
        : Promise.resolve(stored && { file: stored, ...(old && { old }) }),
    ),
    save: vi.fn<AutosaveStore['save']>(() => Promise.resolve()),
    changedElsewhere: vi.fn<AutosaveStore['changedElsewhere']>(() => Promise.resolve(false)),
    kept: vi.fn<AutosaveStore['kept']>(() => Promise.resolve(undefined)),
    clear: vi.fn<AutosaveStore['clear']>(() => Promise.resolve()),
  }
}

const withStore = (store: AutosaveStore) => ({
  wrapper: ({ children }: { children: ReactNode }) => <BookProvider store={store}>{children}</BookProvider>,
})

const addSession = (f: ShotbookFile): ShotbookFile => ({ ...f, sessions: [...f.sessions, newSession('n')] })

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** The book on `store`, once it has read the stored copy. */
async function bookOn(store: AutosaveStore) {
  const { result } = renderHook(useBook, withStore(store))
  await waitFor(() => expect(result.current.ready).toBe(true))
  return result
}

/** The page comes to the front, or as `document.visibilityState` says. */
const turnVisible = () => act(() => void document.dispatchEvent(new Event('visibilitychange')))

/** What `localStorage` does with site data blocked. */
const refuse = () => {
  throw new DOMException('Access is denied for this document.', 'SecurityError')
}

const quota = () => Promise.reject(new DOMException('Quota exceeded.', 'QuotaExceededError'))

describe('BookProvider', () => {
  it('starts from the stored file and saves each change', async () => {
    const stored = { ...emptyShotbookFile(), sessions: [newSession('a')] }
    const store = storeWith(stored)
    const { result } = renderHook(useBook, withStore(store))
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.file.sessions.map((s) => s.id)).toEqual(['a'])
    act(() => result.current.update(addSession))
    expect(result.current.dirty).toBe(true)
    await waitFor(() =>
      expect(store.save).toHaveBeenLastCalledWith(
        expect.objectContaining({ sessions: [stored.sessions[0], expect.objectContaining({ id: 'n' })] }),
      ),
    )
  })

  it('never saves over a stored copy it could not read, until the user starts fresh', async () => {
    const store = storeWith(
      new ShotbookFileError([message('file.badField')], undefined, ['sessions[0].date: expected a date as YYYY-MM-DD']),
    )
    const { result } = renderHook(useBook, withStore(store))
    await waitFor(() =>
      expect(result.current.loadProblems).toEqual(['a value is missing or wrong. The data may be damaged.']),
    )
    expect(result.current.loadDetails).toBe('sessions[0].date: expected a date as YYYY-MM-DD')
    act(() => result.current.update(addSession))
    await new Promise((r) => setTimeout(r, 400))
    expect(store.save).not.toHaveBeenCalled()
    act(() => result.current.startFresh())
    await waitFor(() => expect(store.save).toHaveBeenCalledWith(emptyShotbookFile()))
  })
})

describe('BookProvider keeps the work safe', () => {
  it('does not take a missing part of the app for blocked storage', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
    const store = storeWith(new FileReaderError('offline'))
    const result = await bookOn(store)
    expect(result.current.partMissing).toBe(true)
    // there is a stored copy: nothing is written over it
    expect(store.save).not.toHaveBeenCalled()
  })

  it('reads the stored copy at the next change when that failed once, and keeps what was made meanwhile', async () => {
    const stored = { ...emptyShotbookFile(), sessions: [newSession('a')] }
    const store = storeWith(stored)
    store.load
      .mockRejectedValueOnce(new FileReaderError('offline'))
      .mockRejectedValueOnce(new FileReaderError('offline'))
    const result = await bookOn(store)
    expect(result.current.partMissing).toBe(true)
    act(() => result.current.update(addSession))
    await waitFor(() => expect(store.load).toHaveBeenCalledTimes(2))
    expect(result.current.partMissing).toBe(true)
    expect(store.save).not.toHaveBeenCalled()
    act(() => result.current.update((f) => withSession(f, 'n', (s) => ({ ...s, place: 'Club range' }))))
    await waitFor(() => expect(result.current.file.sessions.map((s) => s.id)).toEqual(['a', 'n']))
    expect(result.current.partMissing).toBe(false)
    await waitFor(() => expect(store.save).toHaveBeenLastCalledWith(result.current.file))
    expect(result.current.file.sessions[1]?.place).toBe('Club range')
    // once only
    act(() => result.current.update(addSession))
    expect(store.load).toHaveBeenCalledTimes(3)
  })

  it('says that a change is pending until the store has it', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>()
    const store = storeWith(undefined)
    store.save.mockReturnValue(promise)
    const book = await bookOn(store)
    expect(book.current.savingSince).toBeUndefined()
    act(() => book.current.update(addSession))
    expect(book.current.savingSince).toBeTypeOf('number')
    expect(book.current.holdsWork).toBe(false)
    resolve(undefined)
    await waitFor(() => expect(book.current.savingSince).toBeUndefined())
    expect(book.current.holdsWork).toBe(true)
  })

  it('knows when the sessions were last stored, also on the next visit; a failed save changes nothing', async () => {
    localStorage.clear()
    const store = storeWith(undefined)
    const book = await bookOn(store)
    expect(book.current.storedAt).toBeUndefined()
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.storedAt).toBeInstanceOf(Date))
    const { storedAt } = book.current
    store.save.mockImplementation(quota)
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.notStored).toBeDefined())
    expect(book.current.storedAt).toBe(storedAt)
    expect((await bookOn(storeWith(undefined))).current.storedAt).toEqual(storedAt)
  })

  it('takes stored sessions as not known to be in a file, and does not store them again', async () => {
    const store = storeWith({ ...emptyShotbookFile(), sessions: [newSession('a')] })
    const book = await bookOn(store)
    expect(book.current.dirty).toBe(true)
    expect((await bookOn(storeWith(undefined))).current.dirty).toBe(false)
    expect(store.save).not.toHaveBeenCalled()
  })

  it('stores a change at once, without a delay in which a close would lose it', async () => {
    const store = storeWith(undefined)
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    expect(store.save).toHaveBeenCalledTimes(1)
  })
})

describe('BookProvider when a save fails', () => {
  it('says why a change is not stored, tries again when the page is hidden, and clears the message', async () => {
    const store = storeWith(undefined)
    store.save.mockImplementation(quota)
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.notStored).toMatch(/^The storage for this app is full\./))
    expect(book.current.changedElsewhere).toBe(false)
    store.save.mockImplementation(() => Promise.resolve())
    act(() => void window.dispatchEvent(new Event('pagehide')))
    await waitFor(() => expect(book.current.notStored).toBeUndefined())
    expect(store.save).toHaveBeenLastCalledWith(book.current.file)
    const calls = store.save.mock.calls.length
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    expect(store.save).toHaveBeenCalledTimes(calls)
  })

  it('says that another tab changed the sessions', async () => {
    const store = storeWith(undefined)
    store.save.mockImplementation(() => Promise.reject(new ChangedElsewhereError()))
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.changedElsewhere).toBe(true))
    expect(book.current.notStored).toContain('opening that file later replaces the sessions on this device')
  })

  it('stores one file at a time, and the newest last, also after a failure', async () => {
    const store = storeWith(undefined)
    const first = Promise.withResolvers<undefined>()
    store.save.mockImplementationOnce(() => first.promise)
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    act(() => book.current.update((f) => ({ ...f, sessions: [newSession('newest')] })))
    expect(store.save).toHaveBeenCalledTimes(1)
    await act(async () => first.reject(new Error('lost')))
    expect(store.save).toHaveBeenCalledTimes(2)
    expect(store.save).toHaveBeenLastCalledWith(book.current.file)
    expect(book.current.notStored).toBeUndefined()
  })

  it('tries again when a phone hides the page', async () => {
    const store = storeWith(undefined)
    store.save.mockImplementationOnce(quota)
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.notStored).toBeDefined())
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    turnVisible()
    await waitFor(() => expect(book.current.notStored).toBeUndefined())
    expect(store.save).toHaveBeenLastCalledWith(book.current.file)
    expect(store.changedElsewhere).not.toHaveBeenCalled()
  })

  it('says that a save which does not end is not stored, until it ends', async () => {
    const store = storeWith(undefined)
    const hanging = Promise.withResolvers<undefined>()
    store.save.mockImplementationOnce(() => hanging.promise)
    const book = await bookOn(store)
    vi.useFakeTimers()
    act(() => book.current.update(addSession))
    await act(() => vi.advanceTimersByTimeAsync(2000))
    expect(book.current.notStored).toBeUndefined()
    await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(book.current.notStored).toMatch(/^The browser has not stored the last changes yet\./)
    await act(async () => hanging.resolve(undefined))
    expect(book.current.notStored).toBeUndefined()
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(book.current.notStored).toBeUndefined()
  })
})

describe('BookProvider and files', () => {
  it('says nothing of an earlier error after a save the user cancels', async () => {
    const book = await bookOn(storeWith(undefined))
    vi.stubGlobal('showOpenFilePicker', () => Promise.reject(new Error('no such file')))
    vi.stubGlobal('showSaveFilePicker', () => Promise.reject(new DOMException('cancelled', 'AbortError')))
    await act(() => book.current.open())
    expect(book.current.error).toMatch(/^The file was not opened/)
    await act(() => book.current.save())
    expect(book.current.error).toBeUndefined()
  })
})

describe('BookProvider and the stored copy', () => {
  it('clears the error of a file when the user starts fresh', async () => {
    const book = await bookOn(storeWith(new ShotbookFileError([message('file.notShotbook')], '{}')))
    vi.stubGlobal('showOpenFilePicker', () => Promise.reject(new Error('no such file')))
    await act(() => book.current.open())
    expect(book.current.error).toMatch(/^The file was not opened/)
    act(() => book.current.startFresh())
    expect(book.current.error).toBeUndefined()
  })

  it('says that nothing is stored while the stored copy is unreadable, and gives its text', async () => {
    const book = await bookOn(storeWith(new ShotbookFileError([message('file.notShotbook')], '{"version":9}')))
    expect(book.current.notStored).toBe('The sessions stored before could not be read.')
    expect(book.current.unreadable).toBe('{"version":9}')
    act(() => book.current.startFresh())
    expect(book.current.notStored).toBeUndefined()
  })

  it('asks for a file name again after starting fresh, and does not write over the file saved before', async () => {
    const written: string[] = []
    const fileCalled = (name: string) => ({
      name,
      createWritable: () =>
        Promise.resolve({ write: () => Promise.resolve(void written.push(name)), close: () => Promise.resolve() }),
    })
    const pick = vi.fn<() => Promise<unknown>>()
    pick.mockResolvedValueOnce(fileCalled('march.json')).mockResolvedValueOnce(fileCalled('april.json'))
    vi.stubGlobal('showSaveFilePicker', pick)
    const book = await bookOn(storeWith(new ShotbookFileError([message('file.notShotbook')], '{}')))
    act(() => book.current.update(addSession))
    await act(() => book.current.save())
    expect(book.current.fileName).toBe('march.json')
    act(() => book.current.startFresh())
    expect(book.current.fileName).toBeUndefined()
    act(() => book.current.update(addSession))
    await act(() => book.current.save())
    expect(written).toEqual(['march.json', 'april.json'])
  })

  it('asks the browser to keep the sessions once there is one', async () => {
    const persist = vi.fn<() => Promise<boolean>>(() => Promise.resolve(true))
    vi.stubGlobal('navigator', { storage: { persisted: () => Promise.resolve(false), persist } })
    const book = await bookOn(storeWith(undefined))
    expect(persist).not.toHaveBeenCalled()
    act(() => book.current.update(addSession))
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
    act(() => book.current.update((f) => ({ ...f, sessions: [...f.sessions, newSession('m')] })))
    await act(async () => {})
    expect(persist).toHaveBeenCalledTimes(1)
  })
})

describe('BookProvider when the storage cannot be read', () => {
  it('says at the start that a browser which refuses storage keeps nothing, and offers no reload', async () => {
    const denied = new DOMException('denied', 'SecurityError')
    const store = storeWith(denied)
    store.save.mockRejectedValue(denied)
    const book = await bookOn(store)
    await waitFor(() => expect(book.current.notStored).toMatch(/^This browser keeps no data for this page/))
    expect(book.current.loadProblems).toBeUndefined()
    expect(book.current.file.sessions).toEqual([])
  })

  it('says the same where blocked site data shows as an unknown error, as in Chromium', async () => {
    vi.stubGlobal('localStorage', { getItem: refuse })
    const denied = new DOMException('The user denied permission to access the database.', 'UnknownError')
    const store = storeWith(denied)
    store.save.mockRejectedValue(denied)
    const book = await bookOn(store)
    await waitFor(() => expect(book.current.notStored).toMatch(/^This browser keeps no data for this page/))
    expect(book.current.loadProblems).toBeUndefined()
  })

  it('stores nothing after another failure to read: the sessions may be there after a reload', async () => {
    const store = storeWith(new DOMException('Internal error', 'UnknownError'))
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    expect(book.current.loadProblems).toEqual(['the browser could not read or write it.'])
    expect(book.current.loadDetails).toBe('UnknownError: Internal error')
    expect(book.current.notStored).toBeDefined()
    expect(store.save).not.toHaveBeenCalled()
  })
})

describe('BookProvider with an old file', () => {
  const old: OldFile = { data: 'old text', losses: ['shotVelocities'] }
  const mine = { ...emptyShotbookFile(), sessions: [newSession('a')] }

  it('stores nothing of an old copy before the user goes on, then stores it once', async () => {
    const store = storeWith(mine, old)
    const book = await bookOn(store)
    expect(book.current.old).toEqual({ ...old, name: 'sessions.shotbook.json' })
    act(() => void window.dispatchEvent(new Event('pagehide')))
    turnVisible()
    expect(store.save).not.toHaveBeenCalled()
    await act(async () => book.current.acceptLosses())
    expect(book.current.old).toBeUndefined()
    expect(store.save.mock.calls).toEqual([[mine]])
  })

  it('writes an opened old file neither to the browser nor in place before the user goes on', async () => {
    const shot = { x: 0, y: 0, velocity: 800 }
    const group = { id: 'g', name: '', aim: { x: 0, y: 0 }, shots: [shot] }
    const sessions = [{ ...newSession('b'), groups: [group] }, newSession('c')]
    const text = JSON.stringify({ ...mine, version: 1, sessions })
    const write = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve())
    const handle = {
      name: 'old.shotbook.json',
      getFile: () => Promise.resolve(new File([text], 'old.shotbook.json')),
      createWritable: () => Promise.resolve({ write, close: () => Promise.resolve() }),
    }
    vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handle]))
    vi.stubGlobal('showSaveFilePicker', () => Promise.reject(new Error('not in place')))
    const store = storeWith(undefined)
    const book = await bookOn(store)
    await act(() => book.current.open())
    expect(book.current.old?.name).toBe('old.shotbook.json')
    await act(() => book.current.save())
    expect(write).not.toHaveBeenCalled()
    expect(store.save).not.toHaveBeenCalled()
    await act(async () => book.current.acceptLosses())
    expect(store.save).toHaveBeenCalledTimes(1)
    await act(() => book.current.save())
    expect(write).toHaveBeenCalledTimes(1)
  })
})

const ids = (f: ShotbookFile) => f.sessions.map((s) => s.id)

describe('BookProvider shown again', () => {
  const mine = { ...emptyShotbookFile(), sessions: [newSession('a')] }

  it('warns when another tab changed the stored copy, changes nothing, and stops when that is taken back', async () => {
    const store = storeWith(mine)
    const book = await bookOn(store)
    store.changedElsewhere.mockResolvedValue(true)
    turnVisible()
    await waitFor(() => expect(book.current.changedElsewhere).toBe(true))
    expect(book.current.file).toBe(mine)
    expect(store.load).toHaveBeenCalledTimes(1)
    expect(store.save).not.toHaveBeenCalled()
    store.changedElsewhere.mockResolvedValue(false)
    turnVisible()
    await waitFor(() => expect(book.current.notStored).toBeUndefined())
  })

  it('keeps an edit that is not stored, and why', async () => {
    const store = storeWith(mine)
    store.save.mockImplementation(quota)
    const book = await bookOn(store)
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.notStored).toBeDefined())
    turnVisible()
    await act(async () => {})
    expect(book.current.notStored).toMatch(/^The storage for this app is full\./)
    store.changedElsewhere.mockResolvedValue(true)
    turnVisible()
    await waitFor(() => expect(book.current.changedElsewhere).toBe(true))
    expect(ids(book.current.file)).toEqual(['a', 'n'])
  })

  it('keeps an edit made while it checks', async () => {
    const store = storeWith(mine)
    const book = await bookOn(store)
    const checking = Promise.withResolvers<boolean>()
    store.changedElsewhere.mockReturnValue(checking.promise)
    store.save.mockImplementation(() => Promise.reject(new ChangedElsewhereError()))
    turnVisible()
    await act(async () => {
      checking.resolve(true)
      book.current.update(addSession)
      await checking.promise
    })
    expect(ids(book.current.file)).toEqual(['a', 'n'])
    expect(book.current.changedElsewhere).toBe(true)
  })
})

/** What the file picker gives: a file of `sessions`, written as version `version`. */
function pickFile(sessions: object[], version = 1, faces?: OwnFace[]) {
  const text = JSON.stringify({ format: 'shotbook', version, sessions, faces })
  const handle = { getFile: () => Promise.resolve(new File([text], 'picked.shotbook.json')) }
  vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handle]))
}

const face = (id: string): OwnFace =>
  ownFaceSchema.parse({ id, name: id, rings: [{ value: 10, diameter: 0.05 }], blackDiameter: 0.05 })

/** The book on a store that holds `sessions`. */
const holding = (...sessions: Session[]) => bookOn(storeWith({ ...emptyShotbookFile(), sessions }))

describe('BookProvider opens a file', () => {
  const a = newSession('a')
  const b = newSession('b')
  const other = { ...a, place: 'From the file' }

  it.each([1, 2])('of one new session, version %i, by adding it, with an Undo', async (version) => {
    const book = await holding(a)
    pickFile([b], version)
    await act(() => book.current.open())
    expect(book.current.asking).toBeUndefined()
    expect(book.current.file.sessions).toEqual([a, b])
    expect(book.current.fileName).toBeUndefined()
    expect(book.current.dirty).toBe(true)
    expect(book.current.notice?.text).toBe('Session added from the file.')
    act(() => book.current.undo())
    expect(book.current.file.sessions).toEqual([a])
    expect(book.current.notice).toBeUndefined()
  })

  it('without taking the sessions the browser still has for those of the file, when that is not stored', async () => {
    localStorage.clear()
    localStorage.setItem('shotbook.storedAt', '1000')
    const store = storeWith({ ...emptyShotbookFile(), sessions: [a] })
    store.save.mockImplementation(quota)
    const book = await bookOn(store)
    pickFile([b, newSession('c')], 5)
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    await waitFor(() => expect(book.current.notStored).toBeDefined())
    expect(book.current.dirty).toBe(false)
    expect(localStorage.getItem('shotbook.fileHolds')).toBeNull()
  })

  it('of one session that is here too only after an answer', async () => {
    const book = await holding(a, b)
    pickFile([other])
    await act(() => book.current.open())
    expect(book.current.asking).toEqual({ opened: other, here: a })
    expect(book.current.file.sessions).toEqual([a, b])
    act(() => book.current.answer())
    expect(book.current.asking).toBeUndefined()
    expect(book.current.file.sessions).toEqual([a, b])

    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    expect(book.current.file.sessions).toEqual([other, b])
    act(() => book.current.undo())
    expect(book.current.file.sessions).toEqual([a, b])

    await act(() => book.current.open())
    act(() => book.current.answer('both'))
    expect(ids(book.current.file).slice(0, 2)).toEqual(['a', 'b'])
    expect(book.current.file.sessions[2]).toEqual({
      ...other,
      id: expect.not.stringMatching(/^[ab]$/),
      name: expect.stringContaining('Copy'),
    })
  })

  it('of several sessions in place of those here, after a yes when these may be in no file', async () => {
    const book = await holding(a)
    pickFile([b, newSession('c')])
    await act(() => book.current.open())
    expect(book.current.asking).toBe('replace')
    act(() => book.current.answer())
    expect(ids(book.current.file)).toEqual(['a'])
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    expect(ids(book.current.file)).toEqual(['b', 'c'])
    expect(book.current.fileName).toBe('picked.shotbook.json')
    // all of it is in that file
    pickFile([a, b])
    await act(() => book.current.open())
    expect(ids(book.current.file)).toEqual(['a', 'b'])
  })

  it('of one session over an unreadable stored copy only after a yes', async () => {
    const book = await bookOn(storeWith(new ShotbookFileError([message('file.notShotbook')], '{}')))
    pickFile([a])
    await act(() => book.current.open())
    expect(book.current.asking).toBe('replace')
    expect(book.current.unreadable).toBe('{}')
  })
})

it('BookProvider holds nothing to save once the only own target is deleted', async () => {
  const book = await bookOn(storeWith(undefined))
  act(() => book.current.update((f) => withOwnFace(f, face('x'))))
  await waitFor(() => expect(book.current.holdsWork).toBe(true))
  act(() => book.current.update((f) => withoutOwnFace(f, 'x')))
  await waitFor(() => expect(book.current.holdsWork).toBe(false))
})

describe('BookProvider and the own targets', () => {
  const a = newSession('a')
  const b = newSession('b')

  it('keeps those made before the stored copy could be read, also one under an id taken there', async () => {
    const stored = withOwnFace(emptyShotbookFile(), face('a'))
    const store = storeWith(stored)
    store.load
      .mockRejectedValueOnce(new FileReaderError('offline'))
      .mockRejectedValueOnce(new FileReaderError('offline'))
    const result = await bookOn(store)
    const other: OwnFace = { ...face('a'), blackDiameter: si(0.04) }
    act(() => result.current.update((f) => withOwnFace(withOwnFace(f, face('n')), other)))
    await waitFor(() => expect(store.load).toHaveBeenCalledTimes(2))
    expect(store.save).not.toHaveBeenCalled()
    act(() => result.current.update((f) => f))
    await waitFor(() => expect(result.current.file.faces).toHaveLength(3))
    expect(result.current.file.faces).toEqual([
      face('a'),
      face('n'),
      { ...other, id: expect.not.stringMatching(/^[an]$/) },
    ])
    await waitFor(() => expect(store.save).toHaveBeenLastCalledWith(result.current.file))
  })

  it('adds them with the session of a file, and Undo takes both back', async () => {
    const book = await holding(a)
    pickFile([b], 5, [face('theirs')])
    await act(() => book.current.open())
    expect(book.current.file.faces).toEqual([face('theirs')])
    act(() => book.current.undo())
    expect(book.current.file).toEqual({ ...emptyShotbookFile(), sessions: [a] })
  })

  it('gives one that has other rings here an id of its own for its group', async () => {
    const book = await holding(a)
    act(() => book.current.update((f) => withOwnFace(f, face('x'))))
    const theirs: OwnFace = { ...face('x'), rings: [{ value: 9, diameter: si(0.05) }] }
    pickFile([{ ...b, groups: [{ ...newGroup('g', 'g'), faceId: 'x' }] }], 5, [theirs])
    await act(() => book.current.open())
    const [mine, added] = book.current.file.faces ?? []
    expect(mine).toEqual(face('x'))
    expect(added).toEqual({ ...theirs, id: expect.not.stringMatching(/^x$/) })
    expect(book.current.file.sessions[1]?.groups[0]?.faceId).toBe(added?.id)
  })

  it('gives one that has other rings here an id of its own in a file of all sessions too, once however often it is opened', async () => {
    const book = await bookOn(storeWith(undefined))
    act(() => book.current.update((f) => withOwnFace(f, face('x'))))
    const theirs: OwnFace = { ...face('x'), rings: [{ value: 9, diameter: si(0.05) }] }
    const shot = { ...b, groups: [{ ...newGroup('g', 'g'), faceId: 'x' }] }
    pickFile([a, shot], 5, [theirs])
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    const [added, mine] = book.current.file.faces ?? []
    expect(mine).toEqual(face('x'))
    expect(added).toEqual({ ...theirs, id: expect.not.stringMatching(/^x$/) })
    expect(book.current.file.sessions[1]?.groups[0]?.faceId).toBe(added?.id)
    // the same target with one more session
    pickFile([{ ...shot, id: 'c' }], 5, [theirs])
    await act(() => book.current.open())
    expect(book.current.file.faces).toHaveLength(2)
    expect(book.current.file.sessions[2]?.groups[0]?.faceId).toBe(added?.id)
  })

  it('does not offer an edited one again from a file of before', async () => {
    const book = await bookOn(storeWith(undefined))
    act(() => book.current.update((f) => withOwnFace(withOwnFace(f, face('a')), face('b'), 'a')))
    pickFile([a, b], 5, [face('a')])
    await act(() => book.current.open())
    expect(ownFaces(book.current.file).map((f) => f.id)).toEqual(['b'])
    expect(book.current.file.faces?.[0]?.retired).toEqual({ next: 'b' })
  })

  it('keeps those of this device, and offers none that was deleted', async () => {
    const book = await bookOn(storeWith(undefined))
    act(() => book.current.update((f) => withoutOwnFace(withOwnFace(withOwnFace(f, face('a')), face('b')), 'b')))
    pickFile([a, b], 5, [face('c')])
    await act(() => book.current.open())
    // there is no session to lose, but what the user entered is in no file
    expect(book.current.asking).toBe('replace')
    act(() => book.current.answer('replace'))
    expect(ids(book.current.file)).toEqual(['a', 'b'])
    expect(book.current.file.faces?.map((f) => f.id)).toEqual(['c', 'a', 'b'])
    expect(ownFaces(book.current.file).map((f) => f.id)).toEqual(['c', 'a'])
    // the file opened does not have them all
    expect(book.current.dirty).toBe(true)
  })
})

const club = (shots: number, id = 'club') =>
  ownDisciplineSchema.parse({ id, name: id, stages: [{ faceId: 'issf-50m-rifle', distance: 50, shots }] })

it.each([1, 2])('BookProvider has a discipline once after a change on another device, with %i sessions', async (n) => {
  const sessions = ['a', 'b'].slice(0, n).map((id) => ({ ...newSession(id), disciplineId: 'club' }))
  const [here, there] = [await bookOn(storeWith(undefined)), await bookOn(storeWith(undefined))]
  const carry = async (from: typeof here, to: typeof here) => {
    const text = serialiseShotbook(from.current.file)
    const handle = { getFile: () => Promise.resolve(new File([text], 'all.shotbook.json')) }
    vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handle]))
    await act(() => to.current.open())
    if (to.current.asking) act(() => to.current.answer('replace'))
  }
  act(() => here.current.update((f) => ({ ...f, sessions, disciplines: [club(20)] })))
  await carry(here, there)
  act(() => there.current.update((f) => withOwnDiscipline(f, club(30))))
  act(() => here.current.update((f) => withOwnDiscipline(f, club(5, 'only here'))))
  await carry(there, here)
  const disciplines = () => here.current.file.disciplines?.toSorted((a, b) => (a.id < b.id ? -1 : 1))
  expect(disciplines()).toEqual([club(30), club(5, 'only here')])
  await carry(here, there)
  await carry(there, here)
  expect(disciplines()).toEqual([club(30), club(5, 'only here')])
  expect(here.current.file.sessions).toEqual(sessions)
})

/** The file picker gives the session `id`, passed on by someone who shot it with a weapon and has another. */
function pickPassedOn(id: string) {
  const passedOn = oneSession(
    { ...newSession(id), weaponId: 'w' },
    {
      weapons: [
        { id: 'w', name: 'Club rifle' },
        { id: 'unused', name: 'Other' },
      ],
    },
  )
  const handle = { getFile: () => Promise.resolve(new File([serialiseShotbook(passedOn)], 'one.shotbook.json')) }
  vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handle]))
}

it('BookProvider adds the weapon of a passed-on session once, and keeps the one here as it is', async () => {
  const mine = { id: 'w', name: 'Club rifle', notes: 'Mine' }
  const book = await holding(newSession('a'))
  pickPassedOn('b')
  await act(() => book.current.open())
  expect(book.current.file.weapons).toEqual([{ id: 'w', name: 'Club rifle' }])
  act(() => book.current.update((f) => ({ ...f, weapons: [mine] })))
  pickPassedOn('c')
  await act(() => book.current.open())
  expect(book.current.file.weapons).toEqual([mine])
  expect(book.current.file.sessions.map((s) => s.weaponId)).toEqual([undefined, 'w', 'w'])
})

describe('BookProvider keeps files apart', () => {
  const a = newSession('a')
  const b = newSession('b')
  const other = { ...a, place: 'From the file' }

  it('does not save all sessions over an opened file of one session', async () => {
    const book = await bookOn(storeWith(undefined))
    const written: string[] = []
    const fileCalled = (name: string) => ({
      name,
      getFile: () =>
        Promise.resolve(new File([JSON.stringify({ format: 'shotbook', version: 1, sessions: [a] })], name)),
      createWritable: () =>
        Promise.resolve({ write: () => Promise.resolve(void written.push(name)), close: () => Promise.resolve() }),
    })
    vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([fileCalled('one.json')]))
    vi.stubGlobal('showSaveFilePicker', () => Promise.resolve(fileCalled('all.json')))
    await act(() => book.current.open())
    expect([ids(book.current.file), book.current.fileName, book.current.dirty]).toEqual([['a'], undefined, false])
    act(() => book.current.update(addSession))
    await act(() => book.current.save())
    expect(written).toEqual(['all.json'])
    // the file of all sessions is one the user picked, also while it holds one
    await act(() => book.current.save())
    expect([written, book.current.fileName]).toEqual([['all.json', 'all.json'], 'all.json'])
  })

  it('drops a file that still waits for an answer when a newer one is opened', async () => {
    const book = await holding(a)
    pickFile([a, b])
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    pickFile([other])
    await act(() => book.current.open())
    expect(book.current.asking).toEqual({ opened: other, here: a })
    pickFile([b, newSession('c')])
    await act(() => book.current.open())
    expect(book.current.asking).toBeUndefined()
    act(() => book.current.answer('replace'))
    expect(ids(book.current.file)).toEqual(['b', 'c'])
    expect(book.current.notice).toBeUndefined()
  })
})

const [a, b, c] = [newSession('a'), newSession('b'), newSession('c')]
const textOf = (...sessions: Session[]) => JSON.stringify({ format: 'shotbook', version: 1, sessions })

/** The files on a disk by name; writing to `mine.json` ends when `slow` does. */
function disk(files: Record<string, string>) {
  const slow = Promise.withResolvers<undefined>()
  const handleOf = (name: string) => ({
    name,
    getFile: () => Promise.resolve(new File([files[name] ?? ''], name)),
    createWritable: () => {
      let text = ''
      return Promise.resolve({
        write: async (all: string) => {
          text = all
        },
        close: async () => {
          if (name === 'mine.json') await slow.promise
          files[name] = text
        },
      })
    },
    isSameEntry: (h: { name: string }) => Promise.resolve(h.name === name),
  })
  const picks = (name: string) => vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handleOf(name)]))
  const saveAs = vi.fn<() => Promise<ReturnType<typeof handleOf>>>(() => Promise.resolve(handleOf('new.json')))
  vi.stubGlobal('showSaveFilePicker', saveAs)
  return { files, slow, picks, saveAs }
}

/** The book with [a, b, n], opened from mine.json as [a, b], and a save to it under way. */
async function savingMine(more: Record<string, string>) {
  const d = disk({ 'mine.json': textOf(a, b), ...more })
  const book = await bookOn(storeWith(undefined))
  d.picks('mine.json')
  await act(() => book.current.open())
  act(() => book.current.update(addSession))
  let done = Promise.resolve()
  await act(async () => {
    done = book.current.save()
  })
  expect(book.current.saving).toBe(true)
  const end = (error?: Error) =>
    act(async () => {
      if (error) d.slow.reject(error)
      else d.slow.resolve(undefined)
      await done
    })
  return { ...d, book, end }
}

describe('BookProvider while a file is still being saved', () => {
  it.each([
    { how: 'succeeds', error: undefined, says: /^$/ },
    { how: 'fails', error: new Error('disk full'), says: /^The file was not saved: .*disk full/ },
    { how: 'is cancelled', error: new DOMException('', 'AbortError'), says: /^$/ },
  ])('never takes the old file for the opened list, when the save $how', async ({ error, says }) => {
    const { book, picks, files, end } = await savingMine({ 'theirs.json': textOf(b, c) })
    picks('theirs.json')
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    await end(error)
    expect([ids(book.current.file), book.current.fileName, book.current.dirty]).toEqual([
      ['b', 'c'],
      'theirs.json',
      false,
    ])
    expect(book.current.saving).toBe(false)
    expect([book.current.error, book.current.errorDetails].filter(Boolean).join(' ')).toMatch(says)
    const mine = files['mine.json']
    act(() => book.current.update(addSession))
    await act(() => book.current.save())
    expect(files['mine.json']).toBe(mine)
    expect(files['theirs.json']).toContain('"n"')
  })

  it('asks for a file after starting fresh', async () => {
    const { book, files, saveAs, end } = await savingMine({})
    act(() => book.current.startFresh())
    await end()
    expect([book.current.fileName, book.current.dirty]).toEqual([undefined, false])
    const mine = files['mine.json']
    act(() => book.current.update((f) => ({ ...f, sessions: [c] })))
    await act(() => book.current.save())
    expect(saveAs).toHaveBeenCalledTimes(1)
    expect(files['mine.json']).toBe(mine)
  })

  it.each([
    { what: 'added', session: c, answer: undefined },
    { what: 'in place of the one here', session: { ...a, place: 'From the file' }, answer: 'replace' as const },
  ])('keeps the file of all for one session $what, as not yet saved', async ({ session, answer }) => {
    const { book, picks, files, end } = await savingMine({ 'one.json': textOf(session) })
    picks('one.json')
    await act(() => book.current.open())
    if (answer) act(() => book.current.answer(answer))
    await end()
    expect([book.current.fileName, book.current.dirty]).toEqual(['mine.json', true])
    await act(() => book.current.save())
    expect(JSON.parse(files['mine.json'] ?? '').sessions).toEqual(book.current.file.sessions)
    expect(book.current.dirty).toBe(false)
  })
})

describe('BookProvider while the picked file is being saved to', () => {
  it('reads the picked file again when the save wrote to that very file', async () => {
    const { book, picks, end } = await savingMine({})
    picks('mine.json')
    await act(() => book.current.open())
    expect(book.current.asking).toBe('replace')
    await end()
    act(() => book.current.answer('replace'))
    expect([ids(book.current.file), book.current.dirty]).toEqual([['a', 'b', 'n'], false])
  })

  it('reads it again also when it waits behind the notice of an old file', async () => {
    const shot = { x: 0, y: 0, velocity: 800 }
    const old = { ...c, groups: [{ id: 'g', name: '', aim: { x: 0, y: 0 }, shots: [shot] }] }
    const { book, picks, end } = await savingMine({
      'old.json': JSON.stringify({ format: 'shotbook', version: 1, sessions: [old, a] }),
    })
    picks('old.json')
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    expect(book.current.old).toBeDefined()
    picks('mine.json')
    await act(() => book.current.open())
    await end()
    act(() => book.current.acceptLosses())
    expect(ids(book.current.file)).toEqual(['a', 'b', 'n'])
  })

  it('reads it again also when it waits for the stored copy, which failed to load before', async () => {
    const stored = Promise.withResolvers<undefined>()
    const store = storeWith(undefined)
    const missing = new FileReaderError('offline')
    store.load.mockRejectedValueOnce(missing).mockRejectedValueOnce(missing).mockReturnValueOnce(stored.promise)
    const { slow, picks, saveAs } = disk({ 'mine.json': textOf(a) })
    picks('mine.json')
    const [mine] = (await window.showOpenFilePicker?.()) ?? []
    saveAs.mockResolvedValueOnce(mine as unknown as Awaited<ReturnType<typeof saveAs>>)
    const book = await bookOn(store)
    await act(async () => book.current.update(addSession))
    let [saved, opened] = [Promise.resolve(), Promise.resolve()]
    await act(async () => {
      saved = book.current.save()
    })
    await act(async () => {
      opened = book.current.open()
      await new Promise((r) => setTimeout(r, 50))
    })
    await act(async () => {
      slow.resolve(undefined)
      await saved
    })
    await act(async () => {
      stored.resolve(undefined)
      await opened
    })
    act(() => book.current.answer('replace'))
    expect(ids(book.current.file)).toEqual(['n'])
  })

  it('knows that the opened file no longer holds its list, when the save ends in that very file', async () => {
    const { book, picks, end } = await savingMine({})
    picks('mine.json')
    await act(() => book.current.open())
    act(() => book.current.answer('replace'))
    await end()
    expect([ids(book.current.file), book.current.dirty]).toEqual([['a', 'b'], true])
  })
})

describe('BookProvider takes in one session of an old file', () => {
  const group = { id: 'g', name: '', aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0, velocity: 800 }] }
  /** Opens an old file with the session `id` where `here` are, and gives `answer` when asked. */
  async function openOld(id: string, here: Session[], answer?: 'both' | 'replace') {
    const store = storeWith({ ...emptyShotbookFile(), sessions: here })
    const book = await bookOn(store)
    pickFile([{ ...newSession(id), groups: [group] }])
    await act(() => book.current.open())
    if (answer) act(() => book.current.answer(answer))
    return { store, book }
  }

  it.each([
    { way: 'into an empty list', id: 'a', here: [], answer: undefined, sessions: 1 },
    { way: 'added', id: 'b', here: [a], answer: undefined, sessions: 2 },
    { way: 'kept beside the same one', id: 'a', here: [a], answer: 'both' as const, sessions: 2 },
    { way: 'in place of the same one', id: 'a', here: [a], answer: 'replace' as const, sessions: 1 },
  ])('$way: says what is lost before it stores anything', async ({ id, here, answer, sessions }) => {
    const { store, book } = await openOld(id, here, answer)
    expect(book.current.old).toMatchObject({ losses: ['shotVelocities'], name: 'picked.shotbook.json' })
    expect(book.current.file.sessions).toHaveLength(sessions)
    expect(book.current.file.sessions.at(-1)?.groups[0]?.velocities).toHaveLength(1)
    expect(store.save).not.toHaveBeenCalled()
    await act(async () => book.current.acceptLosses())
    expect(store.save.mock.calls).toEqual([[book.current.file]])
  })

  it('asks about the same session first: without an answer nothing is lost', async () => {
    const { book } = await openOld('a', [a])
    expect(book.current.asking).toMatchObject({ here: a })
    expect(book.current.old).toBeUndefined()
    act(() => book.current.answer())
    expect(book.current.old).toBeUndefined()
    expect(book.current.file.sessions).toEqual([a])
  })

  it('keeps the Undo while the notice is open', async () => {
    // before the change: its few seconds start with it
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { book } = await openOld('b', [a])
    await act(() => vi.advanceTimersByTimeAsync(20_000))
    expect(book.current.notice).toBeDefined()
    act(() => book.current.acceptLosses())
    act(() => book.current.undo())
    expect(book.current.file.sessions).toEqual([a])
  })
})

describe('BookProvider saves one session', () => {
  it('to a file of its own; all sessions count as saved only while their file holds them', async () => {
    const written: string[] = []
    const handleOf = (name: string) => ({
      name,
      getFile: () => Promise.resolve(new File([JSON.stringify(sessions)], name)),
      createWritable: () =>
        Promise.resolve({ write: async (text: string) => void written.push(text), close: () => Promise.resolve() }),
      isSameEntry: (h: { name: string }) => Promise.resolve(h.name === name),
    })
    const sessions = { format: 'shotbook', version: 1, sessions: [newSession('a'), newSession('b')] }
    const book = await bookOn(storeWith(undefined))
    vi.stubGlobal('showOpenFilePicker', () => Promise.resolve([handleOf('all.json')]))
    await act(() => book.current.open())

    const picker = vi.fn<(options: { suggestedName: string }) => Promise<ReturnType<typeof handleOf>>>(() =>
      Promise.resolve(handleOf('one.json')),
    )
    vi.stubGlobal('showSaveFilePicker', picker)
    const session = { ...newSession('b'), date: '2026-05-01', place: 'Hall' }
    await act(() => book.current.saveSession(session))
    expect(picker.mock.calls[0]?.[0].suggestedName).toBe('2026-05-01 Hall b.shotbook.json')
    expect(JSON.parse(written[0] ?? '').sessions).toEqual([session])
    expect([book.current.fileName, book.current.dirty]).toEqual(['all.json', false])

    picker.mockResolvedValue(handleOf('all.json'))
    expect(localStorage.getItem('shotbook.fileHolds')).not.toBeNull()
    await act(() => book.current.saveSession(session))
    expect(book.current.dirty).toBe(true)
    // else the reminder to save a file would stay away
    expect([localStorage.getItem('shotbook.fileHolds'), localStorage.getItem('shotbook.fileAt')]).toEqual([null, null])
  })
})

describe('BookProvider with a download', () => {
  it('does not count the sessions as saved: nobody knows whether the file exists', async () => {
    const book = await bookOn(storeWith(undefined))
    vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:', revokeObjectURL: () => undefined })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    act(() => book.current.update(addSession))
    await act(() => book.current.save())
    expect([book.current.downloaded, book.current.dirty, book.current.fileName]).toEqual([true, true, undefined])
    act(() => book.current.update(addSession))
    expect(book.current.downloaded).toBe(false)
  })
})

describe('BookProvider undoes', () => {
  it('keeps the stored sessions that came in during a visit of the setup, and what else changed, when that is undone', async () => {
    const store = storeWith({ ...emptyShotbookFile(), sessions: [newSession('a')] })
    store.load.mockRejectedValueOnce(new FileReaderError('offline'))
    const result = await bookOn(store)
    const opened = { ...newSession('n'), groups: [{ ...newGroup('g1', ''), cartridgeId: 'one' }] }
    // the visit has begun: this change reads the stored copy again
    act(() =>
      result.current.update((f) => ({ ...f, sessions: [...f.sessions, withShared(opened, 'cartridgeId', 'two')] })),
    )
    await waitFor(() => expect(result.current.file.sessions.map((s) => s.id)).toEqual(['a', 'n']))
    act(() => result.current.update((f) => withSession(f, 'n', (s) => ({ ...s, place: 'Club range' }))))
    act(() => result.current.offerUndo(opened, () => ({ text: 'Changed', action: 'Undo', focus: () => {} })))
    act(() => result.current.undo())
    expect(result.current.file.sessions).toEqual([newSession('a'), { ...opened, place: 'Club range' }])
  })

  it('only the last change, for a few seconds', async () => {
    const done = { text: 'Done.', action: 'Undo', focus: () => {} }
    const book = await bookOn(storeWith(undefined))
    vi.useFakeTimers()
    act(() => book.current.update(addSession, done))
    expect(book.current.notice).toBe(done)
    // a later change would go with the undo
    act(() => book.current.update((f) => withSession(f, 'n', (s) => ({ ...s, notes: 'x' }))))
    expect(book.current.notice).toBeUndefined()
    act(() => book.current.undo())
    expect(book.current.file.sessions[0]?.notes).toBe('x')
    act(() => book.current.update((f) => ({ ...f, sessions: [] }), done))
    act(() => void vi.advanceTimersByTime(8000))
    expect(book.current.notice).toBeUndefined()
    // one that stays goes once it is closed
    const staying = { ...done, stays: true }
    act(() => book.current.update(addSession, staying))
    act(() => void vi.advanceTimersByTime(60_000))
    expect(book.current.notice).toBe(staying)
    act(() => book.current.closeNotice())
    expect(book.current.notice).toBeUndefined()
  })
})

/** Whether the page may be left without a question. */
const leaves = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

describe('BookProvider while a save is under way', () => {
  it('asks before the page is left while a save is under way, and only then', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>()
    const store = storeWith(undefined)
    store.save.mockReturnValue(promise)
    // the books of the tests before listen too
    cleanup()
    const book = await bookOn(store)
    expect(leaves()).toBe(true)
    act(() => book.current.update(addSession))
    expect(leaves()).toBe(false)
    // a user who chose to reload has answered already
    vi.stubGlobal('location', { reload: vi.fn<() => void>() })
    act(() => book.current.reload())
    expect(leaves()).toBe(true)
    resolve(undefined)
    await waitFor(() => expect(book.current.savingSince).toBeUndefined())
    expect(leaves()).toBe(true)
  })

  it('asks before the page is left as long as the browser did not store the changes', async () => {
    const store = storeWith(undefined)
    cleanup()
    const book = await bookOn(store)
    store.save.mockImplementation(quota)
    act(() => book.current.update(addSession))
    await waitFor(() => expect(book.current.notStored).toBeDefined())
    expect(leaves()).toBe(false)
  })
})

describe('sessionsStored', () => {
  it('holds for the last change only once it is saved, also asked right after it was made', async () => {
    const store = storeWith(undefined)
    const heard = vi.fn<() => void>()
    onSessionsStored(heard)
    const result = await bookOn(store)
    await expect(sessionsStored()).resolves.toBe(true)
    let done: (() => void) | undefined
    store.save.mockImplementation(() => new Promise((resolve) => (done = resolve)))
    heard.mockClear()
    let asked: Promise<boolean> | undefined
    const answer = vi.fn<(stored: boolean) => void>()
    act(() => {
      result.current.update(addSession)
      // the change is on no screen yet
      asked = sessionsStored()
      void asked.then(answer)
    })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(answer).not.toHaveBeenCalled()
    expect(heard).not.toHaveBeenCalled()
    await act(async () => done?.())
    await expect(asked).resolves.toBe(true)
    expect(heard).toHaveBeenCalledOnce()
  })

  it('is told again when a page shown again finds that another tab took its change back', async () => {
    // the books of the tests before hear of the page too
    cleanup()
    const store = storeWith({ ...emptyShotbookFile(), sessions: [newSession('a')] })
    const heard = vi.fn<() => void>()
    onSessionsStored(heard)
    const book = await bookOn(store)
    store.changedElsewhere.mockResolvedValue(true)
    turnVisible()
    await waitFor(() => expect(book.current.changedElsewhere).toBe(true))
    expect(heard).not.toHaveBeenCalled()
    store.changedElsewhere.mockResolvedValue(false)
    turnVisible()
    await waitFor(() => expect(heard).toHaveBeenCalledOnce())
    expect(store.save).not.toHaveBeenCalled()
  })

  it('does not hold when the save failed, another tab changed the copy, or it could not be read', async () => {
    const full = storeWith(undefined)
    full.save.mockImplementation(quota)
    const result = await bookOn(full)
    act(() => result.current.update(addSession))
    await expect(sessionsStored()).resolves.toBe(false)

    const elsewhere = storeWith(undefined)
    const other = await bookOn(elsewhere)
    elsewhere.changedElsewhere.mockResolvedValue(true)
    await act(async () => expect(await sessionsStored()).toBe(false))
    expect(other.current.changedElsewhere).toBe(true)

    await bookOn(storeWith(new ShotbookFileError([message('file.notShotbook')], '{')))
    await expect(sessionsStored()).resolves.toBe(false)
  })
})
