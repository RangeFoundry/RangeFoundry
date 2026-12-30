/** The photo of a group that moves, in a real store. */
import type { GroupPhoto } from '@rangefoundry/session-file'
import { type Group, newGroup } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { store } from '../src/photo-store.ts'
import { movePhoto } from '../src/photos.ts'

vi.mock('../src/autosave.ts', () => ({
  beforeSessions: () => undefined,
  onSessionsStored: () => () => undefined,
  sessionsStored: () => Promise.resolve(true),
}))

const shot = { x: si<'length'>(0.01), y: si<'length'>(0) }
const group: Group = { ...newGroup('g', 'Group 1'), shots: [shot] }
const photo: GroupPhoto = {
  id: 'first',
  sessionId: 'a',
  groupId: 'g',
  picture: new ArrayBuffer(1),
  left: 0,
  top: 0,
  width: 1,
  height: 1,
  places: [shot],
}
/** The session that has the group. */
let at = 'a'
const move = async (from: string, to: string) => {
  const moved = await movePhoto(from, () => (at === from ? group : undefined), { sessionId: to, groupId: 'g' })
  if (!moved) throw new Error('not moved')
  at = to
  moved.moved()
  return moved
}
const found = async () => [(await store.find('a', group))?.id, (await store.find('b', group))?.id]

beforeEach(async () => {
  at = 'a'
  await store.clear()
  await store.swap(undefined, photo)
  // the store has timers of its own
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => void vi.useRealTimers())

/** Lets `ms` go by, and the store do what it was asked for. */
const pass = async (ms: number) => {
  vi.advanceTimersByTime(ms)
  vi.useRealTimers()
  await new Promise((go) => setTimeout(go, 50))
}

it('is there once after the group went there and back by hand within the time of Undo', async () => {
  await move('a', 'b')
  vi.advanceTimersByTime(5000)
  await move('b', 'a')
  await pass(20_000)
  expect(await found()).toEqual([expect.any(String), undefined])
  await expect(store.usage()).resolves.toMatchObject({ count: 1 })
})

it('stays where a file from before the move shows it again', async () => {
  await move('a', 'b')
  at = 'a'
  await pass(20_000)
  expect((await found())[0]).toBe('first')
})
