/** When photos were taken, read from the photos on this device: that time alone, never the place or anything else they say. */
import { today } from '@rangefoundry/session-model'
import type { Dated } from '../unsaved.ts'

/** What stands before the Exif data: in JPEG, HEIC and AVIF; in PNG; in WebP, with the length after it. */
const exifStart = /(?:Exif\0\0|eXIf|EXIF[^]{4})(?=II\*\0|MM\0\*)/
/** The time a picture was taken, and the part of the Exif data that has it. */
const [takenTag, partTag] = [0x9003, 0x8769]
/** "2026:08:03 14:05:09" and an end mark. */
const timeLength = 20

/** The time in the Exif data at the start of `data`, on the clock of the camera; it looks up no other value. */
function timeAt(data: DataView): string | undefined {
  const little = data.getUint16(0) === 0x4949
  const entry = (list: number, tag: number) => {
    const n = data.getUint16(list, little)
    return Array.from({ length: n }, (_, i) => list + 2 + 12 * i).find((at) => data.getUint16(at, little) === tag)
  }
  const part = entry(data.getUint32(4, little), partTag)
  const time = part === undefined ? undefined : entry(data.getUint32(part + 8, little), takenTag)
  if (time === undefined || data.getUint32(time + 4, little) !== timeLength) return undefined
  const start = data.getUint32(time + 8, little)
  return String.fromCharCode(...Array.from({ length: timeLength - 1 }, (_, i) => data.getUint8(start + i)))
}

/** The time in the first Exif data among `bytes`: in a JPEG near its start, in a HEIC anywhere. */
function timeIn(bytes: Uint8Array): string | undefined {
  // each has a star in its first four bytes
  const star = 0x2a
  for (let at = bytes.indexOf(star); at !== -1; at = bytes.indexOf(star, at + 1)) {
    const from = Math.max(0, at - 11)
    const start = exifStart.exec(String.fromCharCode(...bytes.subarray(from, at + 2)))
    if (!start) continue
    try {
      return timeAt(new DataView(bytes.buffer, bytes.byteOffset + from + start.index + start[0].length))
    } catch (e) {
      // it points past its end
      if (!(e instanceof RangeError)) throw e
    }
  }
  return undefined
}

/** `time` as "2026-08-03T14:05:09", unless there is none such, its day is still to come, or it is older than such data. */
function sound(time: string): string | undefined {
  const [, y = '', m = '', d = '', clock = ''] = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)$/.exec(time) ?? []
  const day = `${y}-${m}-${d}`
  if (y < '1995' || day > today()) return undefined
  const taken = `${day}T${clock}`
  const date = new Date(`${taken}Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(taken) ? taken : undefined
}

async function takenAt(photo: File): Promise<string | undefined> {
  try {
    // no photo is larger than 100 MB, but a film among them may be
    for (const part of [photo.slice(0, 0x4_00_00), photo.slice(0, 1e8)]) {
      const time = timeIn(new Uint8Array(await part.arrayBuffer()))
      if (time !== undefined) return sound(time)
    }
  } catch (e) {
    // a file that cannot be read is told of when it is opened
    console.error(e)
  }
  return undefined
}

/** `photos` with the day of each, in the order they were taken; those that do not say when are of today, and come last. */
export async function inOrderTaken(photos: readonly File[]): Promise<Dated[]> {
  const read: Dated[] = []
  // one after the other: each is in memory while it is read
  for (const start of photos) {
    const taken = await takenAt(start)
    read.push({ start, day: taken?.slice(0, 10) ?? today(), taken })
  }
  return read.toSorted((a, b) => (a.taken ?? '9999').localeCompare(b.taken ?? '9999'))
}
