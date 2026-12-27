/** Small pictures of photos that are not open. */

/** Their width, px: twice what is shown. */
const width = 96

const all = new WeakMap<File, Promise<string | undefined>>()
let last: Promise<unknown> = Promise.resolve()

async function draw(photo: File): Promise<string | undefined> {
  try {
    // without a bitmap of the whole photo
    const bitmap = await createImageBitmap(photo, {
      imageOrientation: 'from-image',
      resizeWidth: width,
      resizeQuality: 'medium',
    })
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0)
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
