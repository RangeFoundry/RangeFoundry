import { isInstalled } from './install-way.ts'
import { dropOldPhotoFiles, keepPhotoFiles } from './photo/files.ts'
import { dropSharedPhoto } from './shared-photo.ts'

/** Offline use: registers the service worker of the build (service-worker.js), and tells it when a page started. */

let started: Promise<boolean> | undefined

/** Registers the service worker once. True when this is the first start of a new version: the worker dropped older copies. */
export const startOffline = (): Promise<boolean> => (started ??= start())

async function start(): Promise<boolean> {
  // dev and tests have no sw.js; installing and offline use need https or localhost
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return false
  // a shared photo nobody took is not kept
  if (!location.hash.includes('shared')) await dropSharedPhoto()
  dropOldPhotoFiles().catch((e: unknown) => console.error(e))
  await navigator.serviceWorker.register('./sw.js')
  // whoever installs the app expects all of it at a range without a connection; a visit in a tab does not load 16 MB unasked
  if (isInstalled()) keepPhotoFiles().catch((e: unknown) => console.error(e))
  const worker = navigator.serviceWorker.controller
  // a first visit has nothing older to drop
  if (!worker) return false
  const { port1, port2 } = new MessageChannel()
  const updated = new Promise<boolean>((resolve) => {
    port1.addEventListener('message', (e) => resolve(e.data === true), { once: true })
    port1.start()
  })
  // this module's URL is a file of the page's version
  worker.postMessage({ started: import.meta.url }, [port2])
  return updated
}
