/** Small pictures of photos that are not open. */

/** Their longer side, px: twice what is shown. */
const long = 96

const all = new WeakMap<File, Promise<string | undefined>>()
let last: Promise<unknown> = Promise.resolve()

async function draw(photo: File): Promise<string | undefined> {
  try {
    const bitmap = await createImageBitmap(photo, { imageOrientation: 'from-image' })
    const k = Math.min(1, long / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * k))
    canvas.height = Math.max(1, Math.round(bitmap.height * k))
    const context = canvas.getContext('2d')
    if (context) {
      context.imageSmoothingQuality = 'high'
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    }
    bitmap.close()
    return canvas.toDataURL('image/jpeg', 0.8)
  } catch {
    // it is told of when the photo opens
    return undefined
  }
}

/** The address of a small picture of `photo`, made once; undefined for a file that does not open. One after the other: each photo is in memory while its picture is made. */
export function thumbOf(photo: File): Promise<string | undefined> {
  const made = all.get(photo) ?? last.then(() => draw(photo))
  all.set(photo, made)
  last = made
  return made
}
