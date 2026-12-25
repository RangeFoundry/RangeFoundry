import { randomInt, randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { convertV4MiniflareOptions, Miniflare, Response as WorkerResponse } from 'miniflare'
import sharp from 'sharp'
import { unstable_getMiniflareWorkerOptions as workerOptions } from 'wrangler'

export const origin = 'https://shotbook.example'
const secret = 'test-secret'
const rightsTo = 'Erika Beispiel'

const path = (name: string) => join(import.meta.dirname, '..', name)

/** What the bot check answers for each token; it knows no other. */
const verdicts: Record<string, () => WorkerResponse> = {
  good: () => WorkerResponse.json({ success: true, hostname: 'shotbook.example' }),
  used: () =>
    WorkerResponse.json({ success: false, hostname: 'shotbook.example', 'error-codes': ['timeout-or-duplicate'] }),
  elsewhere: () => WorkerResponse.json({ success: true, hostname: 'evil.example' }),
  nameless: () => WorkerResponse.json({ success: true }),
  broken: () => WorkerResponse.json({ success: false, 'error-codes': ['internal-error'] }, { status: 500 }),
  down: () => new WorkerResponse('<h1>secret detail</h1>', { status: 502 }),
}

/** The built Worker with the bindings of `wrangler.jsonc`, a storage in memory and a stand-in for the bot check; `changes` replaces bindings, `origins` those the app is served from, `takesFor` who gets the rights. */
export function startWorker(
  changes: { r2Buckets?: Record<string, never> } = {},
  origins = `${origin}  https://other.example `,
  takesFor = rightsTo,
): Miniflare {
  const { modulesRules: _, ...options } = workerOptions(path('wrangler.jsonc')).workerOptions
  const converted = convertV4MiniflareOptions({
    ...options,
    ...changes,
    modules: true,
    scriptPath: path('dist/index.js'),
    // in full, as a developer's own .dev.vars would change them
    bindings: {
      ALLOWED_ORIGINS: origins,
      TURNSTILE_HOSTNAMES: 'shotbook.example ',
      RIGHTS_TO: takesFor,
      TURNSTILE_SECRET: secret,
    },
    outboundService: async (request) => {
      const asked = new URLSearchParams(await request.text())
      const known = request.url === 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
      const verdict = verdicts[asked.get('response') ?? '']
      if (!known || !verdict || asked.get('secret') !== secret) return new WorkerResponse(null, { status: 500 })
      return verdict()
    },
  })
  return new Miniflare(converted)
}

const photoSize = { width: 200, height: 100 }

export const photo: Buffer = await sharp({ create: { ...photoSize, channels: 3, background: '#a08060' } })
  .jpeg()
  .toBuffer()

export const marks = {
  version: 1,
  appVersion: '0.1.0',
  image: photoSize,
  shots: [{ x_px: 10.5, y_px: 20, diameter_px: 8 }],
  proposals: [{ x_px: 11, y_px: 21, diameter_px: 8, confidence: 0.9 }],
  unsure: [{ x_px: 200, y_px: 100 }],
  regions: [
    {
      outline: [
        { x_px: 0, y_px: 0 },
        { x_px: 9, y_px: 0 },
        { x_px: 0, y_px: 9 },
      ],
      holes: 3,
    },
  ],
  corrections: { added: 1, moved: 0, deleted: 2 },
  caliberMm: 7.82,
  target: 'fftir-810-200m-précision',
  allMarked: false,
  ownPhoto: true,
  publicOk: false,
  submittedBy: 'Zoë <b>',
  rightsTo,
  consentVersion: 1,
  consentLanguage: 'en',
}

/** A new sender for each request, so that only the rate limit's own tests meet it. */
const anyIp = () => `198.51.${randomInt(256)}.${randomInt(256)}`

/** Headers of a request the Worker accepts; undefined in `changes` leaves one out. */
export function headers(changes: Record<string, string | undefined> = {}): Record<string, string> {
  const all = {
    Origin: origin,
    Authorization: `Bearer ${randomUUID()}`,
    'Turnstile-Token': 'good',
    'CF-Connecting-IP': anyIp(),
    ...changes,
  }
  return Object.fromEntries(Object.entries(all).filter((entry): entry is [string, string] => entry[1] !== undefined))
}

export type Upload = { marks?: unknown; photo?: Uint8Array }

/** An upload body: the marks, a newline and the photo. */
export function body({ marks: sent = marks, photo: file = photo }: Upload = {}): Buffer {
  return Buffer.concat([Buffer.from(typeof sent === 'string' ? sent : JSON.stringify(sent)), Buffer.from('\n'), file])
}
