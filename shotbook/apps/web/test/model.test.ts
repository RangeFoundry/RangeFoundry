import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadHoleModel } from '../src/photo/model.ts'

vi.mock('onnxruntime-web/wasm', () => ({
  env: { wasm: {} },
  InferenceSession: { create: () => Promise.resolve({}) },
  Tensor: Object,
}))

const model = readFileSync(
  join(import.meta.dirname, '../../../packages/target-recognition/model/hole-model-0.2.0.onnx'),
)
const onProgress = vi.fn<(mb: number | undefined) => void>()

/** Answers the model with its bytes and the runtime with `runtime`. */
const serve = (runtime: (signal: AbortSignal) => Response) =>
  vi.stubGlobal('fetch', (url: string, { signal }: { signal: AbortSignal }) =>
    Promise.resolve(url.includes('.onnx') ? new Response(model) : runtime(signal)),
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
    serve(() => new Response(new Uint8Array(2_500_000)))
    const loaded = await loadHoleModel(onProgress)
    expect(loaded.manifest.file.bytes).toBe(model.byteLength)
    expect(onProgress.mock.calls[0]).toEqual([0])
    expect(onProgress).toHaveBeenCalledWith(3)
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
