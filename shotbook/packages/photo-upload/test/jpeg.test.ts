import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { cleanJpeg } from '../src/jpeg.ts'
import { photo } from './upload.ts'

const segment = (marker: number, content: string) => {
  const head = Buffer.from([0xff, marker, 0, 0])
  head.writeUInt16BE(content.length + 2, 2)
  return Buffer.concat([head, Buffer.from(content, 'latin1')])
}
/** The photo with `extra` right after its start marker. */
const withStart = (...extra: Buffer[]) => Buffer.concat([photo.subarray(0, 2), ...extra, photo.subarray(2)])
const clean = (bytes: Buffer) => {
  const result = cleanJpeg(new Uint8Array(bytes))
  return result && { ...result, bytes: Buffer.concat(result.parts) }
}

const pixels = (bytes: Buffer) => sharp(bytes).raw().toBuffer()

describe('cleanJpeg keeps', () => {
  it('keeps a photo without metadata byte for byte', () => {
    const result = clean(photo)
    expect(result).toMatchObject({ width: 200, height: 100 })
    expect(result?.bytes.equals(photo)).toBe(true)
  })

  it('drops EXIF, XMP, previews, comments a color profile and what follows the end', () => {
    const profile = segment(0xe2, 'ICC_PROFILE\0\u0001\u0001x')
    const dirty = Buffer.concat([
      withStart(segment(0xe1, 'Exif\0\0x'), profile, segment(0xe2, 'MPF\0x'), segment(0xed, 'x'), segment(0xfe, 'x')),
      Buffer.from('PK a hidden file'),
    ])
    expect(clean(dirty)?.bytes.equals(photo)).toBe(true)
  })

  it('drops thumbnails and every segment it does not know, and still decodes to the same picture', async () => {
    const thumbnail = '\u0001\u0001\0\0\u0001\0\u0001\u0002\u0002SecretPixel!'
    const adobe = segment(0xee, 'Adobe\0\u0064\0\0\0\0\u0001')
    const jfif = segment(0xe0, 'JFIF\0\u0001\u0001\0\0\u0001\0\u0001\0\0')
    const dirty = Buffer.concat([
      photo.subarray(0, 2),
      segment(0xe0, `JFIF\0${thumbnail}`),
      segment(0xe0, `JFXX\0${thumbnail}`),
      jfif,
      adobe,
      segment(0xee, `Adobe\0\u0064\0\0\0\0\u0001${thumbnail}`),
      segment(0xee, 'Secretx12345'),
      ...[0xe3, 0xe5, 0xef, 0xf0, 0xf7, 0xfd, 0xc8, 0xde].map((marker) => segment(marker, 'Secret')),
      photo.subarray(2),
    ])
    const result = clean(dirty)
    expect(result?.bytes.includes('Secret')).toBe(false)
    expect(result?.bytes.equals(withStart(jfif, adobe))).toBe(true)
    expect((await pixels(result?.bytes ?? dirty)).equals(await pixels(photo))).toBe(true)
  })

  it('reads a progressive photo with restarts, and drops metadata between its scans', async () => {
    const noise = { type: 'gaussian', mean: 128, sigma: 40 } as const
    const progressive = await sharp({ create: { width: 320, height: 240, channels: 3, background: '#888', noise } })
      .jpeg({ progressive: true })
      .toBuffer()
    const table = progressive.lastIndexOf(Buffer.from([0xff, 0xc4]))
    const comment = segment(0xfe, 'between scans')
    const dirty = Buffer.concat([progressive.subarray(0, table), comment, progressive.subarray(table)])
    const result = clean(dirty)
    expect(result).toMatchObject({ width: 320, height: 240 })
    expect(result?.bytes.equals(progressive)).toBe(true)
  })
})

describe('cleanJpeg refuses', () => {
  it.each([
    ['nothing', Buffer.alloc(0)],
    ['only a start', photo.subarray(0, 2)],
    ['no start', photo.subarray(2)],
    ['no end', photo.subarray(0, -2)],
    ['no image data', Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
    ['a second start', withStart(Buffer.from([0xff, 0xd8]))],
    ['a segment past the end', withStart(Buffer.from([0xff, 0xe1, 0xff, 0xff]))],
    ['a segment of length 0', withStart(Buffer.from([0xff, 0xe1, 0, 0]))],
    ['a second frame', withStart(segment(0xc0, '\u0008\0\u0001\0\u0001\u0003'))],
    [
      'a frame too short',
      Buffer.concat([photo.subarray(0, 2), segment(0xc0, 'x'), segment(0xda, 'x'), photo.subarray(-2)]),
    ],
    ['200 segments', withStart(...Array.from({ length: 200 }, () => segment(0xfe, '')))],
  ])('a file with %s', (_, bytes) => {
    expect(clean(bytes)).toBeUndefined()
  })
})
