import { expect, it, vi } from 'vitest'
import { takePhotos } from '../src/photos.ts'

const { listeners, load, settle } = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  load: vi.fn<() => void>(),
  settle: vi.fn<() => Promise<void>>(() => Promise.resolve()),
}))
vi.mock('../src/autosave.ts', () => ({ onSessionsStored: (listener: () => void) => listeners.add(listener) }))
vi.mock('../src/photo-store.ts', () => {
  load()
  return { store: { settle, take: () => Promise.reject(new Error('not loaded')) } }
})

const saved = () => {
  for (const listener of listeners) listener()
}

it('writes what waits at the next save after the store once failed to load', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  load.mockImplementation(() => {
    throw new Error('offline')
  })
  takePhotos('s', [])
  saved()
  await vi.waitFor(() => expect(log).toHaveBeenCalledTimes(2))
  expect(settle).not.toHaveBeenCalled()
  load.mockImplementation(() => undefined)
  saved()
  await vi.waitFor(() => expect(settle).toHaveBeenCalledOnce())
})
