/** Sends the photos the user shares and deletes them again, by the API of apps/intake. */
import type { SharedPhoto, SharedStore } from './store.ts'

/**
 * Why a photo was not sent, or what became of it meanwhile. It stays in the list, but for `gone`: somebody removed it.
 * `rights-to`: the server takes no photo for the name the user gave the rights to.
 * `deleting` and `lost`: a delete was asked for, and the server may still have the photo. `off`: sharing is switched off.
 */
export type Problem =
  | 'offline'
  | 'full'
  | 'daily-limit'
  | 'too-many'
  | 'failed'
  | 'rights-to'
  | 'gone'
  | 'off'
  | Extract<SharedPhoto['state'], 'deleting' | 'lost'>

interface Shared {
  /** Undefined until they are read. */
  photos: readonly SharedPhoto[] | undefined
  /** The ids a request is running for. */
  busy: ReadonlySet<string>
}

export interface Sharing {
  /** There is an address: without one the list can be read, but nothing sent or deleted. */
  connected: boolean
  /** Photos can be sent: not without an address, nor when sharing is switched off. */
  offers: boolean
  /** Keeps the photo with what deletes it, before anything is sent; rejects when the browser cannot store it. */
  add: (body: Blob, about: Pick<SharedPhoto, 'shots' | 'name' | 'isPublic'>) => Promise<string>
  /** Sends a photo the user said yes to; undefined when the server has it. */
  send: (id: string) => Promise<Problem | undefined>
  /** Deletes a photo here and on the server; it stays in the list until the server has deleted it. */
  remove: (id: string) => Promise<void>
  /** Reads the list and asks again for the deletes the server has not done yet; without one it asks nothing. */
  retryDeletes: () => Promise<void>
  now: () => Shared
  subscribe: (listener: () => void) => () => void
}

/** A photo of up to 4 MB takes a while on a range's connection, ms. */
const patience = 120_000

const problems: readonly string[] = ['full', 'daily-limit', 'too-many', 'rights-to'] satisfies Problem[]
const isProblem = (code: string): code is Problem => problems.includes(code)
const problemOf = (code: string): Problem => (isProblem(code) ? code : 'failed')

/** The code of a refusal; undefined when the server did as asked. */
async function refusal(response: Response): Promise<string | undefined> {
  if (response.ok) return undefined
  const answer: unknown = await response.json().catch(() => undefined)
  return typeof answer === 'object' && answer !== null && 'error' in answer ? String(answer.error) : 'failed'
}

/** Refusals that do not tell whether the photo was stored. */
const isUnsure = (code: string) => code === 'failed' || code === 'try-later'

const deleting = ({ body: _, ...photo }: SharedPhoto): SharedPhoto => ({ ...photo, state: 'deleting' })

/** The list as the screens show it, and which photos a request runs for. */
function sharedList(store: SharedStore) {
  let now: Shared = { photos: undefined, busy: new Set() }
  const listeners = new Set<() => void>()
  const tell = (next: Partial<Shared>) => {
    now = { ...now, ...next }
    for (const listener of listeners) listener()
  }
  const reload = async () => tell({ photos: await store.all() })
  return {
    now: () => now,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    reload,
    /** Runs `work` for a photo no other request runs for. */
    alone: async <T>(id: string, work: () => Promise<T>): Promise<T | undefined> => {
      if (now.busy.has(id)) return undefined
      tell({ busy: new Set([...now.busy, id]) })
      try {
        return await work()
      } finally {
        tell({ busy: new Set([...now.busy].filter((other) => other !== id)) })
        await reload()
      }
    },
  }
}

interface Server {
  /** Its address; undefined in a build without one. */
  url: string | undefined
  /** Runs the bot check; rejects when it cannot be loaded or passed. */
  token: () => Promise<string>
  /** False only when the device surely has no connection. */
  online: () => boolean
}

async function tokenOf({ url, token }: Server): Promise<string> {
  if (!url) throw new Error('This build has no upload address.')
  return token()
}

/** Asks the server for one photo; gives the code of a refusal. */
async function ask(
  { url }: Server,
  method: 'POST' | 'DELETE',
  photo: SharedPhoto,
  check: string,
): Promise<string | undefined> {
  return refusal(
    await fetch(new URL(`/photos/${photo.id}`, url), {
      method,
      headers: { Authorization: `Bearer ${photo.secret}`, 'Turnstile-Token': check },
      body: method === 'POST' ? (photo.body ?? null) : null,
      // the photo and its secret go to this address and no other
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(patience),
    }),
  )
}

/** What to tell of a photo after a try to send it: what the list holds then goes before the answer to the try. */
function outcome(photo: SharedPhoto | undefined, problem: Problem | undefined): Problem | undefined {
  if (!photo) return 'gone'
  if (photo.state === 'waiting') return problem
  return photo.state === 'sent' ? undefined : photo.state
}

/** Notes what the server answered to an upload. */
async function uploaded(store: SharedStore, id: string, refused: string | undefined): Promise<Problem | undefined> {
  if (refused === 'deleted') {
    await store.change(id, () => undefined)
    return undefined
  }
  if (refused !== undefined && refused !== 'id-taken') {
    if (!isUnsure(refused)) await store.change(id, (p) => ({ ...p, open: p.open - 1 }))
    return problemOf(refused)
  }
  // a delete another tab asked for meanwhile stands
  await store.change(id, ({ body, ...p }) => (p.state === 'waiting' ? { ...p, state: 'sent' } : { ...p, body }))
  return undefined
}

async function upload(store: SharedStore, server: Server, id: string): Promise<Problem | undefined> {
  // nothing leaves the device then, so the photo is surely not there
  if (!server.online()) return 'offline'
  const check = await tokenOf(server)
  const photo = await store.change(id, (p) => (p.state === 'waiting' ? { ...p, open: p.open + 1 } : p))
  // another tab sent or removed it
  if (photo?.state !== 'waiting') return undefined
  return uploaded(store, id, await ask(server, 'POST', photo, check))
}

const noAnswer = (error: unknown): Problem => {
  console.error(error)
  return 'offline'
}

async function erase(store: SharedStore, server: Server, photo: SharedPhoto): Promise<void> {
  const refused = await ask(server, 'DELETE', photo, await tokenOf(server))
  if (refused === undefined) await store.change(photo.id, () => undefined)
  // asked again only when the user wants it: each time costs a bot check
  else if (refused === 'not-found') await store.change(photo.id, (p) => ({ ...p, state: 'lost' }))
  // it stays in the list as not deleted, and is asked for again
  else console.error(`The server did not delete a photo: ${refused}`)
}

interface Options extends Server {
  store: SharedStore
  /** Sends nothing new; photos already shared can still be deleted. */
  off?: boolean
}

export function createSharing({ store, off = false, ...server }: Options): Sharing {
  const { now, subscribe, reload, alone } = sharedList(store)

  const retryDeletes = async () => {
    await reload()
    if (!server.url) return
    for (const photo of now().photos ?? []) {
      if (photo.state !== 'deleting') continue
      try {
        await alone(photo.id, () => erase(store, server, photo))
      } catch (error) {
        // no connection: the others would fail too
        console.error(error)
        return
      }
    }
  }

  const connected = server.url !== undefined
  const offers = connected && !off
  return {
    connected,
    offers,
    add: async (body, about) => {
      const [id, secret] = [crypto.randomUUID(), crypto.randomUUID()]
      const bytes = await body.arrayBuffer()
      await store.add({ ...about, id, secret, at: Date.now(), state: 'waiting', open: 0, body: bytes })
      await reload()
      return id
    },
    send: async (id) => {
      if (connected && !offers) return 'off'
      const problem = await alone(id, () => upload(store, server, id)).catch(noAnswer)
      return outcome(
        now().photos?.find((p) => p.id === id),
        problem,
      )
    },
    remove: async (id) => {
      if (now().busy.has(id)) return
      const photo = await store.change(id, (p) => (p.state === 'waiting' && p.open === 0 ? undefined : deleting(p)))
      await reload()
      if (photo) await alone(id, () => erase(store, server, photo)).catch((error: unknown) => console.error(error))
    },
    retryDeletes,
    now,
    subscribe,
  }
}
