import { randomUUID } from 'node:crypto'
import { connect } from 'node:net'
import type { Miniflare } from 'miniflare'
import sharp from 'sharp'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { body, headers, marks, origin, photo, startWorker, type Upload } from './worker.ts'

const maxPhoto = 4 * 1024 * 1024
const png = await sharp(photo).png().toBuffer()

let worker: Miniflare
let bucket: Awaited<ReturnType<Miniflare['getR2Bucket']>>

beforeAll(async () => {
  worker = startWorker()
  bucket = await worker.getR2Bucket('BUCKET')
})
afterAll(() => worker.dispose())

const allKeys = async () => (await bucket.list()).objects.map((o) => o.key)
/** The keys without the daily counts. */
const keys = async () => (await allKeys()).filter((key) => !key.startsWith('senders/'))
const read = async (key: string) => Buffer.from((await (await bucket.get(key))?.arrayBuffer()) ?? [])

beforeEach(async () => {
  // one listing holds at most 1000
  for (let stored = await allKeys(); stored.length > 0; stored = await allKeys()) await bucket.delete(stored)
})

type Changes = Record<string, string | undefined>

const post = (upload: Upload = {}, changes: Changes = {}, id: string = randomUUID()) =>
  worker.dispatchFetch(`${origin}/photos/${id}`, { method: 'POST', headers: headers(changes), body: body(upload) })

const erase = (id: string, changes: Changes = {}) =>
  worker.dispatchFetch(`${origin}/photos/${id}`, { method: 'DELETE', headers: headers(changes) })

const preflight = (from: string) =>
  worker.dispatchFetch(`${origin}/photos/${randomUUID()}`, { method: 'OPTIONS', headers: { Origin: from } })

const told = async (answer: Awaited<ReturnType<typeof post>>) => [answer.status, await answer.json()]
const refused = (status: number, error: string) => [status, { error }]

/** Stores a photo and gives what deletes it. */
async function sent() {
  const id = randomUUID()
  const Authorization = `Bearer ${randomUUID()}`
  expect((await post({}, { Authorization }, id)).status).toBe(201)
  return { id, Authorization }
}

/** Sends a head and a body as they are, so the two can disagree, and gives the answer as text. */
async function raw(head: Record<string, string>, bytes: Uint8Array): Promise<string> {
  const { hostname, port } = await worker.ready
  const lines = Object.entries({ Host: 'shotbook.example', Connection: 'close', ...head }).map((h) => h.join(': '))
  const socket = connect(Number(port), hostname)
  socket.write(`POST /photos/${randomUUID()} HTTP/1.1\r\n${lines.join('\r\n')}\r\n\r\n`)
  socket.write(bytes)
  let answer = ''
  for await (const chunk of socket) {
    answer += String(chunk)
    if (answer.includes('"}')) break
  }
  return answer
}

/** The photo, filled up with comments to `size` bytes. */
function photoOf(size: number): Buffer {
  const filler = size - photo.length
  // a segment holds at most 65535 bytes
  const segments = Array.from({ length: Math.ceil(filler / 65_000) }, (_, i) => {
    const segment = Buffer.alloc(Math.min(65_000, filler - i * 65_000))
    segment.writeUInt16BE(0xfffe)
    segment.writeUInt16BE(segment.length - 2, 2)
    return segment
  })
  return Buffer.concat([photo.subarray(0, 2), ...segments, photo.subarray(2)])
}

describe('upload', () => {
  it('stores the photo, the marks and a hash of the delete secret', async () => {
    const [id, secret] = [randomUUID(), randomUUID()]
    expect((await post({}, { Authorization: `Bearer ${secret}` }, id)).status).toBe(201)
    expect(await keys()).toEqual([`ids/${id}`, `inbox/${id}/marks.json`, `inbox/${id}/photo.jpg`])
    const { receivedAt, ...stored } = JSON.parse(String(await read(`inbox/${id}/marks.json`)))
    expect(stored).toEqual(marks)
    expect(new Date(receivedAt).toISOString()).toBe(receivedAt)
    expect(Math.abs(Date.now() - Date.parse(receivedAt))).toBeLessThan(60_000)
    expect((await read(`inbox/${id}/photo.jpg`)).equals(photo)).toBe(true)
    const claim = await read(`ids/${id}`)
    expect(claim).toHaveLength(32)
    expect(claim.includes(secret)).toBe(false)
  })

  it('stores a photo without its EXIF data', async () => {
    const id = randomUUID()
    const withExif = await sharp(photo)
      .withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitude: '51/1 30/1 0/1' } })
      .toBuffer()
    expect(withExif.includes('SecretCam')).toBe(true)
    expect((await post({ photo: withExif }, {}, id)).status).toBe(201)
    const stored = await read(`inbox/${id}/photo.jpg`)
    expect(stored.includes('SecretCam')).toBe(false)
    expect(await sharp(stored).metadata()).toMatchObject({ format: 'jpeg', width: 200, height: 100 })
  })

  it('never overwrites an id, not even at the same moment', async () => {
    const id = randomUUID()
    const answers = await Promise.all([1, 2, 3].map(() => post({}, {}, id)))
    expect(answers.map((a) => a.status).toSorted((a, b) => a - b)).toEqual([201, 409, 409])
    expect(await told(await post({}, {}, id))).toEqual(refused(409, 'id-taken'))
  })
})

describe('second try', () => {
  it('finishes a try that broke off, for its own sender only', async () => {
    const { id, Authorization } = await sent()
    // as a Worker leaves it that stopped between its writes
    const claim = await read(`ids/${id}`)
    await bucket.put(`ids/${id}`, claim)
    await bucket.delete(`inbox/${id}/photo.jpg`)
    expect(await told(await post({}, {}, id))).toEqual(refused(409, 'id-taken'))
    expect(await keys()).not.toContain(`inbox/${id}/photo.jpg`)
    expect((await post({}, { Authorization }, id)).status).toBe(201)
    expect((await read(`inbox/${id}/photo.jpg`)).equals(photo)).toBe(true)
  })

  it('takes a stored photo no second time, also after the owner has moved it away', async () => {
    const { id, Authorization } = await sent()
    await bucket.delete([`inbox/${id}/marks.json`, `inbox/${id}/photo.jpg`])
    expect(await told(await post({}, { Authorization }, id))).toEqual(refused(409, 'id-taken'))
    expect(await keys()).toEqual([`ids/${id}`])
  })

  it.each([undefined, 'Bearer ', 'Bearer short', `Basic ${randomUUID()}`, randomUUID()])(
    'refuses the secret %s',
    async (value) => {
      expect(await told(await post({}, { Authorization: value }))).toEqual(refused(400, 'bad-id'))
    },
  )
})

describe('id', () => {
  it.each([
    '',
    'x',
    '..%2Fids%2Fx',
    `${randomUUID()}/marks.json`,
    `${randomUUID()}%0A`,
    `${randomUUID()}%2F..%2Fx`,
    randomUUID().toUpperCase(),
    '00000000-0000-1000-8000-000000000000',
  ])('refuses "%s"', async (id) => {
    expect(await told(await post({}, {}, id))).toEqual(refused(400, 'bad-id'))
    expect(await told(await erase(id))).toEqual(refused(400, 'bad-id'))
    expect(await keys()).toEqual([])
  })
})

const spot = { x_px: 1, y_px: 1 }
const outlined = (length: number) => ({
  marks: { ...marks, regions: [{ outline: Array.from({ length }, () => spot), holes: 2 }] },
})

const beside = { x_px: 1, y_px: 101 }
const badMarks: [string, Upload['marks']][] = [
  ['nothing', ''],
  ['no JSON', '{'],
  ['another version', { ...marks, version: 2 }],
  ['a field it does not know', { ...marks, distanceM: 100 }],
  ['an unknown field in a shot', { ...marks, shots: [{ x_px: 1, y_px: 1, note: 'x' }] }],
  ['nobody who gets the rights', { ...marks, rightsTo: undefined }],
  ['no shots', { ...marks, shots: [] }],
  ['a shot beside the photo', { ...marks, shots: [{ x_px: 201, y_px: 1 }] }],
  ['a region beside the photo', { ...marks, regions: [{ outline: [beside, beside, beside], holes: 1 }] }],
  ['text as a number', { ...marks, caliberMm: '7.82' }],
  ['markup as target', { ...marks, target: '<img src=x>' }],
  ['markup as app version', { ...marks, appVersion: '<b>' }],
  ['no consent version', { ...marks, consentVersion: undefined }],
  ['no word on the rights', { ...marks, ownPhoto: undefined }],
  ['no rights', { ...marks, ownPhoto: false }],
  ['a name over the limit', { ...marks, submittedBy: 'a'.repeat(61) }],
  ['a line break in the name', { ...marks, submittedBy: 'a\nb' }],
  ['a time of its own', { ...marks, receivedAt: '2026-01-01T00:00:00.000Z' }],
]

it('takes the name that gets the rights in either form of its letters, and keeps it as sent', async () => {
  const name = 'Jörg Beispiel'
  const other = startWorker({}, origin, name.normalize('NFC'))
  try {
    const rightsTo = name.normalize('NFD')
    const id = randomUUID()
    const request = { method: 'POST', headers: headers(), body: body({ marks: { ...marks, rightsTo } }) }
    expect((await other.dispatchFetch(`${origin}/photos/${id}`, request)).status).toBe(201)
    const stored = await (await other.getR2Bucket('BUCKET')).get(`inbox/${id}/marks.json`)
    expect(JSON.parse((await stored?.text()) ?? '')).toMatchObject({ rightsTo })
  } finally {
    await other.dispose()
  }
})

describe('content', () => {
  it.each(badMarks)('refuses marks with %s', async (_, bad) => {
    expect(await told(await post({ marks: bad }))).toEqual(refused(400, 'bad-marks'))
    expect(await keys()).toEqual([])
  })

  it.each(['Max Beispiel', 'erika beispiel', 'Erika Beispiel '])(
    'refuses the rights given to "%s"',
    async (rightsTo) => {
      expect(await told(await post({ marks: { ...marks, rightsTo } }))).toEqual(refused(403, 'rights-to'))
      expect(await keys()).toEqual([])
    },
  )

  it.each<[string, string, number, () => object]>([
    ['300 shots', 'shots', 300, () => spot],
    ['300 proposals', 'proposals', 300, () => ({ ...spot, diameter_px: 8, confidence: 0.5 })],
    ['300 unsure marks', 'unsure', 300, () => spot],
    ['20 regions', 'regions', 20, () => ({ outline: [spot, spot, spot], holes: 2 })],
  ])('takes %s and no more', async (_, list, most, entry) => {
    const filled = (length: number) => ({ marks: { ...marks, [list]: Array.from({ length }, entry) } })
    expect((await post(filled(most))).status).toBe(201)
    expect(await told(await post(filled(most + 1)))).toEqual(refused(400, 'bad-marks'))
  })

  it('takes 50 points of a region and no more', async () => {
    expect((await post(outlined(50))).status).toBe(201)
    expect(await told(await post(outlined(51)))).toEqual(refused(400, 'bad-marks'))
  })

  it.each([
    ['a PNG', png],
    ['no photo', new Uint8Array()],
    ['half a photo', photo.subarray(0, photo.length / 2)],
  ])('refuses %s', async (_, file) => {
    expect(await told(await post({ photo: file }))).toEqual(refused(415, 'not-jpeg'))
    expect(await keys()).toEqual([])
  })

  it('refuses a photo of another size than the marks say', async () => {
    const image = { width: 200, height: 101 }
    expect(await told(await post({ marks: { ...marks, image } }))).toEqual(refused(400, 'size-mismatch'))
  })
})

describe('size', () => {
  it('takes a photo of exactly 4 MB and refuses one byte more', async () => {
    expect((await post({ photo: photoOf(maxPhoto) })).status).toBe(201)
    expect(await told(await post({ photo: photoOf(maxPhoto + 1) }))).toEqual(refused(413, 'too-large'))
  })

  it('takes marks of exactly 64 KB and refuses one byte more', async () => {
    const json = JSON.stringify(marks)
    const full = json + ' '.repeat(64 * 1024 - Buffer.byteLength(json))
    expect(Buffer.byteLength(full)).toBe(64 * 1024)
    expect((await post({ marks: full })).status).toBe(201)
    expect(await told(await post({ marks: `${full} ` }))).toEqual(refused(413, 'too-large'))
  })

  it.each([
    ['declared too large, before it is read', { 'Content-Length': '5000000' }, 'x', [413, 'too-large']],
    ['without a declared size', { 'Transfer-Encoding': 'chunked' }, '1\r\nx\r\n0\r\n\r\n', [411, 'no-size']],
    ['of no bytes', { 'Content-Length': '0' }, '', [411, 'no-size']],
    ['without a newline', { 'Content-Length': '2' }, '{}', [400, 'bad-body']],
  ])('refuses a body %s', async (_, head, bytes, [status, code]) => {
    const answer = await raw(headers(head), Buffer.from(bytes))
    expect(answer).toMatch(new RegExp(`^HTTP/1.1 ${status} `))
    expect(answer).toContain(`{"error":"${code}"}`)
  })
})

describe('origin', () => {
  it.each([
    undefined,
    'null',
    'https://evil.example',
    'http://shotbook.example',
    'https://shotbook.example.evil.example',
  ])('refuses %s', async (value) => {
    for (const answer of [await post({}, { Origin: value }), await erase(randomUUID(), { Origin: value })]) {
      expect(answer.headers.get('Access-Control-Allow-Origin')).toBeNull()
      expect(await told(answer)).toEqual(refused(403, 'origin'))
    }
    expect(await keys()).toEqual([])
  })

  it('answers a preflight for the app only', async () => {
    const answer = await preflight(origin)
    expect(answer.status).toBe(204)
    expect(Object.fromEntries(answer.headers)).toMatchObject({
      'access-control-allow-origin': origin,
      'access-control-allow-methods': 'POST, DELETE',
      'access-control-allow-headers': 'Authorization, Turnstile-Token',
      vary: 'Origin',
    })
    expect((await preflight('https://evil.example')).status).toBe(403)
  })

  it('lets the app read a refusal', async () => {
    expect((await erase(randomUUID())).headers.get('Access-Control-Allow-Origin')).toBe(origin)
  })
})

describe('sender', () => {
  it.each([
    ['no token', undefined, 403, 'bot-check'],
    ['a used token', 'used', 403, 'bot-check'],
    ['a token of another site', 'elsewhere', 403, 'bot-check'],
    ['a token without a site', 'nameless', 403, 'bot-check'],
    ['a token too long', 'x'.repeat(2049), 403, 'bot-check'],
    ['no answer from the check', 'down', 503, 'try-later'],
    ['an error of the check', 'broken', 503, 'try-later'],
  ])('refuses %s', async (_, token, status, code) => {
    const { id, Authorization } = await sent()
    const before = await keys()
    expect(await told(await post({}, { 'Turnstile-Token': token }))).toEqual(refused(status, code))
    expect(await told(await erase(id, { Authorization, 'Turnstile-Token': token }))).toEqual(refused(status, code))
    expect(await keys()).toEqual(before)
  })

  it.each([
    ['one address', () => '203.0.113.7'],
    ['one IPv6 network', (i: number) => `2001:db8:0:7::${i}`],
  ])('takes 5 uploads a minute from %s', async (_, ip) => {
    const statuses = []
    // the limit counts whole minutes, so a new one may begin on the way
    for (let i = 0; i < 12; i++) statuses.push((await post({}, { 'CF-Connecting-IP': ip(i) })).status)
    expect(statuses.slice(0, 5)).toEqual([201, 201, 201, 201, 201])
    expect(statuses.filter((s) => s === 201).length).toBeLessThanOrEqual(10)
    expect(statuses).toContain(429)
    // deletes count apart
    expect((await erase(randomUUID(), { 'CF-Connecting-IP': ip(0) })).status).toBe(204)
  })
})

describe('room', () => {
  it('takes 50 uploads a day from one network, and still its deletes', async () => {
    const mine = { 'CF-Connecting-IP': '203.0.113.50' }
    const { id, Authorization } = await sent()
    await bucket.delete(await allKeys().then((all) => all.filter((key) => key.startsWith('senders/'))))
    expect((await post({}, mine)).status).toBe(201)
    const [count = '', ...others] = (await allKeys()).filter((key) => key.startsWith('senders/'))
    expect(others).toEqual([])
    expect(count).toMatch(/^senders\/\d{4}-\d\d-\d\d\/[0-9a-f]{64}$/)
    expect(String(await read(count))).toBe('1')
    await bucket.put(count, '49')
    expect((await post({}, mine)).status).toBe(201)
    expect(await told(await post({}, mine))).toEqual(refused(429, 'daily-limit'))
    expect((await post()).status).toBe(201)
    expect((await erase(id, { Authorization, ...mine })).status).toBe(204)
  })

  it('counts a delete of an unknown id as an upload, and writes nothing over the limit', async () => {
    const mine = { 'CF-Connecting-IP': '203.0.113.52' }
    const Authorization = `Bearer ${randomUUID()}`
    const [known, unknown] = [randomUUID(), randomUUID()]
    expect((await erase(known, { Authorization, ...mine })).status).toBe(204)
    const [count = ''] = (await allKeys()).filter((key) => key.startsWith('senders/'))
    expect(String(await read(count))).toBe('1')
    await bucket.put(count, '50')
    const before = await allKeys()
    expect(await told(await erase(unknown, { Authorization, ...mine }))).toEqual(refused(429, 'daily-limit'))
    expect(await allKeys()).toEqual(before)
    // a known id can still be deleted, also again
    expect((await erase(known, { Authorization, ...mine })).status).toBe(204)
    expect(String(await read(count))).toBe('50')
  })

  it('counts each of several uploads at the same moment', async () => {
    const mine = { 'CF-Connecting-IP': '203.0.113.51' }
    const answers = await Promise.all([1, 2, 3, 4].map(() => post({}, mine)))
    const taken = answers.filter((a) => a.status === 201).length
    expect(taken).toBeGreaterThan(0)
    expect(answers.filter((a) => a.status === 429)).toHaveLength(4 - taken)
    const [count = ''] = (await allKeys()).filter((key) => key.startsWith('senders/'))
    expect(String(await read(count))).toBe(String(taken))
  })

  it('refuses a photo when the inbox lists 1000 files', async () => {
    // 37 at a time: each write takes a connection
    for (let i = 0; i < 27; i++) {
      await Promise.all(Array.from({ length: 37 }, (_, j) => bucket.put(`inbox/${i}-${j}`, 'x')))
    }
    expect((await post()).status).toBe(201)
    expect(await told(await post())).toEqual(refused(503, 'full'))
    // the 1000 writes take over 3 s on a shared runner
  }, 30_000)
})

describe('delete', () => {
  it('removes both files at once and leaves a marker, as often as asked', async () => {
    const { id, Authorization } = await sent()
    const other = (await sent()).id
    const left = [`deleted/${id}`, `ids/${id}`, `ids/${other}`]
    for (const _ of [1, 2]) {
      expect((await erase(id, { Authorization })).status).toBe(204)
      expect((await keys()).toSorted()).toEqual(
        [...left, `inbox/${other}/marks.json`, `inbox/${other}/photo.jpg`].toSorted(),
      )
    }
  })

  it('leaves the marker for a photo the owner has moved away', async () => {
    const { id, Authorization } = await sent()
    await bucket.delete([`inbox/${id}/marks.json`, `inbox/${id}/photo.jpg`])
    expect((await erase(id, { Authorization })).status).toBe(204)
    expect(await keys()).toContain(`deleted/${id}`)
  })

  it('refuses a photo whose delete came first', async () => {
    const id = randomUUID()
    const Authorization = `Bearer ${randomUUID()}`
    expect((await erase(id, { Authorization })).status).toBe(204)
    expect(await told(await post({}, { Authorization }, id))).toEqual(refused(410, 'deleted'))
    expect(await keys()).toEqual([`deleted/${id}`, `ids/${id}`])
  })

  it('refuses a wrong or missing secret, and changes nothing', async () => {
    const { id } = await sent()
    const before = await keys()
    expect(await told(await erase(id))).toEqual(refused(404, 'not-found'))
    expect(await told(await erase(id, { Authorization: undefined }))).toEqual(refused(400, 'bad-id'))
    expect(await keys()).toEqual(before)
  })

  it('does not take a deleted id again', async () => {
    const { id, Authorization } = await sent()
    await erase(id, { Authorization })
    expect(await told(await post({}, { Authorization }, id))).toEqual(refused(410, 'deleted'))
  })
})

it.each([
  ['GET', '/photos'],
  ['GET', `/photos/${randomUUID()}`],
  ['PUT', `/photos/${randomUUID()}`],
  ['DELETE', '/photos'],
  ['POST', '/photos'],
  ['POST', '/'],
])('has no %s %s', async (method, path) => {
  const answer = await worker.dispatchFetch(origin + path, { method, headers: headers() })
  expect(await told(answer)).toEqual(refused(404, 'not-found'))
})

it('tells nothing about a failure on the server', async () => {
  const broken = startWorker({ r2Buckets: {} })
  const answer = await broken.dispatchFetch(`${origin}/photos/${randomUUID()}`, {
    method: 'DELETE',
    headers: headers(),
  })
  expect(await told(answer)).toEqual(refused(500, 'try-later'))
  await broken.dispose()
})
