/** The store of the photos, a chunk of its own: loaded when a photo is looked for, kept or deleted. */
import { indexedDbPhotos } from '@rangefoundry/session-file'
import { sessionsStored } from './autosave.ts'

export const store = indexedDbPhotos(sessionsStored)
