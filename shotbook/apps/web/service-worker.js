// The Shotbook service worker: keeps the app and the catalogue on the device, so the app opens offline. A new version
// takes over at once but keeps the older copies, which a page open since before still reads; the app's next start
// loads the new version, and that page has the older copies dropped (src/offline.ts).
// The build (vite.config.ts) puts in front of this text: `photoFiles`, the hole model of Photo and its engine (src/photo/files.ts), `files`, the app's other files, and `version`, the hash of all.

/* global files, photoFiles, version */
const cacheName = `shotbook-app-${version}`

/**
 * Where an older hole model or engine is kept, the new one comes with the update: the first start after it may have no
 * connection. Not with a data saver on or over 2G, as in src/photo/files.ts. A download that fails does not hold the
 * update back: the room for the new model may be missing until the new version deletes the old one.
 */
async function updatePhotoFiles() {
  const cache = await caches.open('shotbook-photo')
  const kept = (await cache.keys()).map((r) => r.url)
  if (kept.length === 0 || navigator.connection?.saveData || navigator.connection?.effectiveType?.endsWith('2g')) return
  await cache.addAll(photoFiles.filter((f) => !kept.includes(new URL(f, self.location.href).href)))
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      const missing = []
      for (const file of files) {
        // the names in assets/ hold a hash of the content: what an older version or the page loaded is not loaded again
        const hashed = file.startsWith('assets/')
        const kept = hashed && (await caches.match(file, { ignoreVary: true }))
        if (kept) await cache.put(file, kept)
        // the others only once the server has said that they are the newest: the browser's own cache may still hold the start page of an older version
        else missing.push(new Request(file, { cache: hashed ? 'default' : 'no-cache' }))
      }
      await cache.addAll(missing)
      await updatePhotoFiles().catch((e) => console.error(e))
      await self.skipWaiting()
    })(),
  )
})

// the copies there are when this version takes over are older ones: it keeps their names, to drop them later
const olderKey = './older-copies'

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const older = (await caches.keys()).filter((k) => k.startsWith('shotbook-app-') && k !== cacheName)
      await (await caches.open(cacheName)).put(olderKey, Response.json(older))
      await self.clients.claim()
    })(),
  )
})

// a page says it started, with the URL of its own script; answers whether older copies were dropped: an update
self.addEventListener('message', (event) => {
  const page = event.data?.started
  if (typeof page !== 'string') return
  event.waitUntil(
    (async () => {
      const own = await caches.open(cacheName)
      let updated = false
      // only a page of this version drops the copies a page of an older one reads
      if (await own.match(page, { ignoreSearch: true })) {
        const older = (await (await own.match(olderKey))?.json()) ?? []
        updated = (await Promise.all(older.map((k) => caches.delete(k)))).includes(true)
        await own.put(olderKey, Response.json([]))
      }
      event.ports[0]?.postMessage(updated)
    })(),
  )
})

/** The largest shared photo kept, bytes: more than a phone's camera makes. */
const largestPhoto = 50e6

/** Keeps the first photo another app shared (share_target in manifest.webmanifest) for src/shared-photo.ts, and opens the app on it, with the number of files when there were several. */
async function takeShared(request) {
  let count = 0
  try {
    // an older one that nobody took must not pass for this one
    await caches.delete('shotbook-shared')
    const shared = (await request.formData()).getAll('photo').filter((f) => f instanceof File && f.size > 0)
    count = shared.length
    const photo = shared.find((f) => f.type.startsWith('image/') && f.size <= largestPhoto)
    if (photo) await (await caches.open('shotbook-shared')).put('./shared-photo', new Response(photo))
  } catch (error) {
    // the screen then says that no photo arrived
    console.error(error)
  }
  return Response.redirect(count > 1 ? `./#/shared?files=${count}` : './#/shared', 303)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method === 'POST' && request.url === new URL('./share-photo', self.location.href).href) {
    event.respondWith(takeShared(request))
    return
  }
  if (request.method !== 'GET') return
  // every page is the app: index.html of this version, whatever the hash route; other files from any version kept
  const navigate = request.mode === 'navigate'
  // ignoreVary: a module script asks with an Origin header, the precache did not, and a host may vary on it
  const hit = navigate
    ? caches.match('./', { cacheName, ignoreSearch: true, ignoreVary: true })
    : caches.match(request, { ignoreVary: true })
  event.respondWith(hit.then((response) => response ?? fetch(request)))
})
