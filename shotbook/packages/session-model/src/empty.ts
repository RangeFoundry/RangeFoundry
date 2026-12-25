/** An empty file, apart from the schemas: an app that starts with one does not load the validator for it. */
import type { ShotbookFile } from './model.ts'

/** The file format version this package describes. */
export const fileVersion = 5

/** A file with no sessions. */
export const emptyShotbookFile = (): ShotbookFile => ({ format: 'shotbook', version: fileVersion, sessions: [] })

/** Whether `file` holds nothing the user made: neither sessions nor target faces; those kept only for groups that are gone do not count. */
export const isEmptyFile = ({ sessions, faces }: Pick<ShotbookFile, 'sessions' | 'faces'>): boolean =>
  sessions.length === 0 && !faces?.some((f) => !f.retired)
