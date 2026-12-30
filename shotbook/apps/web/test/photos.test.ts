import type { GroupPhoto, PhotoStep, PhotoStore } from '@rangefoundry/session-file'
import { newGroup, newSession } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { copyPhotos, movePhoto, takePhotos, useGroupPhoto } from '../src/photos.ts'

const { listeners, before, load, settle, find, follow, take, copy, swap } = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  before: { ready: (): Promise<void> | undefined => undefined },
  load: vi.fn<() => void>(),
  settle: vi.fn<() => Promise<void>>(() => Promise.resolve()),
  find: vi.fn<PhotoStore['find']>(),
  follow: vi.fn<PhotoStore['follow']>(() => Promise.resolve()),
  take: vi.fn<PhotoStore['take']>(() => Promise.reject(new Error('not loaded'))),
  copy: vi.fn<PhotoStore['copy']>(),
  swap: vi.fn<PhotoStore['swap']>(),
}))
vi.mock('../src/autosave.ts', () => ({
  beforeSessions: (ready: typeof before.ready) => Object.assign(before, { ready }),
  onSessionsStored: (listener: () => void) => listeners.add(listener),
  sessionsStored: () => Promise.resolve(true),
}))
vi.mock('../src/photo-store.ts', () => {
  load()
  return { store: { settle, find, follow, take, copy, swap } }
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

describe('the photo of a group that moves to another session', () => {
  const to = { sessionId: 'other', groupId: 'g' }
  const back = vi.fn<PhotoStep['back']>()
  const copied: PhotoStep = { photos: [photo], gone: [], back }

  it('stays where it was when the browser does not take the copy', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    copy.mockRejectedValueOnce(new Error('full'))
    await expect(movePhoto('s', () => group, to)).resolves.toBeUndefined()
    expect(swap).not.toHaveBeenCalled()
  })

  it('leaves its old place only once Undo is over, and by Undo only the copy goes', async () => {
    find.mockResolvedValue(photo)
    swap.mockResolvedValue(copied)
    back.mockResolvedValue(copied)
    copy.mockResolvedValue(copied)
    let here: typeof group | undefined = group
    const first = await movePhoto('s', () => here, to)
    vi.useFakeTimers()
    try {
      // the sessions were not changed yet: whatever fails now, the photo is still there
      await vi.advanceTimersByTimeAsync(60_000)
      expect(swap).not.toHaveBeenCalled()
      first?.moved()
      await vi.advanceTimersByTimeAsync(5000)
      first?.flip()
      await vi.advanceTimersByTimeAsync(60_000)
      expect(back).toHaveBeenCalledOnce()
      expect(swap).not.toHaveBeenCalled()
      const second = await movePhoto('s', () => here, to)
      here = undefined
      second?.moved()
      await vi.advanceTimersByTimeAsync(60_000)
      expect(swap).toHaveBeenCalledExactlyOnceWith(photo, undefined)
    } finally {
      vi.useRealTimers()
    }
  })
})

it('lets the shots go first once the page is hidden while the photo store hangs', async () => {
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
  const hangs = Promise.withResolvers<PhotoStep>()
  copy.mockImplementation(() => hangs.promise)
  copyPhotos(newSession('s'), 'other')
  const over = vi.fn<() => void>()
  const waits = before.ready()?.then(over)
  expect(waits).toBeDefined()
  visibility.mockReturnValue('hidden')
  document.dispatchEvent(new Event('visibilitychange'))
  await vi.waitFor(() => expect(over).toHaveBeenCalledOnce(), { timeout: 200 })
  // nor does a wait begin on a hidden page
  copyPhotos(newSession('s'), 'other')
  expect(before.ready()).toBeUndefined()
  hangs.resolve({ photos: [], gone: [], back: () => hangs.promise })
})
