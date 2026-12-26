/** The hole model and the engine that runs it: where they are, and where they are kept on the device. */
import modelUrl from '@rangefoundry/target-recognition/model/hole-model-0.2.0.onnx?url'
import wasmUrl from '@rangefoundry/target-recognition/model/hole-net.wasm?url'

export { modelUrl, wasmUrl }

/** Apart from the app's own copies (service-worker.js), so an update of the app does not download these again. */
export const cacheName = 'shotbook-photo'

/** Deletes the kept files of older versions of the app. */
async function dropOldPhotoFiles(): Promise<void> {
  if (!(await caches.has(cacheName))) return
  const cache = await caches.open(cacheName)
  const urls = [modelUrl, wasmUrl].map((url) => new URL(url, self.location.href).href)
  const older = (await cache.keys()).filter((r) => !urls.includes(r.url))
  await Promise.all(older.map((r) => cache.delete(r)))
}

/** Whether the user asked the browser to save data; also in the photo worker. */
export function savesData(): boolean {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Chromium only, not in the DOM types
  const { connection } = navigator as { connection?: { saveData?: boolean } }
  return connection?.saveData === true
}

/** Downloads the files not kept yet, in the background: the photo worker does, and goes on with it when Photo opens. */
async function keepPhotoFiles(): Promise<void> {
  if (savesData() || !('caches' in window)) return
  const cache = await caches.open(cacheName)
  if ((await cache.match(modelUrl)) && (await cache.match(wasmUrl))) return
  const { startDetector } = await import('./detector.ts')
  startDetector(() => undefined).close()
}

/** At a start of the app: only the files of this version stay, and with `all` those missing are downloaded. */
export async function updatePhotoFiles(all: boolean): Promise<void> {
  await dropOldPhotoFiles()
  if (all) await keepPhotoFiles()
}
