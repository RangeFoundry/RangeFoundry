/**
 * A discipline or a target of the user's own as a link: all of it stands after the "#", which a browser sends to no
 * server. The number in front is the version of the file format that has it. A link comes from strangers, so it is
 * read within limits and by the reader of files.
 */
import { loadFileReader } from '@rangefoundry/session-file'
import {
  currentFaceId,
  emptyShotbookFile,
  fileVersion,
  type inOldestVersion,
  maxNameLength,
  newId,
  type OwnDiscipline,
  type OwnFace,
  type ShotbookFile,
  withAlsoScored,
  withFreeIds,
  withOwn,
} from '@rangefoundry/session-model'

/** The most characters of the data in a link, and the most it may be once unpacked, in bytes. */
export const maxLinkData = 32_000
export const maxUnpacked = 256 * 1024
/** The most entries: more than one that somebody made needs. */
export const maxDisciplines = 5
export const maxFaces = 40

type Kind = 'faces' | 'disciplines'

/** One entry with all it needs. */
export interface Shared {
  kind: Kind
  entry: OwnFace | OwnDiscipline
  /** The entry, the disciplines it counts for as well, and their own targets; nothing else. */
  file: ShotbookFile
}

/** What a link holds, with its `code` as it stands in the address; `newer`: from an app that knows more. */
export type ReadLink = (Shared & { code: string }) | 'broken' | 'newer'

/** `own` with each stage on the target that took the place of its own, as the screens show it. */
const asShown = (own: OwnDiscipline, faces: OwnFace[]): OwnDiscipline => ({
  ...own,
  stages: own.stages.map((s) => ({ ...s, faceId: currentFaceId({ faces }, s.faceId) ?? s.faceId })),
})

const offered = <T extends OwnFace | OwnDiscipline>({ retired: _, ...own }: T) => own

/** The entry `id` of `file` with all it needs, each as one to offer; undefined when there is none. */
function sharedOf({ faces = [], disciplines = [] }: ShotbookFile, kind: Kind, id: string): Shared | undefined {
  const own = (kind === 'disciplines' ? withAlsoScored(disciplines, [id]) : [])
    // the shared one first
    .toSorted((a, b) => Number(b.id === id) - Number(a.id === id))
    .map((d) => offered(asShown(d, faces)))
  const used = new Set(kind === 'faces' ? [id] : own.flatMap((d) => d.stages.map((s) => s.faceId)))
  const targets = faces.filter((f) => used.has(f.id)).map(offered)
  const [entry] = kind === 'faces' ? targets : own
  if (entry?.id !== id) return undefined
  const file = {
    ...emptyShotbookFile(),
    ...(targets.length > 0 && { faces: targets }),
    ...(own.length > 0 && { disciplines: own }),
  }
  return { kind, entry, file }
}

async function packed(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer())
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
}

/** The text in `data`; throws when it is not whole, and as soon as it gets too long. */
async function unpacked(data: string): Promise<string> {
  const bytes = Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const decoder = new TextDecoder()
  let text = ''
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.length
    if (size > maxUnpacked) {
      await reader.cancel()
      throw new RangeError('The link holds too much.')
    }
    text += decoder.decode(value, { stream: true })
  }
}

/** The address that opens `code`, in this copy of the app. Some chats leave a "_" at the end out of a link, so it ends in a letter, which the reader passes over. */
export const linkOf = (code: string): string => `${location.origin}${location.pathname}#/library/link?code=${code}.x`

/** The link of the entry `id` of `file`; undefined when it is too large for one. */
export async function makeLink(file: ShotbookFile, kind: Kind, id: string): Promise<string | undefined> {
  const shared = sharedOf(file, kind, id)
  if (!shared) return undefined
  const { serialiseShotbook } = await loadFileReader()
  const written: ReturnType<typeof inOldestVersion> = JSON.parse(serialiseShotbook(shared.file))
  const { version, faces, disciplines } = written
  const link = linkOf(`${version}.${await packed(JSON.stringify({ faces, disciplines }))}`)
  return typeof (await readLink(link)) === 'string' ? undefined : link
}

/** Whether `file` has no more entries than one needs, and no name longer than its field takes. */
const isInBounds = ({ faces = [], disciplines = [] }: ShotbookFile): boolean =>
  faces.length <= maxFaces &&
  disciplines.length <= maxDisciplines &&
  [...faces, ...disciplines, ...disciplines.flatMap((d) => d.stages)].every(
    ({ name = '' }) => name.length <= maxNameLength,
  )

/** What `data` holds; undefined when it is not whole, damaged, or more than one entry with all it needs. */
async function sharedIn(version: number, data: string): Promise<Shared | undefined> {
  const { parseShotbook } = await loadFileReader()
  try {
    const { faces, disciplines } = JSON.parse(await unpacked(data))
    const file = parseShotbook(JSON.stringify({ format: 'shotbook', version, sessions: [], faces, disciplines }))
    if (!isInBounds(file)) return undefined
    const kind = file.disciplines?.length ? 'disciplines' : 'faces'
    return sharedOf(file, kind, file[kind]?.[0]?.id ?? '')
  } catch {
    return undefined
  }
}

/** Reads the link in `text`, which may have words around it, and spaces and line breaks in it. Throws a `FileReaderError` when the reader did not load. */
export async function readLink(text: string): Promise<ReadLink> {
  const [, version, rest = ''] = /code=\s*(\d+)\.(.*)/s.exec(text) ?? []
  if (version === undefined) return 'broken'
  if (Number(version) > fileVersion) return 'newer'
  let data = ''
  // it is whole after one of its parts, and no longer with the words after it; no mail breaks it into more lines
  for (const part of rest.slice(0, 2 * maxLinkData).split(/\s+/, 500)) {
    const [letters = ''] = /^[\w-]*/.exec(part) ?? []
    data += letters
    if (data.length > maxLinkData) break
    const shared = await sharedIn(Number(version), data)
    if (shared) return { ...shared, code: `${version}.${data}` }
    if (letters !== part) break
  }
  return 'broken'
}

/** `list` with those of `shared` offered again that were deleted here. */
const restored = <T extends OwnFace | OwnDiscipline>(list: T[], shared: readonly T[] = []): T[] =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only the optional `retired` is left out
  list.map((own) => (own.retired && shared.some((s) => s.id === own.id) ? (offered(own) as T) : own))

/** `file` with what `shared` holds, by the rule for a session of another device: what is here already stays, and one whose id stands for something else here gets an id of its own. `id` is the one of the entry then, `isHere` when nothing had to be added for it. */
export function withShared(
  file: ShotbookFile,
  shared: Shared,
): { file: ShotbookFile; entry: OwnFace | OwnDiscipline; isHere: boolean } {
  const { faces = [], disciplines = [] } = file
  const here = {
    // the id of a target edited here leads to other rings now, so it is none of the shared one
    faces: faces.map((f) => (f.retired?.next === undefined ? f : { ...f, rings: [] })),
    disciplines: disciplines.map((d) => asShown(d, faces)),
  }
  const theirs = withFreeIds(shared.file, here, newId)
  const [entry = shared.entry] = theirs[shared.kind] ?? []
  const known = file[shared.kind]?.find((own) => own.id === entry.id && !own.retired)
  const again = {
    ...file,
    ...(file.faces && { faces: restored(faces, theirs.faces) }),
    ...(file.disciplines && { disciplines: restored(disciplines, theirs.disciplines) }),
  }
  return { file: withOwn(again, theirs), entry: known ?? entry, isHere: known !== undefined }
}
