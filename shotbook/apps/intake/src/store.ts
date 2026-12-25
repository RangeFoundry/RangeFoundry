import { Refusal } from './refusal.ts'

/** Files in the inbox, two per photo, at which it takes no more. At most 1000: one listing returns no more. */
const inboxFull = 1000
/** New ids a day from one network: a tenth of the inbox, so that no sender fills it alone. */
const dailyIds = 50

const claim = (id: string) => `ids/${id}`
const marker = (id: string) => `deleted/${id}`
const files = (id: string): [string, string] => [`inbox/${id}/photo.jpg`, `inbox/${id}/marks.json`]
const digest = (text: string) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
const createOnly = () => new Headers({ 'If-None-Match': '*' })

/** Refuses while the inbox is full. Uploads at the same moment can pass the limit by a few files. */
export async function checkRoom(bucket: R2Bucket): Promise<void> {
  const { objects, truncated } = await bucket.list({ prefix: 'inbox/', limit: inboxFull })
  if (truncated || objects.length >= inboxFull) throw new Refusal(503, 'full')
}

/**
 * Counts an upload of `network` today (UTC), or a delete of an unknown id, and refuses one over the daily limit. The
 * key holds a hash with the server's `secret` that changes each day, so the bucket tells neither the address nor whose
 * photo it was.
 */
export async function countSender(bucket: R2Bucket, network: string, secret: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10)
  const hash = Array.from(new Uint8Array(await digest(`${secret} ${day} ${network}`)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  const key = `senders/${day}/${hash}`
  const held = await bucket.get(key)
  const count = held ? Number(await held.text()) : 0
  if (count >= dailyIds) throw new Refusal(429, 'daily-limit')
  const counted = await bucket.put(key, String(count + 1), {
    onlyIf: held ? { etagMatches: held.etag } : createOnly(),
  })
  // another one of this network was counted meanwhile: a later try counts right
  if (!counted) throw new Refusal(429, 'too-many')
}

/**
 * The claim on `id`, made now when there is none; undefined when another secret holds it. It outlives the files, which
 * the owner moves away, so an id is never used twice and can be deleted later.
 */
async function claimFor(bucket: R2Bucket, id: string, hash: ArrayBuffer): Promise<R2Object | undefined> {
  const made = await bucket.put(claim(id), hash, { onlyIf: createOnly() })
  if (made) return made
  const held = await bucket.get(claim(id))
  return held && crypto.subtle.timingSafeEqual(await held.arrayBuffer(), hash) ? held : undefined
}

/** Stores a photo and its marks under `id`; `secret` then deletes them, or sends them again after a try that broke off. */
export async function store(
  bucket: R2Bucket,
  { id, secret, photo, marks }: { id: string; secret: string; photo: Blob; marks: string },
): Promise<void> {
  const hash = await digest(secret)
  const held = await claimFor(bucket, id, hash)
  if (!held) throw new Refusal(409, 'id-taken')
  if (await bucket.head(marker(id))) throw new Refusal(410, 'deleted')
  if (held.customMetadata?.['stored']) throw new Refusal(409, 'id-taken')
  const [photoKey, marksKey] = files(id)
  // the photo last: a try that breaks off leaves no photo behind
  await bucket.put(marksKey, marks, { httpMetadata: { contentType: 'application/json' } })
  await bucket.put(photoKey, photo, { httpMetadata: { contentType: 'image/jpeg' } })
  // a delete that came while the files were written found nothing to remove
  if (await bucket.head(marker(id))) {
    await bucket.delete([photoKey, marksKey])
    throw new Refusal(410, 'deleted')
  }
  await bucket.put(claim(id), hash, { customMetadata: { stored: 'yes' } })
}

/**
 * Deletes a photo and its marks and leaves a marker, by which the owner removes a copy already moved away. An unknown
 * id gets its claim and marker too, as its upload may still be on the way and is then refused; `countNew` runs before
 * and refuses a sender of too many.
 */
export async function remove(
  bucket: R2Bucket,
  { id, secret, countNew }: { id: string; secret: string; countNew: () => Promise<void> },
): Promise<void> {
  if (!(await bucket.head(claim(id)))) await countNew()
  if (!(await claimFor(bucket, id, await digest(secret)))) throw new Refusal(404, 'not-found')
  // the marker first: an upload still writing its files looks for it afterwards
  await bucket.put(marker(id), '')
  await bucket.delete(files(id))
}
