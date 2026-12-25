/** The hole model and its runtime: downloaded on first use, checked, and kept on the device for offline use. */

import { message } from '@rangefoundry/shotbook-texts'
import { type HoleModel, modelManifest } from '@rangefoundry/target-recognition'
import manifestJson from '@rangefoundry/target-recognition/model/hole-model-0.2.0.json'
import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm'
import { cacheName, modelUrl, wasmUrl } from './files.ts'
import { PhotoError } from './protocol.ts'

/** A download that brings nothing for this long, ms, is given up; the next search starts a new one. */
const stalledAfter = 20_000

/** The place where the files are kept; undefined when the browser blocks it, so Photo loads them each time. */
async function openCache(): Promise<Cache | undefined> {
  try {
    return await caches.open(cacheName)
  } catch (e) {
    console.error(e)
    return undefined
  }
}

/** The files at `urls`, from the kept copies or the network; `onProgress` gets the whole MB downloaded, then undefined at the end. */
async function filesAt(
  urls: readonly [string, string],
  cache: Cache | undefined,
  onProgress: (mb: number | undefined) => void,
): Promise<[ArrayBuffer, ArrayBuffer]> {
  const stop = new AbortController()
  const giveUp = () => stop.abort()
  let timer = setTimeout(giveUp, stalledAfter)
  let bytes = 0
  let shown = -1
  const onBytes = (n: number) => {
    if (stop.signal.aborted) return
    clearTimeout(timer)
    timer = setTimeout(giveUp, stalledAfter)
    bytes += n
    const mb = Math.floor(bytes / 1e6)
    if (mb !== shown) onProgress(mb)
    shown = mb
  }
  const bytesOf = async (url: string): Promise<ArrayBuffer> => {
    const kept = await cache?.match(url)
    if (kept) return kept.arrayBuffer()
    onBytes(0)
    const response = await fetch(url, { signal: stop.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
      transform: (chunk, to) => {
        onBytes(chunk.byteLength)
        to.enqueue(chunk)
      },
    })
    return new Response(response.body?.pipeThrough(count)).arrayBuffer()
  }
  try {
    return await Promise.all([bytesOf(urls[0]), bytesOf(urls[1])])
  } finally {
    clearTimeout(timer)
    stop.abort()
    onProgress(undefined)
  }
}

const hex = (digest: ArrayBuffer) => Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')

/** Keeps the files that worked. */
async function keep(cache: Cache, files: readonly (readonly [string, ArrayBuffer])[]): Promise<void> {
  for (const [url, bytes] of files) if (!(await cache.match(url))) await cache.put(url, new Response(bytes))
}

/** Loads and starts the model; rejects with a `PhotoError` that tells why it cannot. */
export async function loadHoleModel(onProgress: (mb: number | undefined) => void): Promise<HoleModel> {
  // browsers keep files and compute checksums only on https and localhost
  if (!self.isSecureContext) throw new PhotoError(message('model.needsHttps'))
  const manifest = modelManifest.parse(manifestJson)
  const cache = await openCache()
  const [model, wasm] = await filesAt([modelUrl, wasmUrl], cache, onProgress).catch((cause: unknown) => {
    throw new PhotoError(message('model.notDownloaded'), { cause })
  })
  const { bytes, sha256 } = manifest.file
  if (model.byteLength !== bytes || hex(await crypto.subtle.digest('SHA-256', model)) !== sha256) {
    await cache?.delete(modelUrl)
    throw new PhotoError(message('model.wrongFile'))
  }
  // one thread: more need response headers a plain static host does not send
  env.wasm.numThreads = 1
  env.wasm.wasmBinary = wasm
  const session = await InferenceSession.create(model).catch(async (cause: unknown) => {
    // the kept runtime may be the cause: the next try downloads it again
    await cache?.delete(wasmUrl)
    throw new PhotoError(message('model.notStarted'), { cause })
  })
  const files = [
    [modelUrl, model],
    [wasmUrl, wasm],
  ] as const
  // no room to keep them: Photo works now, and loads them again next time
  if (cache) await keep(cache, files).catch((e: unknown) => console.error(e))
  return {
    manifest,
    run: async ({ data, dims }) => {
      const { heat } = await session.run({ image: new Tensor('float32', data, dims) })
      if (!heat || !(heat.data instanceof Float32Array)) throw new Error('The model has no float32 output named heat')
      return { data: heat.data, dims: heat.dims }
    },
  }
}
