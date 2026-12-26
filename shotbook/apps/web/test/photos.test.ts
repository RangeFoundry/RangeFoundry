import type { GroupPhoto, PhotoStore } from '@rangefoundry/session-file'
import { newGroup } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { takePhotos, useGroupPhoto } from '../src/photos.ts'

const { listeners, load, settle, find, follow, take } = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  load: vi.fn<() => void>(),
  settle: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  find: vi.fn<PhotoStore['find']>(),
  follow: vi.fn<PhotoStore['follow']>(() => Promise.resolve()),
  take: vi.fn<PhotoStore['take']>(() => Promise.reject(new Error('not loaded'))),
}))
vi.mock('../src/autosave.ts', () => ({ onSessionsStored: (listener: () => void) => listeners.add(listener) }))
vi.mock('../src/photo-store.ts', () => {
  load()
  return { store: { settle, find, follow, take } }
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

const shot = { x: si<'length'>(0.01), y: si<'length'>(0) }
const group = { ...newGroup('g', 'Group 1'), shots: [shot] }
const empty = { ...group, shots: [] }
const place = { left: 0, top: 0, width: 1, height: 1, places: [shot] }
const photo: GroupPhoto = { id: 'p', sessionId: 's', groupId: 'g', picture: new ArrayBuffer(1), ...place }

it('keeps the photo with its group when the last shot goes and the screen closes before the photo was found', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const found = Promise.withResolvers<GroupPhoto | undefined>()
  find.mockImplementationOnce(() => found.promise)
  const { rerender, unmount } = renderHook((props) => useGroupPhoto('s', props), { initialProps: group })
  rerender(empty)
  unmount()
  // the group is deleted right after: its photo is to be known by then
  takePhotos('s', [empty])
  take.mockClear()
  found.resolve(photo)
  await vi.waitFor(() => expect(take).toHaveBeenCalledOnce())
  expect(follow.mock.calls).toEqual([[photo, []]])
  expect(follow.mock.invocationCallOrder[0]).toBeLessThan(take.mock.invocationCallOrder[0] ?? 0)
})

it('follows the shots once more when the last one goes while the photo waits for the sessions to be stored', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  follow.mockClear()
  take.mockClear()
  const stored = Promise.withResolvers<undefined>()
  find.mockResolvedValueOnce(photo)
  follow.mockImplementationOnce(() => stored.promise)
  const { rerender, unmount } = renderHook((props) => useGroupPhoto('s', props), { initialProps: group })
  await vi.waitFor(() => expect(follow).toHaveBeenCalledOnce())
  rerender(empty)
  unmount()
  takePhotos('s', [empty])
  stored.resolve(undefined)
  await vi.waitFor(() => expect(take).toHaveBeenCalledOnce())
  expect(follow.mock.calls).toEqual([
    [photo, [shot]],
    [photo, []],
  ])
})
