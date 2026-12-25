// @vitest-environment node

import { isMarks } from '@rangefoundry/photo-upload'
import { loadTargetFaces } from '@rangefoundry/range-catalog'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { type Answers, cleanPhoto, marksOf, uploadBody } from '../src/payload.ts'

const image = { width: 200, height: 100 }
const plain = sharp({ create: { ...image, channels: 3, background: '#a08060' } }).jpeg()
const picture = new Blob([new Uint8Array(await plain.toBuffer())])
const photo = { ...image, picture }

const bytesOf = async (blob = new Blob()) => Buffer.from(await blob.arrayBuffer())

const unsure = { x: 50, y: 50, d: 8, confidence: 0.4 }
const found = {
  marks: [
    { x: 10, y: 10, d: 8, confidence: 0.91234 },
    unsure,
    { x: 90, y: 50, d: 8, confidence: 0.8 },
    { x: 201, y: -1, d: 8, confidence: 0.8, leftOut: true },
  ],
  regions: [{ outline: Array.from({ length: 120 }, (_, i) => ({ x: i, y: 5 })), holes: 2.5 }],
}
const answers: Answers = {
  allMarked: true,
  ownPhoto: true,
  publicOk: false,
  rightsTo: 'Erika Beispiel',
  consentVersion: 1,
  consentLanguage: 'de',
}

const marksWith = (more: Partial<Parameters<typeof marksOf>[0]> = {}) =>
  marksOf({
    appVersion: '0.1.0',
    photo,
    shots: found.marks.filter((m) => m !== unsure),
    unsure: [unsure],
    corrections: { added: 1, moved: 0, deleted: 2 },
    found,
    hole: 0.00782,
    faceId: 'issf-50m-rifle',
    ...more,
  })

describe('the photo', () => {
  it('loses its EXIF data, place and comments, and stays the same picture', async () => {
    const tagged = await sharp(new Uint8Array(await picture.arrayBuffer()))
      .withExif({ IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitude: '51/1 30/1 0/1', GPSLatitudeRef: 'N' } })
      .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/">SecretPlace</x:xmpmeta>')
      .toBuffer()
    expect((await sharp(tagged).metadata()).exif).toBeDefined()
    const clean = await cleanPhoto(new Blob([new Uint8Array(tagged)]))
    const bytes = await bytesOf(clean)
    for (const word of ['Exif', 'SecretCam', 'SecretPlace', 'xmpmeta']) expect(bytes.includes(word), word).toBe(false)
    const { exif, xmp, width, height } = await sharp(bytes).metadata()
    expect({ exif, xmp, width, height }).toEqual({ exif: undefined, xmp: undefined, ...image })
    expect(await sharp(bytes).raw().toBuffer()).toEqual(await sharp(tagged).raw().toBuffer())
  })

  it('is refused when it is no whole JPEG', async () => {
    expect(await cleanPhoto(picture.slice(0, 300))).toBeUndefined()
  })
})

describe('the marks', () => {
  it('are what the user left, what the search found and nothing else', () => {
    const marks = marksWith()
    expect(marks).toEqual({
      version: 1,
      appVersion: '0.1.0',
      image,
      shots: [
        { x_px: 10, y_px: 10, diameter_px: 8 },
        { x_px: 90, y_px: 50, diameter_px: 8 },
        { x_px: 200, y_px: 0, diameter_px: 8 },
      ],
      proposals: [
        { x_px: 10, y_px: 10, diameter_px: 8, confidence: 0.912 },
        { x_px: 50, y_px: 50, diameter_px: 8, confidence: 0.4 },
        { x_px: 90, y_px: 50, diameter_px: 8, confidence: 0.8 },
        { x_px: 200, y_px: 0, diameter_px: 8, confidence: 0.8, leftOut: true },
      ],
      unsure: [{ x_px: 50, y_px: 50, diameter_px: 8 }],
      regions: [{ outline: Array.from({ length: 40 }, (_, i) => ({ x_px: i * 3, y_px: 5 })), holes: 2.5 }],
      corrections: { added: 1, moved: 0, deleted: 2 },
      caliberMm: 7.82,
      target: 'issf-50m-rifle',
    })
    expect(isMarks({ ...marks, ...answers })).toBe(true)
  })

  it('name every face of the catalogue as the server takes it', async () => {
    const refused = (await loadTargetFaces()).filter(({ id }) => !isMarks({ ...marksWith({ faceId: id }), ...answers }))
    expect(refused.map((f) => f.id)).toEqual([])
  })
})

describe('the upload', () => {
  it('is the marks on one line, then the photo, without a type', async () => {
    const body = uploadBody(picture, marksWith({ hole: undefined, faceId: undefined }), answers)
    expect(body?.type).toBe('')
    const bytes = await bytesOf(body)
    const line = bytes.indexOf('\n')
    const marks = JSON.parse(bytes.subarray(0, line).toString())
    expect(marks).toMatchObject({ ...answers })
    expect(Object.keys(marks)).not.toContain('target')
    expect(Object.keys(marks)).not.toContain('submittedBy')
    expect(bytes.subarray(line + 1)).toEqual(await bytesOf(picture))
  })

  it('is not made for what the server refuses', () => {
    const many = Array.from({ length: 301 }, (_, i) => ({ x: i / 2, y: 5, d: 1, confidence: 0.9 }))
    expect(uploadBody(picture, marksWith({ shots: many }), answers)).toBeUndefined()
    expect(uploadBody(picture, marksWith({ shots: [] }), answers)).toBeUndefined()
    expect(uploadBody(picture, marksWith(), { ...answers, ownPhoto: false })).toBeUndefined()
    expect(uploadBody(picture, marksWith(), { ...answers, rightsTo: '' })).toBeUndefined()
    expect(uploadBody(picture, marksWith(), { ...answers, submittedBy: 'a\nb' })).toBeUndefined()
    expect(uploadBody(new Blob([new Uint8Array(4 * 1024 * 1024 + 1)]), marksWith(), answers)).toBeUndefined()
  })
})
