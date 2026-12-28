import { afterEach, expect, it, vi } from 'vitest'
import { centreUrl, modelUrl, searchesOffline, wasmUrl } from '../src/photo/files.ts'

afterEach(() => vi.unstubAllGlobals())

it.each([
  { kept: [modelUrl, wasmUrl], ready: true },
  // an update could not bring the new hole model along
  { kept: [centreUrl, wasmUrl], ready: true },
  { kept: [modelUrl, centreUrl], ready: false },
])('a photo can be searched offline with the engine and either model: $ready', async ({ kept, ready }) => {
  const match = (url: string) => Promise.resolve(kept.includes(url) ? new Response() : undefined)
  vi.stubGlobal('caches', { open: () => Promise.resolve({ match }) })
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: () => Promise.resolve({ active: {} }) } })
  expect(await searchesOffline()).toBe(ready)
})
