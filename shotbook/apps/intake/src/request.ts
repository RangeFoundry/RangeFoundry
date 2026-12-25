import { cleanJpeg, isId, isMarks, maxMarks, maxPhoto } from '@rangefoundry/photo-upload'
import { Refusal } from './refusal.ts'

/** The largest body: the marks, a newline and the photo. */
const maxBody = maxMarks + 1 + maxPhoto
const newline = 0x0a

/** An id or delete secret as `crypto.randomUUID()` makes it. No other text gets into a storage key. */
export function randomId(value: unknown): string {
  if (!isId(value)) throw new Refusal(400, 'bad-id')
  return value
}

/** The delete secret, from `Authorization: Bearer <secret>`. */
export const deleteSecret = (request: Request): string =>
  randomId(/^Bearer (.+)$/.exec(request.headers.get('Authorization') ?? '')?.[1])

/** The body size the request declares. */
export function declaredSize(request: Request): number {
  const size = Number(request.headers.get('Content-Length') ?? Number.NaN)
  if (!Number.isInteger(size) || size <= 0) throw new Refusal(411, 'no-size')
  if (size > maxBody) throw new Refusal(413, 'too-large')
  return size
}

/** The body, read only as far as its declared `size`; the runtime fills the buffer, as a loop over chunks costs much time. */
async function readBody(request: Request, size: number): Promise<Uint8Array<ArrayBuffer>> {
  const reader = request.body?.getReader({ mode: 'byob' })
  const read = await reader?.readAtLeast(size, new Uint8Array(size))
  if (!reader || read?.value?.length !== size) throw new Refusal(400, 'bad-body')
  const rest = await reader.read(new Uint8Array(1))
  if (!rest.done) throw new Refusal(413, 'too-large')
  return read.value
}

function readMarks(text: string) {
  let marks: unknown
  try {
    marks = JSON.parse(text)
  } catch {
    throw new Refusal(400, 'bad-marks')
  }
  if (!isMarks(marks)) throw new Refusal(400, 'bad-marks')
  return marks
}

/**
 * The photo and marks of an upload, each checked: the photo without metadata, the marks written anew with the time they
 * came. Marks that give the rights to anybody but `rightsTo` are refused. The body is the marks as JSON on one line, a
 * newline and the photo: parsing a multipart form would double the time.
 */
export async function readUpload(
  request: Request,
  size: number,
  rightsTo: string,
): Promise<{ photo: Blob; marks: string }> {
  const body = await readBody(request, size)
  const split = body.indexOf(newline)
  if (split === -1) throw new Refusal(400, 'bad-body')
  if (split > maxMarks || body.length - split - 1 > maxPhoto) throw new Refusal(413, 'too-large')
  const marks = readMarks(new TextDecoder().decode(body.subarray(0, split)))
  // an umlaut has two forms that look the same
  if (marks.rightsTo.normalize() !== rightsTo.normalize()) throw new Refusal(403, 'rights-to')
  const photo = cleanJpeg(body.subarray(split + 1))
  if (!photo) throw new Refusal(415, 'not-jpeg')
  if (photo.width !== marks.image.width || photo.height !== marks.image.height) throw new Refusal(400, 'size-mismatch')
  return { photo: new Blob(photo.parts), marks: JSON.stringify({ ...marks, receivedAt: new Date().toISOString() }) }
}
