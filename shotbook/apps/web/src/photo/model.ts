/** The hole model, the one asked at the centre of a target and the engine that runs both: downloaded ahead or on first use, checked, and kept on the device for offline use. */

import { message } from '@rangefoundry/shotbook-texts'
import { type HoleModel, holeNet, modelManifest } from '@rangefoundry/target-recognition'
import modelJson from '@rangefoundry/target-recognition/model/hole-model-0.4.0-a.json'
import centreJson from '@rangefoundry/target-recognition/model/hole-model-0.4.0-b.json'
import { cacheName, centreUrl, modelUrl, wasmUrl } from './files.ts'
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

/** The files at `urls`, from the kept copies or the network; `onProgress` gets the MB downloaded, counted on from `before` bytes, in steps of 0.1, then undefined at the end. */
async function filesAt(
  urls: readonly [string, string],
  cache: Cache | undefined,
  onProgress: (mb: number | undefined) => void,
  before: number,
): Promise<[ArrayBuffer, ArrayBuffer]> {
  const stop = new AbortController()
  const giveUp = () => stop.abort()
  let timer = setTimeout(giveUp, stalledAfter)
  let bytes = before
  let shown = -1
  const onBytes = (n: number) => {
    if (stop.signal.aborted) return
    clearTimeout(timer)
    timer = setTimeout(giveUp, stalledAfter)
    bytes += n
    const mb = Math.floor(bytes / 1e5) / 10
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

/** Loads and starts the model at `url`; rejects with a `PhotoError` that tells why it cannot. */
async function load(
  { json, url, before }: { json: unknown; url: string; before: number },
  onProgress: (mb: number | undefined) => void,
): Promise<HoleModel> {
  // browsers keep files and compute checksums only on https and localhost
  if (!self.isSecureContext) throw new PhotoError(message('model.needsHttps'))
  const manifest = modelManifest.parse(json)
  const cache = await openCache()
  const [model, wasm] = await filesAt([url, wasmUrl], cache, onProgress, before).catch((cause: unknown) => {
    throw new PhotoError(message('model.notDownloaded'), { cause })
  })
  const { bytes, sha256 } = manifest.file
  if (model.byteLength !== bytes || hex(await crypto.subtle.digest('SHA-256', model)) !== sha256) {
    await cache?.delete(url)
    throw new PhotoError(message('model.wrongFile'))
  }
  const run = await holeNet(wasm, new Uint8Array(model)).catch(async (cause: unknown) => {
    // the kept engine may be the cause: the next try downloads it again
    await cache?.delete(wasmUrl)
    throw new PhotoError(message('model.notStarted'), { cause })
  })
  const files = [
    [url, model],
    [wasmUrl, wasm],
  ] as const
  // no room to keep them: Photo works now, and loads them again next time
  if (cache) await keep(cache, files).catch((e: unknown) => console.error(e))
  return { manifest, run }
}

export const loadHoleModel = (onProgress: (mb: number | undefined) => void): Promise<HoleModel> =>
  load({ json: modelJson, url: modelUrl, before: 0 }, onProgress)

/** The model asked where the hole model misses holes, as at the centre of a target, to be loaded after the hole model. */
export const loadCentreModel = (onProgress: (mb: number | undefined) => void): Promise<HoleModel> =>
  load({ json: centreJson, url: centreUrl, before: modelJson.file.bytes }, onProgress)

/** The model for the centre where it is kept on the device, as from before an update that could not bring the new hole model along. */
export async function loadKeptModel(): Promise<HoleModel | undefined> {
  const kept = await (await openCache())?.match(centreUrl)
  return kept && loadCentreModel(() => undefined)
}
