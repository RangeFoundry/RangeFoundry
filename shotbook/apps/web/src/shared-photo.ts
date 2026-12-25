/** The photo another app shared with this one: the service worker (service-worker.js) keeps it until the photo screen takes it. */

const cacheName = 'shotbook-shared'
const key = './shared-photo'

export async function sharedPhoto(): Promise<Blob | undefined> {
  // no cache storage on plain http, where nothing can be shared either
  if (!('caches' in window)) return undefined
  return (await (await caches.open(cacheName)).match(key))?.blob()
}

export async function dropSharedPhoto(): Promise<void> {
  if ('caches' in window) await caches.delete(cacheName)
}
