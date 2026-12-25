/** Reads a download of the upload bucket: which photos may go on the public page, and why each other one may not. */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type CheckedMarks, cleanJpeg, isId, isMarks, maxPhoto } from '@rangefoundry/photo-upload'

/** A photo with all it says about itself; `photo` is the file without metadata. */
export interface Shared {
  id: string
  marks: CheckedMarks
  /** The month it was received, as "2026-12"; undefined when the file does not tell. */
  month: string | undefined
  photo: Buffer
}

/** `approval` is the line that approves exactly this photo with these marks. */
type Verdict = { show: Shared } | { leftOut: string; toReview?: Shared & { approval: string } }

/** The approved photos: each line is an id and the hash of the files the owner looked at; `#` starts a comment. */
export function readApprovals(folder: string): Map<string, string> {
  const file = join(folder, 'approved.txt')
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []
  return new Map(
    lines
      .map((line) => line.replace(/#.*/, '').trim().split(/\s+/))
      .filter((words) => words.length === 2)
      .map(([id = '', hash = '']) => [id, hash]),
  )
}

/** The ids users deleted. Without the folder nobody can tell, so nothing may be published. */
export function readDeleted(folder: string): Set<string> {
  const path = join(folder, 'deleted')
  if (!existsSync(path))
    throw new Error(`${path} is missing. Download deleted/ too; make an empty folder when the bucket has none.`)
  return new Set(readdirSync(path).filter(isId))
}

/** The checked marks of a stored file, and when the Worker took them; undefined when they are damaged. */
function readMarks(json: string): { marks: CheckedMarks; receivedAt: unknown } | undefined {
  try {
    // the Worker adds the time; the rest is what the app sent
    const { receivedAt, ...marks } = JSON.parse(json)
    return isMarks(marks) ? { marks, receivedAt } : undefined
  } catch {
    return undefined
  }
}

function readStored(folder: string, id: string): (Shared & { approval: string }) | undefined {
  const marksFile = join(folder, 'inbox', id, 'marks.json')
  const photoFile = join(folder, 'inbox', id, 'photo.jpg')
  if (!existsSync(marksFile) || !existsSync(photoFile)) return undefined
  const [json, jpeg] = [readFileSync(marksFile), readFileSync(photoFile)]
  const { marks, receivedAt } = readMarks(json.toString()) ?? {}
  const clean = jpeg.length > maxPhoto ? undefined : cleanJpeg(new Uint8Array(jpeg))
  if (!marks || !clean) return undefined
  if (clean.width !== marks.image.width || clean.height !== marks.image.height) return undefined
  const [month] = /^\d{4}-(?:0[1-9]|1[0-2])(?=-)/.exec(String(receivedAt)) ?? []
  const approval = `${id} ${createHash('sha256').update(json).update('\n').update(jpeg).digest('hex')}`
  return { id, marks, month, photo: Buffer.concat(clean.parts), approval }
}

/** Whether the photo stored under `id` may be shown. */
export function judge(
  folder: string,
  id: string,
  { deleted, approvals }: { deleted: Set<string>; approvals: Map<string, string> },
): Verdict {
  if (!isId(id)) return { leftOut: 'not a photo' }
  if (deleted.has(id)) return { leftOut: 'deleted by its sender' }
  const stored = readStored(folder, id)
  if (!stored) return { leftOut: 'files missing or damaged' }
  if (!stored.marks.publicOk) return { leftOut: 'its sender did not allow the public page' }
  const approved = approvals.get(id)
  if (approved === undefined) return { leftOut: 'not approved yet', toReview: stored }
  if (`${id} ${approved}` !== stored.approval) return { leftOut: 'changed since it was approved', toReview: stored }
  return { show: stored }
}
