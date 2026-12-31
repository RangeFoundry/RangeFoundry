/** The hole model, the one asked at the centre of a target and the engine that runs both: where they are, and where they are kept on the device. */

import modelUrl from '@rangefoundry/target-recognition/model/hole-model-0.4.0-a.onnx?url'
import centreUrl from '@rangefoundry/target-recognition/model/hole-model-0.4.0-b.onnx?url'
import wasmUrl from '@rangefoundry/target-recognition/model/hole-net.wasm?url'

export { centreUrl, modelUrl, wasmUrl }

const urls = [modelUrl, wasmUrl, centreUrl]

/** Apart from the app's own copies (service-worker.js), so an update of the app does not download these again. */
export const cacheName = 'shotbook-photo'

/** Deletes the kept files of older versions of the app. */
async function dropOldPhotoFiles(): Promise<void> {
  if (!(await caches.has(cacheName))) return
  const cache = await caches.open(cacheName)
  const own = urls.map((url) => new URL(url, self.location.href).href)
  const older = (await cache.keys()).filter((r) => !own.includes(r.url))
  await Promise.all(older.map((r) => cache.delete(r)))
}

/** What the browser says of the connection; Chromium only, not in the DOM types. */
const connection = () =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- as above
  (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection

/** Whether the user asked the browser to save data; also in the photo worker. */
export const savesData = (): boolean => connection()?.saveData === true

/** Whether the browser says that the device has the memory to search a photo beside the open one; Chromium only, not in the DOM types. */
export const hasRoom = (): boolean =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- as above
  ((navigator as { deviceMemory?: number }).deviceMemory ?? 0) >= 8

/** Whether the files at `needed` are on the device. */
async function hasPhotoFiles(needed: readonly string[]): Promise<boolean> {
  const cache = await caches.open(cacheName)
  return !(await Promise.all(needed.map((url) => cache.match(url)))).includes(undefined)
}

/** Whether a photo can be searched without a connection: the app itself, the engine and one of the two models are on the device, as either searches alone. */
export async function searchesOffline(): Promise<boolean> {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return false
  if (!(await navigator.serviceWorker.getRegistration())?.active) return false
  return (await hasPhotoFiles([modelUrl, wasmUrl])) || hasPhotoFiles([centreUrl, wasmUrl])
}

/** Resolves when the browser has nothing else to do; Safari does not tell, and gets 2 s. */
const idle = () =>
  new Promise<unknown>((resolve) => {
    if ('requestIdleCallback' in window) requestIdleCallback(resolve)
    else setTimeout(resolve, 2000)
  })

/** At a start of the app: only the files of this version stay, and those missing are downloaded once the app itself is on the device and idle, but not over a slow connection or with a data saver on. A download that fails is for the next start. */
export async function updatePhotoFiles(): Promise<void> {
  await dropOldPhotoFiles()
  await navigator.serviceWorker.ready
  await idle()
  if (savesData() || connection()?.effectiveType?.endsWith('2g') || (await hasPhotoFiles(urls))) return
  const { loadAhead } = await import('./detector.ts')
  loadAhead()
}
