import { randomUUID, timingSafeEqual } from 'node:crypto'
import { expect, it } from 'vitest'
import { remove, store } from '../src/store.ts'

// the runtime of the Worker has it there, Node does not
Object.assign(crypto.subtle, {
  timingSafeEqual: (a: ArrayBuffer, b: ArrayBuffer) => timingSafeEqual(new Uint8Array(a), new Uint8Array(b)),
})

type Held = { value: unknown; customMetadata: Record<string, string> | undefined }

/** The calls `store` and `remove` make, on a map; `beforePut` runs before each write. */
function memoryBucket(beforePut: (key: string) => Promise<void> | void) {
  const held = new Map<string, Held>()
  const bucket = {
    put: async (
      key: string,
      value: unknown,
      options?: { onlyIf?: Headers; customMetadata?: Held['customMetadata'] },
    ) => {
      await beforePut(key)
      if (options?.onlyIf && held.has(key)) return null
      held.set(key, { value, customMetadata: options?.customMetadata })
      return { key }
    },
    get: async (key: string) => {
      const found = held.get(key)
      return found ? { ...found, arrayBuffer: async () => found.value } : null
    },
    head: async (key: string) => held.get(key) ?? null,
    delete: async (keys: string[]) => keys.forEach((key) => held.delete(key)),
  }
  return { keys: () => [...held.keys()].toSorted(), bucket: bucket as unknown as Parameters<typeof store>[0] }
}

const submission = () => ({ id: randomUUID(), secret: randomUUID(), photo: new Blob(['photo']), marks: '{}' })

it.each(['ids/', 'marks.json', 'photo.jpg'])('takes a photo again after writing %s failed', async (file) => {
  const upload = submission()
  let down = true
  const { keys, bucket } = memoryBucket((key) => {
    if (down && key.includes(file)) throw new Error('storage down')
  })
  await expect(store(bucket, upload)).rejects.toThrow('storage down')
  expect(keys()).not.toContain(`inbox/${upload.id}/photo.jpg`)
  down = false
  await store(bucket, upload)
  expect(keys()).toEqual([`ids/${upload.id}`, `inbox/${upload.id}/marks.json`, `inbox/${upload.id}/photo.jpg`])
  await expect(store(bucket, upload)).rejects.toMatchObject({ status: 409 })
})

it.each(['marks.json', 'photo.jpg'])('keeps no file when a delete comes while %s is written', async (file) => {
  const upload = submission()
  const { keys, bucket } = memoryBucket(async (key) => {
    if (key.endsWith(file))
      await remove(bucket, { ...upload, countNew: () => Promise.reject(new Error('the id is known')) })
  })
  await expect(store(bucket, upload)).rejects.toMatchObject({ status: 410 })
  expect(keys()).toEqual([`deleted/${upload.id}`, `ids/${upload.id}`])
})
