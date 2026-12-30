import { emptyShotbookFile, newSession, type ShotbookFile } from '@rangefoundry/session-model'
import { afterEach, expect, it, vi } from 'vitest'
import { type AutosaveStore, ChangedElsewhereError, Saver, type SaverEvents, SlowSaveError } from '../src/index.ts'

afterEach(() => vi.useRealTimers())

const fileOf = (id: string): ShotbookFile => ({ ...emptyShotbookFile(), sessions: [newSession(id)] })
const [a, b, c] = [fileOf('a'), fileOf('b'), fileOf('c')]

function saverWith() {
  const store = {
    load: vi.fn<AutosaveStore['load']>(() => Promise.resolve(undefined)),
    save: vi.fn<AutosaveStore['save']>(() => Promise.resolve()),
    changedElsewhere: vi.fn<AutosaveStore['changedElsewhere']>(() => Promise.resolve(false)),
    kept: vi.fn<AutosaveStore['kept']>(() => Promise.resolve(undefined)),
    clear: vi.fn<AutosaveStore['clear']>(() => Promise.resolve()),
  }
  const on = {
    onResult: vi.fn<SaverEvents['onResult']>(),
    onSaving: vi.fn<SaverEvents['onSaving']>(),
    onStored: vi.fn<SaverEvents['onStored']>(),
    onHeld: vi.fn<SaverEvents['onHeld']>(),
  }
  return { store, on, saver: new Saver(store, on) }
}

it('saves one file at a time, the newest last, and leaves out those between', async () => {
  const { store, on, saver } = saverWith()
  const first = Promise.withResolvers<undefined>()
  store.save.mockImplementationOnce(() => first.promise)
  saver.save(a, 1)
  saver.save(b, 2)
  saver.save(c, 3)
  expect(store.save.mock.calls).toEqual([[a]])
  first.resolve(undefined)
  await expect(saver.holds({ current: 3 })).resolves.toBe(true)
  expect(store.save.mock.calls).toEqual([[a], [c]])
  expect(on.onSaving).toHaveBeenLastCalledWith(undefined)
})

it('saves nothing that was read or held, and an old copy once it goes on', async () => {
  const { store, saver } = saverWith()
  saver.loaded(a, false)
  saver.retry()
  saver.save(a, 0)
  expect(store.save).not.toHaveBeenCalled()
  saver.hold()
  await expect(saver.holds({ current: 0 })).resolves.toBe(false)
  saver.loaded(b, true)
  saver.save(b, 1)
  expect(store.save.mock.calls).toEqual([[b]])
})

it('tells why a save failed, does not try again by itself, and does so when asked', async () => {
  const { store, on, saver } = saverWith()
  const lost = new Error('lost')
  store.save.mockRejectedValueOnce(lost)
  saver.save(a, 1)
  await expect(saver.holds({ current: 1 })).resolves.toBe(false)
  expect(on.onResult).toHaveBeenLastCalledWith(lost)
  expect(store.save).toHaveBeenCalledTimes(1)
  saver.retry()
  await expect(saver.holds({ current: 1 })).resolves.toBe(true)
  expect(on.onResult).toHaveBeenLastCalledWith(undefined)
})

it('saves only once what goes before is there, which may ask meanwhile whether the sessions are stored', async () => {
  const { store, on } = saverWith()
  const ready = Promise.withResolvers<undefined>()
  const saver = new Saver(store, { ...on, before: () => ready.promise })
  saver.save(a, 1)
  // it must not wait for the save that waits for it
  await expect(saver.holds({ current: 1 })).resolves.toBe(false)
  expect(store.save).not.toHaveBeenCalled()
  ready.resolve(undefined)
  await expect.poll(() => saver.holds({ current: 1 })).toBe(true)
  expect(store.save.mock.calls).toEqual([[a]])
})

it('saves what was changed while it waited in the same save', async () => {
  const { store, on } = saverWith()
  const ready = Promise.withResolvers<undefined>()
  const saver = new Saver(store, { ...on, before: () => ready.promise })
  saver.save(a, 1)
  saver.save(b, 2)
  ready.resolve(undefined)
  await expect.poll(() => saver.holds({ current: 2 })).toBe(true)
  expect(store.save.mock.calls).toEqual([[b]])
})

it('reports a save that does not end as not stored', async () => {
  vi.useFakeTimers()
  const { store, on, saver } = saverWith()
  store.save.mockImplementationOnce(() => new Promise(() => {}))
  saver.save(a, 1)
  const holds = saver.holds({ current: 1 })
  await vi.advanceTimersByTimeAsync(2600)
  expect(on.onResult).toHaveBeenLastCalledWith(expect.any(SlowSaveError))
  await expect(holds).resolves.toBe(false)
})

it('does not say that the sessions are stored when the store cannot be read', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { store, saver } = saverWith()
  saver.save(a, 1)
  await expect(saver.holds({ current: 1 })).resolves.toBe(true)
  store.changedElsewhere.mockRejectedValue(new Error('lost'))
  await expect(saver.holds({ current: 1 })).resolves.toBe(false)
  await expect(saver.check()).resolves.toBe(false)
})

it('says that another tab changed the copy, until that is taken back', async () => {
  const { store, on, saver } = saverWith()
  saver.loaded(a, false)
  store.changedElsewhere.mockResolvedValueOnce(true)
  await expect(saver.check()).resolves.toBe(false)
  expect(on.onResult).toHaveBeenLastCalledWith(expect.any(ChangedElsewhereError))
  await expect(saver.check()).resolves.toBe(true)
  expect(on.onResult).toHaveBeenLastCalledWith(undefined)
})
