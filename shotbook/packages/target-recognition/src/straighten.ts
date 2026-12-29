/** The photo as if taken square on, so that it can lie under shots drawn in target coordinates; pure, no React or DOM. */
import { applyMatrix, inv3, type Matrix, type Point } from '@rangefoundry/shot-groups'
import type { RgbaImage } from './image.ts'

/** A picture whose px are a square grid on the target; its place is in target m, x right and y up. */
export interface StraightPhoto {
  image: RgbaImage
  /** The left and the top edge. */
  left: number
  top: number
  width: number
  height: number
}

/** The grey of what the photo does not show. */
const outside = 206

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the callers keep the index inside the image
const at = (d: Uint8ClampedArray, i: number) => d[i] as number

/** The third homogeneous coordinate: its sign changes at the horizon of a tilted photo. */
const depth = (m: Matrix, p: Point) => (m[6] ?? 0) * p.x + (m[7] ?? 0) * p.y + (m[8] ?? 1)

/** A part of the target, m. */
interface Area {
  left: number
  right: number
  bottom: number
  top: number
}

/** The part of the target the photo shows, m; no farther from its middle than the photo is long, where a tilted one runs towards the horizon. */
function shownArea(image: RgbaImage, toTarget: Matrix, pxPerM: number): Area {
  const { width: w, height: h } = image
  const centre = { x: w / 2, y: h / 2 }
  const middle = applyMatrix(toTarget, centre)
  const reach = Math.max(w, h) / pxPerM
  const side = Math.sign(depth(toTarget, centre))
  const near = (v: number, m: number) => Math.min(m + reach, Math.max(m - reach, v))
  const xs: number[] = []
  const ys: number[] = []
  const steps = 64
  for (let i = 0; i <= steps; i++) {
    const [x, y] = [(i / steps) * w, (i / steps) * h]
    for (const edge of [
      { x, y: 0 },
      { x, y: h },
      { x: 0, y },
      { x: w, y },
    ]) {
      if (Math.sign(depth(toTarget, edge)) !== side) continue
      const p = applyMatrix(toTarget, edge)
      xs.push(near(p.x, middle.x))
      ys.push(near(p.y, middle.y))
    }
  }
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) }
}

/** Writes the colour of `image` at `p`, px, to `out` at `o`: bilinear between px centres. */
function sample({ data, width: w, height: h }: RgbaImage, { x, y }: Point, out: Uint8ClampedArray, o: number): void {
  const xc = Math.min(w - 1, Math.max(0, x - 0.5))
  const yc = Math.min(h - 1, Math.max(0, y - 0.5))
  const i = Math.floor(xc)
  const j = Math.floor(yc)
  const fx = xc - i
  const fy = yc - j
  const a = (j * w + i) * 4
  const right = i + 1 < w ? 4 : 0
  const below = j + 1 < h ? w * 4 : 0
  for (let c = 0; c < 3; c++)
    out[o + c] =
      (at(data, a + c) * (1 - fx) + at(data, a + right + c) * fx) * (1 - fy) +
      (at(data, a + below + c) * (1 - fx) + at(data, a + below + right + c) * fx) * fy
}

/** Whether a point, px, is on the photo and before its horizon. */
function onPhoto({ width, height }: RgbaImage, toTarget: Matrix): (p: Point) => boolean {
  const side = Math.sign(depth(toTarget, { x: width / 2, y: height / 2 }))
  return (p) => p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height && Math.sign(depth(toTarget, p)) === side
}

/** What `a` and `b` share. */
const shared = (a: Area, b: Area): Area => ({
  left: Math.max(a.left, b.left),
  right: Math.min(a.right, b.right),
  bottom: Math.max(a.bottom, b.bottom),
  top: Math.min(a.top, b.top),
})

/** `image` seen square on: `toTarget` takes its px (y down) to target m (y up). At most `longest` px on a side, and no finer than the photo; with `area` only that part of the target. */
export function straightened(
  image: RgbaImage,
  toTarget: Matrix,
  { pxPerM, longest, area: wanted }: { pxPerM: number; longest: number; area?: Area | undefined },
): StraightPhoto {
  const all = shownArea(image, toTarget, pxPerM)
  const area = wanted ? shared(all, wanted) : all
  const [wide, high] = [area.right - area.left, area.top - area.bottom]
  const toImage = inv3(toTarget)
  if (!toImage || !(wide > 0) || !(high > 0)) throw new Error('The scale of the photo cannot be turned back.')
  const scale = Math.min(pxPerM, longest / Math.max(wide, high))
  const width = Math.max(1, Math.round(wide * scale))
  const height = Math.max(1, Math.round(high * scale))
  const shown = onPhoto(image, toTarget)
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (let row = 0; row < height; row++) {
    const y = area.top - ((row + 0.5) / height) * high
    for (let column = 0; column < width; column++) {
      const p = applyMatrix(toImage, { x: area.left + ((column + 0.5) / width) * wide, y })
      const o = (row * width + column) * 4
      if (shown(p)) sample(image, p, data, o)
      else data.fill(outside, o, o + 3)
    }
  }
  return { image: { width, height, data }, left: area.left, top: area.top, width: wide, height: high }
}
