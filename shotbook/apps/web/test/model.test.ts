import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadHoleModel } from '../src/photo/model.ts'

const folder = join(import.meta.dirname, '../../../packages/target-recognition/model')
const model = readFileSync(join(folder, 'hole-model-0.2.0.onnx'))
const engine = readFileSync(join(folder, 'hole-net.wasm'))
const onProgress = vi.fn<(mb: number | undefined) => void>()

/** Answers the model with its bytes and the engine with `reply`. */
const serve = (reply: (signal: AbortSignal) => Response) =>
  vi.stubGlobal('fetch', (url: string, { signal }: { signal: AbortSignal }) =>
    Promise.resolve(url.includes('.onnx') ? new Response(model) : reply(signal)),
  )

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  vi.stubGlobal('isSecureContext', true)
  vi.stubGlobal('caches', { open: () => Promise.reject(new DOMException('blocked', 'SecurityError')) })
  onProgress.mockClear()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('loadHoleModel', () => {
  it('works without the cache storage, and tells the MB downloaded until the end', async () => {
    serve(() => new Response(engine))
    const loaded = await loadHoleModel(onProgress)
    expect(loaded.manifest.file.bytes).toBe(model.byteLength)
    expect(onProgress.mock.calls[0]).toEqual([0])
    expect(onProgress).toHaveBeenCalledWith(0.8)
    expect(onProgress).toHaveBeenLastCalledWith(undefined)
  })

  it('gives up a download that stands still', async () => {
    vi.useFakeTimers()
    // the first bytes come, then nothing
    serve(
      (signal) =>
        new Response(
          new ReadableStream<Uint8Array>({
            start: (to) => {
              to.enqueue(new Uint8Array(10))
              signal.addEventListener('abort', () => to.error(signal.reason))
            },
          }),
        ),
    )
    const failed = loadHoleModel(onProgress).catch(String)
    await vi.advanceTimersByTimeAsync(25_000)
    expect(await failed).toContain('could not be downloaded')
    expect(onProgress).toHaveBeenLastCalledWith(undefined)
  })
})
