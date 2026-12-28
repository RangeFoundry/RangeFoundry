import { inOldestVersion, maxNameLength, type ShotbookFile, shotbookFileSchema } from '@rangefoundry/session-model'
import { message } from '@rangefoundry/shotbook-texts'
import { ShotbookFileError } from './error.ts'
import { isRecord, migrate } from './migrate.ts'

// a file that was read is joined with what is here: until then no screen needs these
export { differingAmmunition, sessionsIn, withFreeFaceIds, withFreeIds, withOwn } from '@rangefoundry/session-model'

/** Something a file of an earlier app holds and this app does not keep; `shotVelocities`: which shot had which velocity. */
export type Loss = 'shotVelocities'

/** A file of an earlier app, unchanged, and what this app does not keep of it. */
export interface OldFile {
  data: string | ArrayBuffer
  losses: readonly Loss[]
}

export interface ReadFile {
  file: ShotbookFile
  /** Set when opening the file loses something: tell the user before anything is written. */
  old?: OldFile
}

/** The largest file opened or saved, in bytes. A session of a thousand shots takes about 100 KB. */
export const maxFileBytes: number = 16 * 1024 * 1024

/** `bytes` in MB, rounded up: a file just over the limit is not said to have what the limit allows. */
const inMb = (bytes: number) => Math.ceil(bytes / 1024 ** 2)

const tooLarge = (bytes: number) =>
  new ShotbookFileError([message('file.tooLarge', { mb: inMb(bytes), limit: inMb(maxFileBytes) })])

// UTF-8 takes at least one byte per UTF-16 unit, so a long string is refused before it is encoded
const byteLength = (text: string) => (text.length > maxFileBytes ? text.length : new TextEncoder().encode(text).length)

/** The list `value` holds as `key`, empty when there is none. */
const listIn = (value: unknown, key: string): unknown[] => {
  const list = isRecord(value) ? value[key] : undefined
  return Array.isArray(list) ? list : []
}

/** The name of the target face, the weapon, the ammunition or the discipline in `data` that `path` leads into, in quotes and with a space after it: the user knows it by that. */
function ownNamed(data: unknown, [list, i]: readonly PropertyKey[]): string {
  const isOwn = list === 'faces' || list === 'weapons' || list === 'ammunition' || list === 'disciplines'
  const own = isOwn && typeof i === 'number' ? listIn(data, list)[i] : undefined
  const typed = isRecord(own) ? own['name'] : undefined
  const name = typeof typed === 'string' ? typed.trim() : ''
  return name && `"${name.slice(0, maxNameLength)}" `
}

/** `data` as a current file; throws a {@link ShotbookFileError} with each bad field in its details. */
function validate(data: unknown): ShotbookFile {
  const result = shotbookFileSchema.safeParse(data)
  if (result.success) return result.data
  const details = result.error.issues.map((issue) => {
    const path = issue.path.map((key) => (typeof key === 'number' ? `[${key}]` : `.${String(key)}`)).join('')
    return `${ownNamed(data, issue.path)}${path.slice(path.startsWith('.') ? 1 : 0) || 'file'}: ${issue.message}`
  })
  throw new ShotbookFileError([message('file.badField')], undefined, details)
}

/** What reading `data`, parsed JSON of any version, loses. */
function lossesOf(data: unknown): Loss[] {
  const groups = listIn(data, 'sessions').flatMap((session) => listIn(session, 'groups'))
  const shots = groups.flatMap((group) => listIn(group, 'shots'))
  return shots.some((shot) => isRecord(shot) && 'velocity' in shot) ? ['shotVelocities'] : []
}

/** Reads the text of a file of any earlier version, and tells what that loses; `data` is the text as it was stored. Throws a {@link ShotbookFileError} with every problem found. */
export function readShotbook(text: string, data: OldFile['data'] = text): ReadFile {
  const bytes = byteLength(text)
  if (bytes > maxFileBytes) throw tooLarge(bytes)
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new ShotbookFileError([message('file.notShotbook')])
  }
  const file = validate(migrate(parsed))
  const losses = lossesOf(parsed)
  return losses.length > 0 ? { file, old: { data, losses } } : { file }
}

/** The file {@link readShotbook} reads from `text`. */
export const parseShotbook = (text: string): ShotbookFile => readShotbook(text).file

/** Reads a picked or dropped file, refusing one over the size limit before reading it. */
export async function openShotbookFile(file: Blob): Promise<ReadFile> {
  if (file.size > maxFileBytes) throw tooLarge(file.size)
  const data = await file.arrayBuffer()
  return readShotbook(new TextDecoder().decode(data), data)
}

/** The text of a file, indented; throws a {@link ShotbookFileError} rather than write one that would not open again. */
export function serialiseShotbook(file: ShotbookFile): string {
  const text = `${JSON.stringify(inOldestVersion(validate(file)), null, 2)}\n`
  const bytes = byteLength(text)
  if (bytes > maxFileBytes) throw tooLarge(bytes)
  return text
}
