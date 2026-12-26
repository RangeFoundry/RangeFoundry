// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createSharing, type Sharing } from '../src/sharing.ts'
import { sharedStore } from '../src/store.ts'

const url = 'https://intake.example'
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** Answers each request in turn; a string is the code of a refusal. */
const server = vi.fn<typeof fetch>()
const token = vi.fn<() => Promise<string>>()
const refuse = (status: number, error: string) => Response.json({ error }, { status })
const done = () => new Response(null, { status: 204 })
const offline = () => Promise.reject(new TypeError('Failed to fetch'))

let databases = 0
let sharing: Sharing
const online = vi.fn<() => boolean>()
const another = (off = false) => createSharing({ url, off, store: sharedStore(`test-${databases}`), token, online })

beforeEach(() => {
  databases += 1
  token.mockReset().mockResolvedValue('token')
  server.mockReset().mockImplementation(async () => done())
  vi.stubGlobal('fetch', server)
  online.mockReset().mockReturnValue(true)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  sharing = another()
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const names = async () => (await indexedDB.databases()).map((db) => db.name)
const states = () => sharing.now().photos?.map((p) => p.state)
const methods = () => server.mock.calls.map(([, init]) => init?.method)
const add = () => sharing.add(new Blob(['body']), { shots: 3, name: 'Zoë', isPublic: true })
const addSent = async () => {
  const id = await add()
  expect(await sharing.send(id)).toBeUndefined()
  server.mockClear()
  token.mockClear()
  return id
}

it('stores the photo with its secret first, and sends nothing and runs no bot check before send', async () => {
  const id = await add()
  expect(sharing.now().photos).toMatchObject([{ id, shots: 3, state: 'waiting', open: 0 }])
  // WebKit loses the file behind a stored Blob
  expect(sharing.now().photos?.[0]?.body).toBeInstanceOf(ArrayBuffer)
  await sharing.retryDeletes()
  expect(server).not.toHaveBeenCalled()
  expect(token).not.toHaveBeenCalled()
})

it('makes no database until there is a photo to keep', async () => {
  await sharing.retryDeletes()
  expect(states()).toEqual([])
  expect(await names()).not.toContain(`test-${databases}`)
  await add()
  expect(await names()).toContain(`test-${databases}`)
})

it('sends the photo to its address with its secret and the token, then keeps no copy of it', async () => {
  const id = await add()
  const secret = sharing.now().photos?.[0]?.secret
  expect([id, secret]).toEqual([expect.stringMatching(uuid), expect.stringMatching(uuid)])
  expect(await sharing.send(id)).toBeUndefined()
  const [address, init] = server.mock.calls[0] ?? []
  expect(address).toEqual(new URL(`${url}/photos/${id}`))
  expect(init).toMatchObject({
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: `Bearer ${secret}`, 'Turnstile-Token': 'token' },
  })
  expect(await new Response(init?.body ?? null).text()).toBe('body')
  expect(sharing.now().photos).toEqual([
    { id, secret, at: expect.any(Number), shots: 3, name: 'Zoë', isPublic: true, state: 'sent', open: 1 },
  ])
})

it('sends the same id and secret again after a try without an answer; a taken id has arrived', async () => {
  const id = await add()
  server.mockImplementationOnce(offline)
  expect(await sharing.send(id)).toBe('offline')
  expect(states()).toEqual(['waiting'])
  server.mockResolvedValueOnce(refuse(409, 'id-taken'))
  expect(await sharing.send(id)).toBeUndefined()
  expect(states()).toEqual(['sent'])
  const [first, second] = server.mock.calls.map(([address, init]) => [address, init?.headers])
  expect(second).toEqual(first)
})

it.each([
  [503, 'full', 'full'],
  [429, 'daily-limit', 'daily-limit'],
  [429, 'too-many', 'too-many'],
  [403, 'bot-check', 'failed'],
  [403, 'rights-to', 'rights-to'],
])('keeps a photo the server refuses with %i %s', async (status, code, problem) => {
  const id = await add()
  server.mockResolvedValueOnce(refuse(status, code))
  expect(await sharing.send(id)).toBe(problem)
  expect(sharing.now().photos).toMatchObject([{ state: 'waiting', open: 0, body: expect.any(ArrayBuffer) }])
})

it.each([
  ['no answer', offline],
  ['an error of the server', async () => refuse(503, 'try-later')],
  ['an answer that is not the server’s', async () => new Response('<h1>', { status: 502 })],
])('remembers that the photo may have arrived after %s, also when a later try is refused', async (_, answer) => {
  const id = await add()
  server.mockImplementationOnce(answer)
  await sharing.send(id)
  expect(sharing.now().photos).toMatchObject([{ state: 'waiting', open: 1 }])
  server.mockResolvedValueOnce(refuse(503, 'full'))
  expect(await sharing.send(id)).toBe('full')
  expect(sharing.now().photos).toMatchObject([{ state: 'waiting', open: 1 }])
  server.mockClear()
  await sharing.remove(id)
  expect(methods()).toEqual(['DELETE'])
})

it('knows that a photo did not arrive when the device is offline', async () => {
  online.mockReturnValue(false)
  const id = await add()
  expect(await sharing.send(id)).toBe('offline')
  expect(sharing.now().photos).toMatchObject([{ state: 'waiting', open: 0 }])
  expect([server.mock.calls, token.mock.calls]).toEqual([[], []])
})

it('does not call a photo sent that another tab removed or the server had deleted', async () => {
  const removed = await add()
  token.mockImplementationOnce(async () => {
    await another().remove(removed)
    return 'token'
  })
  expect(await sharing.send(removed)).toBe('gone')
  expect(server).not.toHaveBeenCalled()
  const deleted = await add()
  server.mockResolvedValueOnce(refuse(410, 'deleted'))
  expect(await sharing.send(deleted)).toBe('gone')
  expect(states()).toEqual([])
})

it('stops asking for a delete of a photo the server does not know, until the user asks again', async () => {
  const id = await addSent()
  server.mockResolvedValueOnce(refuse(404, 'not-found'))
  await sharing.remove(id)
  expect(states()).toEqual(['lost'])
  server.mockClear()
  token.mockClear()
  await sharing.retryDeletes()
  await another().retryDeletes()
  expect([server.mock.calls, token.mock.calls]).toEqual([[], []])
  await sharing.remove(id)
  expect(states()).toEqual([])
})

it('without an address still lists the photos, asks nothing and keeps what it cannot delete', async () => {
  const id = await addSent()
  const never = await add()
  sharing = createSharing({ url: undefined, store: sharedStore(`test-${databases}`), token, online })
  await sharing.retryDeletes()
  expect(sharing.connected).toBe(false)
  expect(states()?.toSorted()).toEqual(['sent', 'waiting'])
  await sharing.remove(never)
  await sharing.remove(id)
  await sharing.retryDeletes()
  expect(states()).toEqual(['deleting'])
  expect([server.mock.calls, token.mock.calls]).toEqual([[], []])
})

it('removes a photo never sent without a request, but asks the server when an upload had begun', async () => {
  const never = await add()
  token.mockRejectedValueOnce(new Error('no script'))
  expect(await sharing.send(never)).toBe('offline')
  await sharing.remove(never)
  expect(server).not.toHaveBeenCalled()
  const begun = await add()
  server.mockImplementationOnce(offline)
  await sharing.send(begun)
  await sharing.remove(begun)
  expect(methods()).toEqual(['POST', 'DELETE'])
  expect(states()).toEqual([])
})

it('keeps a delete the server refuses, also after a restart, and asks again', async () => {
  const id = await addSent()
  server.mockResolvedValueOnce(refuse(429, 'daily-limit'))
  await sharing.remove(id)
  expect(states()).toEqual(['deleting'])
  sharing = another()
  await sharing.retryDeletes()
  expect(states()).toEqual([])
  expect(methods()).toEqual(['DELETE', 'DELETE'])
})

it('queues a delete without a connection, and stops asking while there is none', async () => {
  const ids = [await addSent(), await addSent()]
  server.mockImplementation(offline)
  for (const id of ids) await sharing.remove(id)
  expect(states()).toEqual(['deleting', 'deleting'])
  server.mockClear()
  await sharing.retryDeletes()
  expect(server).toHaveBeenCalledTimes(1)
  server.mockImplementation(async () => done())
  await sharing.retryDeletes()
  expect(states()).toEqual([])
})

it('goes on with the other deletes after a refused one', async () => {
  const ids = [await addSent(), await addSent()]
  server.mockImplementation(offline)
  for (const id of ids) await sharing.remove(id)
  server.mockReset().mockResolvedValueOnce(refuse(429, 'daily-limit')).mockResolvedValueOnce(done())
  await sharing.retryDeletes()
  expect(states()).toEqual(['deleting'])
})

it('switched off sends no photo that waits, and still deletes and removes', async () => {
  const sent = await addSent()
  const waiting = await add()
  expect(sharing.offers).toBe(true)
  sharing = another(true)
  await sharing.retryDeletes()
  expect([sharing.connected, sharing.offers]).toEqual([true, false])
  expect(await sharing.send(waiting)).toBe('off')
  expect(sharing.now().photos).toContainEqual(expect.objectContaining({ id: waiting, state: 'waiting', open: 0 }))
  expect([server.mock.calls, token.mock.calls]).toEqual([[], []])
  await sharing.remove(waiting)
  expect(server).not.toHaveBeenCalled()
  await sharing.remove(sent)
  expect(methods()).toEqual(['DELETE'])
  expect(states()).toEqual([])
})

it.each([
  ['found no connection', offline, 'deleting'],
  ['did not reach the photo', async () => refuse(404, 'not-found'), 'lost'],
])('tells of a delete from another tab that %s, when the upload ends after it', async (_, answer, state) => {
  const id = await add()
  const tab = another()
  server.mockImplementationOnce(async () => {
    server.mockImplementationOnce(answer)
    await tab.remove(id)
    return new Response(null, { status: 201 })
  })
  expect(await sharing.send(id)).toBe(state)
  expect(states()).toEqual([state])
})
