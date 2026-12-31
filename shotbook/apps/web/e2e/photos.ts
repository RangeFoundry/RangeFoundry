/** Synthetic photos for the photo screen: a catalogue face drawn by the renderer of target-recognition's tests, and its fixtures. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { photoScene } from '../../../packages/target-recognition/test/face-photos.ts'
import { faceById, project, render, tornEdge } from '../../../packages/target-recognition/test/face-render.ts'

export interface PhotoFile {
  name: string
  mimeType: string
  buffer: Buffer
}

/** Six holes of the synthetic 50 m rifle target, mm from its centre (x right, y up). */
export const drawnHoles = [
  { x: 12, y: 8 },
  { x: -18, y: 14 },
  { x: 22, y: -16 },
  { x: -8, y: -22 },
  { x: 6, y: 28 },
  { x: -26, y: -10 },
] as const

const face = faceById('issf-50m-rifle')
const outer = (face.rings[0]?.diameter.value ?? 0) / 2
const sceneAt = (tilt: number) =>
  render({
    face,
    line: 0.3,
    noise: 2,
    holes: drawnHoles.map((h) => ({ ...h, diameter: 7.82 })),
    holeGrey: 205,
    torn: true,
    sheet: { box: [-1.15 * outer, -1.15 * outer, 1.15 * outer, 1.15 * outer], background: 95 },
    camera: { width: 1200, height: 900, pxPerMm: 4.6, tilt, roll: 2, depth: 5 },
  })
const scene = sceneAt(4)

/** The share of the photo's width and height at which a point of the target (mm) lies. */
export const onPhoto = (p: { x: number; y: number }): { x: number; y: number } => {
  const q = project(scene.h, p)
  return { x: q.x / scene.image.width, y: q.y / scene.image.height }
}

const drawn = ({ image } = scene) =>
  sharp(Buffer.from(image.data.buffer), {
    raw: { width: image.width, height: image.height, channels: 4 },
  }).removeAlpha()

const jpeg = (buffer: Buffer, name: string): PhotoFile => ({ name, mimeType: 'image/jpeg', buffer })

/** The rifle target with six holes. */
export const facePhoto = async (): Promise<PhotoFile> =>
  jpeg(await drawn().jpeg({ quality: 90 }).toBuffer(), 'face.jpg')

/** The same photo called `name`, with the time it was taken, "2026:08:03 14:05:09", and the place. */
export const takenPhoto = async (name: string, time: string): Promise<PhotoFile> => {
  const exif = { IFD2: { DateTimeOriginal: time }, IFD3: { GPSLatitude: '51/1 30/1 0/1', GPSLatitudeRef: 'N' } }
  return jpeg(await drawn().withExif(exif).jpeg({ quality: 90 }).toBuffer(), name)
}

/** The same photo with too little light. */
export const darkPhoto = async (): Promise<PhotoFile> =>
  jpeg(await drawn().linear(0.3).jpeg({ quality: 90 }).toBuffer(), 'dark.jpg')

/** The same photo out of focus, by `sigma` px. */
export const softPhoto = async (sigma: number): Promise<PhotoFile> =>
  jpeg(await drawn().blur(sigma).jpeg({ quality: 90 }).toBuffer(), 'soft.jpg')

/** The same target photographed clearly at an angle. */
export const tiltedPhoto = async (): Promise<PhotoFile> =>
  jpeg(await drawn(sceneAt(22)).jpeg({ quality: 90 }).toBuffer(), 'tilted.jpg')

/** The 10 m air rifle target with six holes, whose rings also fit the 300 m rifle target. */
export const airRiflePhoto = async (): Promise<PhotoFile> => {
  const { image } = render({ ...photoScene(faceById('issf-10m-air-rifle'), 'corner', 4.5), torn: true })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const drawnFace = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await drawnFace.jpeg({ quality: 90 }).toBuffer(), 'air-rifle.jpg')
}

/** The BDMP Nr. 1 50 m target, whose rings are those of the 25 m one at twice the size. */
export const bdmpPhoto = async (): Promise<PhotoFile> => {
  const { image } = render({ ...photoScene(faceById('bdmp-nr1-50m'), 'whole', 7.82), torn: true })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const drawnFace = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await drawnFace.jpeg({ quality: 90 }).toBuffer(), 'bdmp.jpg')
}

/** The BDS handgun target Z9, light inside the 9, or another face of its size, with nine holes of a 9 mm bullet, or of `diameter` mm. */
export const lightCentrePhoto = async (faceId = 'bds-z9-25m-kurzwaffe', diameter = 9.03): Promise<PhotoFile> => {
  const at = [-22, 68, -10, 47, 35, 12, 5, -3, -11, -13, 14, -24, 80, -2, 60, -66, -70, 30]
  const { image } = render({
    face: faceById(faceId),
    line: 0.5,
    noise: 2,
    holes: at.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: at[i + 1] ?? 0, diameter }] : [])),
    holeGrey: 110,
    torn: true,
    camera: { width: 1400, height: 1400, pxPerMm: 5, tilt: 3, depth: 4 },
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'light-centre.jpg')
}

/** The 25 m precision target so near that its black is cut off on the left, with five 9 mm holes, most of them low: the app says that the target is cut off. */
export const cutOffPhoto = async (): Promise<PhotoFile> => {
  const at = [24, 31, 61, 8, 15, -55, 52, -68, -20, -30]
  const { image } = render({
    face: faceById('issf-25m-precision-50m-pistol'),
    line: 0.5,
    noise: 2,
    holes: at.flatMap((x, i) => (i % 2 === 0 ? [{ x, y: at[i + 1] ?? 0, diameter: 9.03 }] : [])),
    holeGrey: 205,
    torn: true,
    camera: { width: 1200, height: 1600, pxPerMm: 7.5, tilt: 2, depth: 4, at: { x: 400, y: 800 } },
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'cut-off.jpg')
}

/** A catalogue face filling a photo `height` px high, with `holes` mm holes across in its black area. */
const filled = async (id: string, holes: number[], height: number, line: number): Promise<PhotoFile> => {
  const drawnFace = faceById(id)
  const r = 0.3 * drawnFace.blackDiameter.value
  const pxPerMm = (0.45 * height) / ((drawnFace.rings[0]?.diameter.value ?? 0) / 2)
  const { image } = render({
    face: drawnFace,
    camera: { width: (height * 4) / 3, height, pxPerMm },
    line,
    noise: 2,
    holes: holes.map((d, i) => ({ x: r * Math.cos(0.4 + 1.1 * i), y: r * Math.sin(0.4 + 1.1 * i), diameter: d })),
    holeGrey: 205,
    torn: true,
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sharpened = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sharpened.jpeg({ quality: 90 }).toBuffer(), 'filled.jpg')
}

/** The 10 m moving target with a 4.5 mm hole in the middle of a bull: both bulls on the photo and the hole in the left one, or one bull alone. */
export const movingPhoto = async (bulls: 'both' | 'one'): Promise<PhotoFile> => {
  const both = bulls === 'both'
  const { image } = render({
    face: faceById('issf-10m-moving-target'),
    bulls: both,
    camera: { width: 1200, height: 900, pxPerMm: both ? 5 : 12, depth: 5 },
    line: 0.2,
    noise: 2,
    holes: [{ x: both ? -70 : 0, y: 0, diameter: 4.5 }],
    holeGrey: 205,
    torn: true,
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'moving.jpg')
}

/** Five holes on the top ten bulls of the BDS sheet Z18, mm from its middle bull. */
export const sheetHoles = [
  { x: -54.15, y: 171.45 },
  { x: 57.15, y: 179.45 },
  { x: 160.45, y: 171.45 },
  { x: 0, y: 100.3 },
  { x: 183.45, y: 126.3 },
] as const

/** Those ten bulls, whose rings 7 to 10 are white, with the holes. */
const sheetScene = () => {
  const z18 = faceById('bds-z18-pg')
  const pxPerMm = 4.6
  return render({
    face: { ...z18, bulls: z18.bulls?.slice(0, 10) },
    bulls: true,
    camera: {
      width: 1400,
      height: 800,
      pxPerMm,
      depth: 5,
      at: { x: 700 - 57.15 * pxPerMm, y: 400 + 142.9 * pxPerMm },
    },
    line: 0.3,
    noise: 2,
    holes: sheetHoles.map((h) => ({ ...h, diameter: 7.82 })),
    holeGrey: 100,
    torn: true,
  })
}

/** The photo of the sheet, and the share of its width and height at which each hole lies. */
export const sheetPhoto = async (): Promise<{ file: PhotoFile; at: { x: number; y: number }[] }> => {
  const { image, h } = sheetScene()
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return {
    file: jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'sheet.jpg'),
    at: sheetHoles.map((o) => project(h, o)).map((p) => ({ x: p.x / image.width, y: p.y / image.height })),
  }
}

/** The BDS sheet Z2 with three holes by each of its five bulls. */
export const fiveBullsPhoto = async (): Promise<PhotoFile> => {
  const z2 = faceById('bds-z2-50m-zf')
  const off = [
    { x: 13, y: 16 },
    { x: -19, y: 4 },
    { x: 7, y: -23 },
  ]
  const { image } = render({
    face: z2,
    bulls: true,
    camera: { width: 2400, height: 2300, pxPerMm: 4.2, tilt: 2, depth: 4 },
    line: 0.4,
    noise: 2,
    holes: (z2.bulls ?? []).flatMap((b) =>
      off.map(({ x, y }) => ({ x: b.x.value + x, y: b.y.value + y, diameter: 5.69 })),
    ),
    holeGrey: 110,
    torn: true,
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'five-bulls.jpg')
}

/** What lies on `pistolPhoto`, mm from the centre of the target: 4.5 mm holes in the black, one on the paper outside the rings, a pin in the corner, drawn like a hole, and holes in the backstop; and a flat spot in the black, wider than a hole, which the search leaves to check. */
export const pistolSheet = {
  shots: [
    { x: 10, y: 8 },
    { x: -14, y: 12 },
    { x: 18, y: -13 },
    { x: -7, y: -18 },
    { x: 5, y: 23 },
  ],
  miss: { x: -79, y: -72 },
  pin: { x: 77, y: 77 },
  dot: { x: 20, y: 4 },
  backstop: [
    { x: 105, y: 40 },
    { x: 112, y: 35 },
    { x: 101, y: -30 },
    { x: -108, y: 20 },
    { x: -104, y: -45 },
  ],
} as const

const pistol = render({
  face: faceById('issf-10m-air-pistol'),
  camera: { width: 1200, height: 900, pxPerMm: 4.5, roll: 2, depth: 5 },
  line: 0.3,
  noise: 2,
  holes: [
    ...[...pistolSheet.shots, ...pistolSheet.backstop].map((h) => ({ ...h, diameter: 4.5 })),
    ...[pistolSheet.miss, pistolSheet.pin].map((p) => ({ ...p, diameter: 4.5, grey: 25 })),
  ],
  holeGrey: 205,
  torn: true,
  marks: [{ ...pistolSheet.dot, width: 7, height: 3, grey: 150, round: true }],
  sheet: { box: [-85, -85, 85, 85], background: 95 },
})

/** The share of the photo's width and height at which a point of the air pistol target (mm) lies. */
export const onPistolPhoto = (p: { x: number; y: number }): { x: number; y: number } => {
  const q = project(pistol.h, p)
  return { x: q.x / pistol.image.width, y: q.y / pistol.image.height }
}

/** The 10 m air pistol target on a backstop, with what `pistolSheet` lists. */
export const pistolPhoto = async (): Promise<PhotoFile> => {
  const { data, width, height } = pistol.image
  const sheet = sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'pistol.jpg')
}

/** The Bisley target on a photo that is made smaller for the search, with 7.82 mm holes that are 5 px wide on the photo itself. */
export const farPhoto = async (): Promise<PhotoFile> => {
  const pxPerMm = 5 / 7.82
  const { image } = render({
    face: faceById('bdmp-bisley-400yd'),
    camera: { width: 3000, height: 2250, pxPerMm },
    line: 2 / pxPerMm,
    noise: 2,
    holes: drawnHoles.map(({ x, y }) => ({ x: 6 * x, y: 6 * y, diameter: 7.82 })),
    holeGrey: 205,
    torn: true,
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'far.jpg')
}

/** The rifle target with no hole. */
export const blankPhoto = (): Promise<PhotoFile> => filled('issf-50m-rifle', [], 900, 0.3)

/** The BDMP Bisley 400 yd target with no hole. */
export const bisleyPhoto = (): Promise<PhotoFile> => filled('bdmp-bisley-400yd', [], 900, 1)

/** The rifle target as a phone saves it: 12 MP, stored lying on its side with the EXIF orientation that turns it upright. */
export const phonePhoto = async (): Promise<PhotoFile> =>
  jpeg(
    await sharp(await drawn().resize(4032, 3024).png({ compressionLevel: 1 }).toBuffer())
      .rotate(-90)
      .withMetadata({ orientation: 6 })
      .jpeg({ quality: 90 })
      .toBuffer(),
    'phone.jpg',
  )

const disc = (x: number, y: number, r: number, fill: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`

/** The same with a torn edge, as a hole in paper has. */
const tornDisc = (x: number, y: number, r: number, fill: string) => {
  const edge = Array.from({ length: 72 }, (_, i) => {
    const [dx, dy] = [Math.cos((i * Math.PI) / 36), Math.sin((i * Math.PI) / 36)]
    const reach = r * tornEdge(dx, dy, x + 2 * y)
    return `${(x + reach * dx).toFixed(1)},${(y + reach * dy).toFixed(1)}`
  })
  return `<polygon points="${edge.join(' ')}" fill="${fill}"/>`
}

/** A pale sheet with a 1 euro coin (23.25 mm, 8 px per mm) and three holes, or `holesAt` (px, the third value is the radius of one that is not 31): a scale without a face, so the aim point is still to be set. Of a coin with another `middle` the search is not sure which one it is. */
export const coinPhoto = async (
  holesAt: readonly (readonly [number, number, number?])[] = [
    [300, 250],
    [520, 420],
    [260, 640],
  ],
  middle = '#bec0c2',
): Promise<PhotoFile> => {
  const coin = [disc(900, 600, 93, '#9f8b50'), disc(900, 600, 87.4, '#ccb266'), disc(900, 600, 65.1, middle)]
  const holes = holesAt.map(([x, y, r = 31]) => tornDisc(x, y, r, '#2a2622'))
  const paper = '<rect width="1200" height="900" fill="#e8e5dd"/>'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">${[paper, ...coin, ...holes].join('')}</svg>`
  return jpeg(await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer(), 'coin.jpg')
}

/** The same sheet with a coin of one colour. */
export const plainCoinPhoto = (): Promise<PhotoFile> => coinPhoto(undefined, '#ccb266')

/** A pale sheet with five holes and nothing printed on it. */
export const barePhoto = async (): Promise<PhotoFile> => {
  const at = [300, 250, 520, 420, 260, 640, 700, 300, 640, 610]
  const holes = at.flatMap((x, i) => (i % 2 === 0 ? [tornDisc(x, at[i + 1] ?? 0, 14, '#2a2622')] : []))
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900"><rect width="1200" height="900" fill="#e8e5dd"/>${holes.join('')}</svg>`
  return jpeg(await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer(), 'bare.jpg')
}

const pair = (x: number, y: number, apart: number) => [[x, y] as const, [x + apart, y] as const]

/** One hole alone, three pairs that overlap more and more and five wide openings, of which the search marks too few and leaves out one as a likely hole. */
export const clumpPhoto = (): Promise<PhotoFile> => {
  return coinPhoto([
    [520, 520],
    ...pair(120, 120, 16),
    ...pair(360, 120, 19),
    ...pair(600, 120, 22),
    [120, 420, 42],
    [320, 420, 43],
    [700, 420, 44],
    [120, 700, 45],
    [320, 700, 46],
  ])
}

/** A sheet that fills the photo, with no catalogue face, no object and no paper edge. */
export const plainPhoto = (): PhotoFile =>
  jpeg(
    readFileSync(
      join(import.meta.dirname, '../../../packages/target-recognition/test/fixtures/target-photos/scan-light.jpg'),
    ),
    'plain.jpg',
  )

/** The pistol target with one torn hole of ten 9.03 mm bullets, about `x`, `y` mm from its middle: fewer marks than that are found in it. */
export const tornPhoto = async (x: number, y: number): Promise<PhotoFile> => {
  const around = (n: number, far: number, turn: number) =>
    Array.from({ length: n }, (_, i) => ({
      x: x + far * Math.cos((i * 2 * Math.PI) / n + turn),
      y: y + far * Math.sin((i * 2 * Math.PI) / n + turn),
      diameter: 9.03,
    }))
  const { image } = render({
    face: faceById('issf-25m-precision-50m-pistol'),
    line: 0.4,
    noise: 2,
    holes: [{ x, y, diameter: 9.03 }, ...around(6, 9.2, 0.2), ...around(3, 5.5, 0.7)],
    holeGrey: 205,
    torn: true,
    camera: { width: 1500, height: 1500, pxPerMm: 5.4, tilt: 3, depth: 4 },
    sheet: { box: [-130, -130, 130, 130], background: 95 },
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const sheet = sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha()
  return jpeg(await sheet.jpeg({ quality: 90 }).toBuffer(), 'torn.jpg')
}

/** The points of aim on `patchPhoto`, px of its 1500 × 1800. */
export const patches = [
  { x: 330, y: 330 },
  { x: 1130, y: 310 },
  { x: 740, y: 820 },
  { x: 340, y: 1380 },
  { x: 1140, y: 1400 },
] as const

/** Five holes at each of them, px from it, clear of each other. */
const patchHoles = [
  { x: 90, y: -60 },
  { x: 130, y: 10 },
  { x: 40, y: -130 },
  { x: -70, y: -90 },
  { x: 100, y: 90 },
] as const

/** A pale sheet with the first `n` patches in `colour` and five 7.8 mm holes at each, 5 px per mm; with a 1 euro coin on it the photo gives its scale. */
export const patchPhoto = async (hasCoin = true, n = 5, colour = '#e8590c'): Promise<PhotoFile> => {
  const coin = [disc(740, 1500, 58, '#9f8b50'), disc(740, 1500, 54.6, '#ccb266'), disc(740, 1500, 40.7, '#bec0c2')]
  const used = patches.slice(0, n)
  const stuck = used.map(({ x, y }) => disc(x, y, 60, colour))
  const holes = used.flatMap((p, i) =>
    patchHoles.map((h, k) => tornDisc(p.x + h.x + 4 * i, p.y + h.y + 3 * k, 19.5, '#2a2622')),
  )
  const paper = '<rect width="1500" height="1800" fill="#e8e5dd"/>'
  const all = [paper, ...(hasCoin ? coin : []), ...stuck, ...holes].join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1800">${all}</svg>`
  return jpeg(await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer(), 'patches.jpg')
}

/** `file` as if taken in too little light. */
export const darkened = async (file: PhotoFile): Promise<PhotoFile> => ({
  ...file,
  buffer: await sharp(file.buffer).linear(0.25).jpeg({ quality: 92 }).toBuffer(),
})
