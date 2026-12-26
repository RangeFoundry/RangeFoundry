import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'

it("installs from the server, not from the browser's own cache, but for the files whose name changes with their content", async () => {
  let install: ((event: { waitUntil: (work: Promise<unknown>) => void }) => void) | undefined
  let added: unknown
  const put = vi.fn<(file: string, response: string) => void>()
  runInNewContext(readFileSync(join(import.meta.dirname, '..', 'service-worker.js'), 'utf8'), {
    files: ['./', 'assets/index.js', 'assets/react.js'],
    version: 'v',
    Request: class {
      asked: unknown[]
      constructor(...args: unknown[]) {
        this.asked = args
      }
    },
    caches: {
      open: () =>
        Promise.resolve({
          put,
          addAll: (requests: unknown) => Promise.resolve((added = requests)),
          // no hole model is kept
          keys: () => Promise.resolve([]),
        }),
      // the copies of an older version
      match: (file: string) => Promise.resolve(['./', 'assets/react.js'].includes(file) ? `old ${file}` : undefined),
    },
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
    { asked: ['./', { cache: 'no-cache' }] },
    { asked: ['assets/index.js', { cache: 'default' }] },
  ])
  expect(put.mock.calls).toEqual([['assets/react.js', 'old assets/react.js']])
})
