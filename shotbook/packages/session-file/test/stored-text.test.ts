import { emptyShotbookFile } from '@rangefoundry/session-model'
import { expect, it } from 'vitest'
import { indexedDbAutosave, parseShotbook, storedText } from '../src/index.ts'

it('gives the stored copy as a file that opens again', async () => {
  const store = indexedDbAutosave('kept')
  await store.load()
  await store.save(emptyShotbookFile())
  expect(parseShotbook((await storedText('kept')) ?? '')).toEqual(emptyShotbookFile())
})

it('makes no database where there is none, so that the next save works', async () => {
  expect(await storedText('none')).toBeUndefined()
  const store = indexedDbAutosave('none')
  await store.load()
  await store.save(emptyShotbookFile())
  expect(await storedText('none')).toBeDefined()
})
