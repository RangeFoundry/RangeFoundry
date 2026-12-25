import { today } from '@rangefoundry/session-model'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { inOrderTaken } from '../src/photo/taken.ts'

const plain = sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } }).jpeg()

/** A photo as a phone takes it, with its place. */
async function photo(name: string, time?: string): Promise<File> {
  const gps = { GPSLatitude: '51/1 30/1 0/1', GPSLatitudeRef: 'N', GPSDateStamp: '2001:01:01' }
  const exif = { IFD0: { Make: 'Cam', DateTime: '2002:02:02 02:02:02' }, IFD3: gps }
  const tagged = plain.clone().withExif({ ...exif, ...(time && { IFD2: { DateTimeOriginal: time } }) })
  return new File([Uint8Array.from(await tagged.toBuffer())], name)
}

const days = async (...photos: File[]) =>
  (await inOrderTaken(photos)).map(({ start, day }) => [start instanceof File && start.name, day])

it('gives the photos in the order they were taken, each with its day; those without one are of today and last', async () => {
  const photos = [
    new File(['no photo'], 'text'),
    await photo('second', '2026:08:03 14:05:09'),
    await photo('none'),
    await photo('first', '2026:08:03 09:00:00'),
    await photo('before', '2024:02:29 23:59:59'),
  ]
  expect(await days(...photos)).toEqual([
    ['before', '2024-02-29'],
    ['first', '2026-08-03'],
    ['second', '2026-08-03'],
    ['text', today()],
    ['none', today()],
  ])
})

it.each([
  '2999:01:01 10:00:00',
  '2025:02:29 10:00:00',
  '2025:13:01 10:00:00',
  '0000:00:00 00:00:00',
  '1980:01:01 00:00:00',
])('takes %s for no day', async (time) => {
  expect(await days(await photo('odd', time))).toEqual([['odd', today()]])
})

it('gives the time each was taken, for the title', async () => {
  const photos = [await photo('a', '2026:08:03 14:05:09'), await photo('b')]
  expect((await inOrderTaken(photos)).map(({ taken }) => taken)).toEqual(['2026-08-03T14:05:09', undefined])
})

const encode = (s: string) => new TextEncoder().encode(s)

/** A big-endian part of the data with one entry: a time or another part, by its place. */
const list = (tag: number, type: number, n: number, at: number) =>
  [
    [0, 1],
    [tag >> 8, tag & 255],
    [0, type],
    [0, 0, 0, n],
    [0, 0, 0, at],
    [0, 0, 0, 0],
  ].flat()

it('finds the time where the data stands late in the file, in either byte order, and not in data that is cut off', async () => {
  const jpeg = new Uint8Array(await (await photo('x', '2026:08:03 14:05:09')).arrayBuffer())
  const late = new File([new Uint8Array(300_000), jpeg], 'late')
  const start = encode('Exif\0\0')
  const big = [77, 77, 0, 42, 0, 0, 0, 8, ...list(0x8769, 4, 1, 26), ...list(0x9003, 2, 20, 44)]
  const text = encode('2026:08:04 10:00:00\0')
  expect(
    await days(
      late,
      new File([start, new Uint8Array(big), text], 'big'),
      // as the rules of WebP and PNG have it, without those letters
      new File([encode('EXIF'), new Uint8Array([64, 0, 0, 0, ...big]), text], 'webp'),
      new File([encode('eXIf'), new Uint8Array(big), text], 'png'),
      new File([start, new Uint8Array(big.slice(0, 40))], 'cut'),
    ),
  ).toEqual([
    ['late', '2026-08-03'],
    ['big', '2026-08-04'],
    ['webp', '2026-08-04'],
    ['png', '2026-08-04'],
    ['cut', today()],
  ])
})
