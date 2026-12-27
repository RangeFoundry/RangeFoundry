// Draws public/example/target.jpg, the example target of the first screen: a 50 m rifle target on a plain table with ten .22 holes. Run it again after a change here, then take the pictures of the screens.
import { join, resolve } from 'node:path'
import { loadTargetFaces } from '@rangefoundry/range-catalog'
import sharp from 'sharp'
import { exampleTarget } from '../src/example-target.ts'

const face = (await loadTargetFaces()).find((f) => f.id === exampleTarget.faceId)
const sheet = face?.paper?.width?.value
if (!face || !sheet) throw new Error('The face is not in the catalogue, or has no paper size.')

/** Where the shots are, mm from the middle of the target, y up. */
const shots = [
  [3, 6],
  [-6.5, 1.5],
  [9.5, -3],
  [-2, -9.5],
  [13, 12],
  [-15.5, 10],
  [6, 21],
  [-19, -13],
  [22, -17],
  [-33, 31],
] as const

/** The picture, px, and its scale. */
const [size, pxPerMm] = [1400, 5]

// the same picture at each run
let seed = 7
const random = () => {
  seed = (seed * 16_807) % 2_147_483_647
  return seed / 2_147_483_647
}

/** A ragged round edge of about `r` mm. */
const torn = (x: number, y: number, r: number, rough: number) =>
  Array.from({ length: 26 }, (_, i) => {
    const [at, turn] = [r + (random() - 0.5) * rough, (i / 26) * 2 * Math.PI]
    return `${(x + at * Math.cos(turn)).toFixed(2)},${(-y + at * Math.sin(turn)).toFixed(2)}`
  }).join(' ')

/** The grey smear of the bullet, the torn paper, and the table seen through it. */
const hole = ([x, y]: (typeof shots)[number]) => `
  <circle cx="${x}" cy="${-y}" r="2.8" fill="#6b6863" opacity="0.55"/>
  <polygon points="${torn(x, y, 2.6, 0.5)}" fill="#cbc6bb"/>
  <polygon points="${torn(x, y, 2.2, 0.5)}" fill="#a89f8e"/>`

const black = face.blackDiameter.value / 2
const line = (r: number) => (r > black ? '#1d1d1f' : '#f1eee6')
const rings = face.rings.map(({ diameter: { value } }) => {
  const r = value / 2
  return `<circle r="${r}" fill="none" stroke="${line(r + 0.1)}" stroke-width="0.25"/>`
})
/** The value of each ring but the inner two, between its line and the next, on all four sides. */
const numerals = face.rings.slice(0, 8).flatMap(({ value, diameter }, i) => {
  const inner = face.rings[i + 1]?.diameter.value ?? 0
  // the one across the edge of the black stands on the white
  const r = (diameter.value + (diameter.value > 2 * black ? Math.max(inner, 2 * black) : inner)) / 4
  return [
    [r, 0],
    [-r, 0],
    [0, r],
    [0, -r],
  ].map(([x, y]) => `<text x="${x}" y="${(y ?? 0) + 1.4}" fill="${line(r)}">${value}</text>`)
})

const half = sheet / 2
const view = size / pxPerMm
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-view / 2} ${-view / 2} ${view} ${view}">
  <defs>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <linearGradient id="light" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.1"/><stop offset="1" stop-color="#000" stop-opacity="0.14"/>
    </linearGradient>
  </defs>
  <rect x="-200" y="-200" width="400" height="400" fill="#a1978a"/>
  <g transform="rotate(-1.6)">
    <rect x="${-half + 1.5}" y="${-half + 2}" width="${sheet}" height="${sheet}" fill="#2c2720" opacity="0.6" filter="url(#soft)"/>
    <rect x="${-half}" y="${-half}" width="${sheet}" height="${sheet}" fill="#efeae0"/>
    <circle r="${black}" fill="#262527"/>
    ${rings.join('')}
    <g font-family="Helvetica, Arial, sans-serif" font-size="4" text-anchor="middle">${numerals.join('')}</g>
    ${shots.map(hole).join('')}
  </g>
  <rect x="-200" y="-200" width="400" height="400" fill="url(#light)"/>
</svg>`

/** Grain, as of paper in a photo. */
const grain = Buffer.from(Array.from({ length: size * size }, () => 128 + (random() + random() + random() - 1.5) * 14))

await sharp(Buffer.from(svg))
  .blur(0.7)
  .composite([{ input: grain, raw: { width: size, height: size, channels: 1 }, blend: 'soft-light' }])
  .jpeg({ quality: 78, mozjpeg: true })
  .toFile(join(resolve(import.meta.dirname, '..', 'public', 'example'), 'target.jpg'))
