/** The largest photo, bytes. */
export const maxPhoto: number = 4 * 1024 * 1024
/** More segments than any photo of the app has; a file of nothing but tiny ones would cost much time. */
const mostSegments = 200

const isFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)
const hasNoLength = (marker: number) => marker < 0xc0 || (marker >= 0xd0 && marker <= 0xd9) || marker === 0xff

/** Where the image data from `at` ends: at the next marker that is neither a stuffed zero nor a restart. */
function scanEnd(bytes: Uint8Array, at: number): number {
  let next = bytes.indexOf(0xff, at)
  while (next !== -1) {
    const marker = bytes[next + 1] ?? 0xff
    if (marker !== 0 && (marker < 0xd0 || marker > 0xd7)) return next
    next = bytes.indexOf(0xff, next + 2)
  }
  return bytes.length
}

type Segment = { marker: number; start: number; end: number }

/** Whether a decoder needs the segment to show a photo in sRGB, as the app draws it: all others are dropped, a color profile too, which can hold any text. */
function isNeeded(bytes: Uint8Array, { marker, start, end }: Segment): boolean {
  const named = (name: string) => String.fromCharCode(...bytes.subarray(start + 4, start + 4 + name.length)) === name
  // JFIF of this length has no thumbnail
  if (marker === 0xe0) return named('JFIF\0') && end - start === 18
  if (marker === 0xee) return named('Adobe') && end - start === 16
  // tables, restart interval and scans
  return isFrame(marker) || [0xc4, 0xda, 0xdb, 0xdd].includes(marker)
}

/** The segments of a JPEG up to its end marker, a scan with its image data; undefined when the structure is broken. */
function segments(bytes: Uint8Array, view: DataView): Segment[] | undefined {
  const found: Segment[] = []
  let start = 2
  while (found.length < mostSegments && start + 4 <= bytes.length && bytes[start] === 0xff) {
    const marker = view.getUint8(start + 1)
    if (hasNoLength(marker)) return undefined
    const length = view.getUint16(start + 2)
    let end = start + 2 + length
    if (length < 2 || end > bytes.length) return undefined
    if (marker === 0xda) end = scanEnd(bytes, end)
    found.push({ marker, start, end })
    if (bytes[end] === 0xff && bytes[end + 1] === 0xd9) return found
    start = end
  }
  return undefined
}

/**
 * The size of a JPEG and the parts of it a decoder needs, so no EXIF, XMP, comment, thumbnail or anything after its
 * end; undefined when `bytes` are no whole JPEG. It reads the structure only: a file that passes may still not decode.
 */
export function cleanJpeg(
  bytes: Uint8Array<ArrayBuffer>,
): { width: number; height: number; parts: Uint8Array<ArrayBuffer>[] } | undefined {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return undefined
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const all = segments(bytes, view)
  const frames = all?.filter((s) => isFrame(s.marker)) ?? []
  const [frame] = frames
  if (!all || !frame || frames.length > 1 || frame.end < frame.start + 9) return undefined
  if (!all.some((s) => s.marker === 0xda)) return undefined
  return {
    height: view.getUint16(frame.start + 5),
    width: view.getUint16(frame.start + 7),
    parts: [
      bytes.subarray(0, 2),
      ...all.filter((s) => isNeeded(bytes, s)).map((s) => bytes.subarray(s.start, s.end)),
      new Uint8Array([0xff, 0xd9]),
    ],
  }
}
