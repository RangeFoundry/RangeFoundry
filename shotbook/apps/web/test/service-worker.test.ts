import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'

it("installs every file from the server, not from the browser's own cache", async () => {
  let install: ((event: { waitUntil: (work: Promise<unknown>) => void }) => void) | undefined
  let added: unknown
  runInNewContext(readFileSync(join(import.meta.dirname, '..', 'service-worker.js'), 'utf8'), {
    files: ['./', 'assets/index.js'],
    version: 'v',
    Request: class {
      asked: unknown[]
      constructor(...args: unknown[]) {
        this.asked = args
      }
    },
    caches: { open: () => Promise.resolve({ addAll: (requests: unknown) => Promise.resolve((added = requests)) }) },
    self: {
      skipWaiting: () => {},
      addEventListener: (type: string, listener: typeof install) => {
        if (type === 'install') install = listener
      },
    },
  })
  let work: Promise<unknown> | undefined
  install?.({ waitUntil: (w) => (work = w) })
  await work
  expect(added).toMatchObject([
    { asked: ['./', { cache: 'reload' }] },
    { asked: ['assets/index.js', { cache: 'reload' }] },
  ])
})
