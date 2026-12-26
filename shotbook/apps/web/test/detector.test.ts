import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { startDetector } from '../src/photo/detector.ts'
import type { ModelState } from '../src/photo/protocol.ts'

const workers: SilentWorker[] = []

/** A worker that says only what the test makes it say. */
class SilentWorker extends EventTarget {
  postMessage = vi.fn<(message: unknown) => void>()
  terminate = vi.fn<() => void>()
  constructor() {
    super()
    workers.push(this)
  }
  say(data: unknown): void {
    this.dispatchEvent(new MessageEvent('message', { data }))
  }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('Worker', SilentWorker)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('fails a call when the worker died without a word, and every call after it', async () => {
  const detector = startDetector(() => undefined)
  const failed = detector.open(new File([], 'a.jpg')).catch(String)
  await vi.advanceTimersByTimeAsync(95_000)
  expect(await failed).toContain('The photo search stopped.')
  expect(workers.at(-1)?.terminate).toHaveBeenCalledTimes(1)
  await expect(detector.open(new File([], 'b.jpg'))).rejects.toThrow('The photo search stopped.')
})

it('waits on while the worker reports a download, and while there is nothing to answer', async () => {
  const onModel = vi.fn<(state: ModelState) => void>()
  const detector = startDetector(onModel)
  await vi.advanceTimersByTimeAsync(200_000)
  const opened = detector.open(new File([], 'a.jpg'))
  await vi.advanceTimersByTimeAsync(60_000)
  workers.at(-1)?.say({ loading: true, downloaded: 3 })
  await vi.advanceTimersByTimeAsync(60_000)
  workers.at(-1)?.say({ id: 1, result: 'photo' })
  await expect(opened).resolves.toBe('photo')
  expect(onModel.mock.calls).toEqual([[{ loading: true, downloaded: 3 }]])
})

it('goes on with a download of the model after the screen closed, and the next screen takes it over', async () => {
  const first = startDetector(() => undefined)
  const [worker, n] = [workers.at(-1), workers.length]
  void first.open(new File([], 'a.jpg'))
  worker?.say({ loading: true, downloaded: 3 })
  first.close()
  expect(worker?.terminate).not.toHaveBeenCalled()
  worker?.say({ loading: true, downloaded: 4 })

  const onModel = vi.fn<(state: ModelState) => void>()
  const second = startDetector(onModel)
  expect(workers).toHaveLength(n)
  expect(onModel.mock.calls).toEqual([[{ loading: true, downloaded: 4 }]])
  // the screen before may still ask for a search: under the number the open() below gets
  void first.open(new File([], 'c.jpg'))
  expect(worker?.postMessage).toHaveBeenCalledTimes(1)
  const opened = second.open(new File([], 'b.jpg'))
  // the answer to the screen before is not taken for this one's
  const [old, own] = (worker?.postMessage.mock.calls ?? []).map(([m]) => Reflect.get(Object(m), 'id'))
  worker?.say({ id: old, result: 'a' })
  worker?.say({ id: own, result: 'b' })
  await expect(opened).resolves.toBe('b')
  second.close()
  worker?.say({ loading: false })
  expect(worker?.terminate).toHaveBeenCalledTimes(1)
})

it('ends the worker with its screen once the model is there', () => {
  const detector = startDetector(() => undefined)
  workers.at(-1)?.say({ loading: false })
  detector.close()
  expect(workers.at(-1)?.terminate).toHaveBeenCalledTimes(1)
})
