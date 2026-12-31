import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCentreModel, loadHoleModel } from '../src/photo/model.ts'

const folder = join(import.meta.dirname, '../../../packages/target-recognition/model')
const model = readFileSync(join(folder, 'hole-model-0.4.0-a.onnx'))
const centre = readFileSync(join(folder, 'hole-model-0.4.0-b.onnx'))
const engine = readFileSync(join(folder, 'hole-net.wasm'))
const onProgress = vi.fn<(mb: number | undefined) => void>()

/** The bytes of the model file at `url`; undefined for the engine. */
const modelAt = (url: string) =>
  Object.entries({ '0.4.0-b': centre, '0.4.0-a': model }).find(([version]) => url.includes(version))?.[1]

/** Answers the models with their bytes and the engine with `reply`. */
const serve = (reply: (signal: AbortSignal) => Response) =>
  vi.stubGlobal('fetch', (url: string, { signal }: { signal: AbortSignal }) => {
    const bytes = modelAt(url)
    return Promise.resolve(bytes ? new Response(bytes) : reply(signal))
  })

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

  it('loads the model for the centre after it, and counts its MB on', async () => {
    serve(() => new Response(engine))
    const loaded = await loadCentreModel(onProgress)
    expect(loaded.manifest.version).toBe('0.4.0-b')
    expect(onProgress.mock.calls[0]).toEqual([0.7])
    expect(onProgress).toHaveBeenCalledWith(1.5)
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
