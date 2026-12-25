/** The hole model and its runtime: where they are, and where they are kept on the device. */
import modelUrl from '@rangefoundry/target-recognition/model/hole-model-0.2.0.onnx?url'
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

export { modelUrl, wasmUrl }

/** Apart from the app's own copies (service-worker.js), so an update of the app does not download these again. */
export const cacheName = 'shotbook-photo'

/** Deletes the kept files of older versions of the app. */
export async function dropOldPhotoFiles(): Promise<void> {
  if (!(await caches.has(cacheName))) return
  const cache = await caches.open(cacheName)
  const urls = [modelUrl, wasmUrl].map((url) => new URL(url, self.location.href).href)
  const older = (await cache.keys()).filter((r) => !urls.includes(r.url))
  await Promise.all(older.map((r) => cache.delete(r)))
}

const stop = new AbortController()

/** Ends `keepPhotoFiles`: the photo worker, which shows its progress, loads what is missing. */
export const stopKeeping = (): void => stop.abort()

/** Whether the user asked the browser to save data; also in the photo worker. */
export function savesData(): boolean {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Chromium only, not in the DOM types
  const { connection } = navigator as { connection?: { saveData?: boolean } }
  return connection?.saveData === true
}

/** Downloads the files not kept yet, in the background; the photo worker (model.ts) checks them before use. */
export async function keepPhotoFiles(): Promise<void> {
  if (savesData() || !('caches' in window)) return
  const cache = await caches.open(cacheName)
  for (const url of [modelUrl, wasmUrl]) {
    if (stop.signal.aborted) return
    if (!(await cache.match(url))) await cache.add(new Request(url, { signal: stop.signal }))
  }
}
