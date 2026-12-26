/** The target paper in a photo without a marked region: its light area by Otsu's threshold, as a convex hull. */
import { applyMatrix, invertMatrix, type Matrix, type Point } from '@rangefoundry/shot-groups'
import { nth } from '@rangefoundry/statistics'
import type { RgbaImage } from './image.ts'
import { clamp, components, median1, polygonArea, rectangle } from './raster-ops.ts'

// Unchecked pixel-buffer reads inside loops whose bounds keep the index in range; module-local so the calls inline.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the loop bounds keep the index in range
const f32 = (a: Float32Array, i: number) => a[i] as number
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the loop bounds keep the index in range
const f64 = (a: Float64Array, i: number) => a[i] as number
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the loop bounds keep the index in range
const u8 = (a: Uint8Array | Uint8ClampedArray, i: number) => a[i] as number

/** By photo: the search for the target and each run for the holes ask for it. */
const outlines = new WeakMap<RgbaImage, Point[]>()

/** Own rule: the hull of the largest light area, or the whole photo when that is under a tenth or the two tones differ by less than 40. */
export function paperOutline(image: RgbaImage): Point[] {
  const outline = outlines.get(image) ?? searchedOutline(image)
  outlines.set(image, outline)
  return outline
}

function searchedOutline(image: RgbaImage): Point[] {
  const { width: W, height: H } = image
  const whole = rectangle({ x: 0, y: 0, width: W, height: H })
  const s = Math.max(1, Math.ceil(Math.max(W, H) / 256))
  const [w, h] = [Math.ceil(W / s), Math.ceil(H / s)]
  const lum = luminance(image, { x0: 0, y0: 0, x1: W, y1: H }, { s, w, h })
  const hist = new Float64Array(256)
  for (const v of lum) {
    const bin = Math.round(clamp(v, 0, 255))
    hist[bin] = f64(hist, bin) + 1
  }
  const t = otsu(hist, w * h)
  let [dark, n] = [0, 0]
  for (let v = 0; v <= t; v++) [dark, n] = [dark + v * f64(hist, v), n + f64(hist, v)]
  let [lit, m] = [0, 0]
  for (let v = t + 1; v < 256; v++) [lit, m] = [lit + v * f64(hist, v), m + f64(hist, v)]
  // one tone (noise split in two): no paper to tell from a background
  if (!n || !m || lit / m - dark / n < 40) return whole
  const light = Uint8Array.from(lum, (v) => (v > t ? 1 : 0))
  const parts = components(light, w, h)
  const paper = parts.reduce((a, b) => (b.length > a.length ? b : a), [] as number[])
  if (paper.length < 0.1 * w * h) return whole
  return convexHull(rowEnds(paper, w, s)).map((p) => ({ x: clamp(p.x, 0, W), y: clamp(p.y, 0, H) }))
}

/** Own rule: false when the paper outline of a `width` x `height` image covers 98 percent of it or more, so no paper edge shows to take a sheet size from. */
export const paperEdge = (outline: readonly Point[], width: number, height: number): boolean =>
  polygonArea(outline) < 0.98 * width * height

/** Per row of blocks its first and last block of `paper`, as image px at the outer block edges. */
function rowEnds(paper: readonly number[], w: number, s: number): Point[] {
  const ends = new Map<number, [number, number]>()
  for (const i of paper) {
    const [x, y] = [i % w, Math.floor(i / w)]
    const e = ends.get(y)
    ends.set(y, e ? [Math.min(e[0], x), Math.max(e[1], x)] : [x, x])
  }
  const pts: Point[] = []
  for (const [y, [a, b]] of ends)
    for (const yy of [y, y + 1]) pts.push({ x: a * s, y: yy * s }, { x: (b + 1) * s, y: yy * s })
  return pts
}

const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)

/** One chain of the hull of the sorted `list`, without its last point. */
function half(list: Point[]): Point[] {
  const out: Point[] = []
  for (const q of list) {
    while (out.length >= 2 && cross(nth(out, out.length - 2), nth(out, out.length - 1), q) <= 0) out.pop()
    out.push(q)
  }
  out.pop()
  return out
}

/** Convex hull, counter-clockwise (y down: clockwise on screen), by the monotone chain (A. M. Andrew, 1979). */
export function convexHull(points: Point[]): Point[] {
  const p = points.toSorted((a, b) => a.x - b.x || a.y - b.y)
  return [...half(p), ...half(p.toReversed())]
}

/** Otsu's threshold of a histogram of `n` values: the last bin of the lower class. */
export function otsu(hist: Float64Array, n: number): number {
  let total = 0
  for (let i = 0; i < hist.length; i++) total += i * f64(hist, i)
  let [sumB, wB, best, t] = [0, 0, -1, 0]
  for (let i = 0; i < hist.length; i++) {
    wB += f64(hist, i)
    if (!wB) continue
    const wF = n - wB
    if (!wF) break
    sumB += i * f64(hist, i)
    const between = wB * wF * (sumB / wB - (total - sumB) / wF) ** 2
    if (between > best) [best, t] = [between, i]
  }
  return t
}

/** Luma (ITU-R BT.601 weights, 0..255) of the crop, averaged over s x s blocks. */
function luminance(
  img: RgbaImage,
  { x0, y0, x1, y1 }: { x0: number; y0: number; x1: number; y1: number },
  { s, w, h }: { s: number; w: number; h: number },
) {
  const sum = new Float32Array(w * h)
  const count = new Float32Array(w * h)
  for (let y = y0; y < y1; y++) {
    const row = Math.floor((y - y0) / s) * w
    for (let x = x0; x < x1; x++) {
      const i = (y * img.width + x) * 4
      const j = row + Math.floor((x - x0) / s)
      sum[j] = f32(sum, j) + (0.299 * u8(img.data, i) + 0.587 * u8(img.data, i + 1) + 0.114 * u8(img.data, i + 2))
      count[j] = f32(count, j) + 1
    }
  }
  for (let j = 0; j < w * h; j++) sum[j] = f32(sum, j) / f32(count, j)
  return sum
}

/** The rectangle of least area about the paper's outline (a convex hull, photo px), by its center and longer side: a sheet seen turned is measured along its own edge, not along the photo's axes. One of the hull's edges lies on that rectangle's side. */
export function paperRectangle(hull: readonly Point[]): { centre: Point; long: number } {
  let best = { area: Number.POSITIVE_INFINITY, centre: nth(hull, 0), long: 0 }
  for (let i = 0; i < hull.length; i++) {
    const a = nth(hull, i)
    const b = nth(hull, (i + 1) % hull.length)
    const length = Math.hypot(b.x - a.x, b.y - a.y)
    if (!length) continue
    const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length }
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const p of hull) {
      const pu = p.x * u.x + p.y * u.y
      const pv = p.y * u.x - p.x * u.y
      ;[u0, u1, v0, v1] = [Math.min(u0, pu), Math.max(u1, pu), Math.min(v0, pv), Math.max(v1, pv)]
    }
    const [w, h] = [u1 - u0, v1 - v0]
    if (w * h >= best.area) continue
    const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2]
    best = {
      area: w * h,
      centre: { x: cu * u.x - cv * u.y, y: cu * u.y + cv * u.x },
      long: Math.max(w, h),
    }
  }
  return { centre: best.centre, long: best.long }
}

/** A side of the paper seen on the photo: `beyond` tells whether a point (image px) lies more than `px` image px past it. */
export type PaperSide = { beyond: (p: Point, px: number) => boolean }

/** The face the paper is found from: `toFace` maps image px to mm from its centre, `reach` is how far the print goes on each side of it, mm. */
export type PaperFace = { toFace: Matrix; pxPerMm: number; reach: (direction: Point) => number }

// Own rules, chosen on labelled photos: a side is a straight step in color that most of its length shows the same way.
/** Points looked at along a side, and the share of them that has to show the step. */
const SIDE_POINTS = 40
const SIDE_SHARE = 0.85
/** Least step, grey levels. */
const SIDE_STEP = 14
/** Turns of the sheet against the photo, degrees. */
const SIDE_TURNS = Array.from({ length: 17 }, (_, i) => i - 8)

/** The sides of the paper about a fitted face, each found by itself; none where the paper's edge is off the photo or does not show. */
export function paperSides(image: RgbaImage, face: PaperFace): PaperSide[] {
  const toImage = invertMatrix(face.toFace)
  const gap = Math.max(2.5, 0.006 * Math.max(image.width, image.height)) / face.pxPerMm
  return [0, 90, 180, 270].flatMap((side) => {
    const lines = SIDE_TURNS.flatMap((turn) => {
      const angle = ((side + turn) * Math.PI) / 180
      const n = { x: Math.cos(angle), y: Math.sin(angle) }
      const from = face.reach(n)
      const share = (at: number) => stepShare(image, toImage, { n, at, reach: 0.9 * from, gap })
      // farther out lies the end of what the sheet hangs on
      for (let at = from + gap; at < 1.6 * from; at += gap) if (share(at) >= SIDE_SHARE) return [{ n, at, share }]
      return []
    })
    if (lines.length === 0) return []
    const first = Math.min(...lines.map((l) => l.at))
    const near = lines.filter((l) => l.at <= first + 2 * gap).map((l) => ({ ...l, ...middle(l, gap) }))
    const { n, at } = near.reduce((a, b) => (b.wide > a.wide ? b : a))
    return [
      {
        beyond: (p, px) => {
          const q = applyMatrix(face.toFace, p)
          return q.x * n.x + q.y * n.y > at + px / face.pxPerMm
        },
      },
    ]
  })
}

/** The middle of the offsets about `at` where the step shows, and how many of them there are: most on a line that runs along the edge. */
function middle({ at, share }: { at: number; share: (at: number) => number }, gap: number) {
  const seen = Array.from({ length: 25 }, (_, i) => at + ((i - 8) * gap) / 8).filter((d) => share(d) >= SIDE_SHARE)
  return { at: seen.reduce((a, b) => a + b, 0) / seen.length, wide: seen.length }
}

/** The share of a line's points, off-photo ones counted out, whose color changes across it by `SIDE_STEP` or more the way the whole line does; 0 when less than half of it is on the photo. */
function stepShare(
  image: RgbaImage,
  toImage: Matrix,
  { n, at, reach, gap }: { n: Point; at: number; reach: number; gap: number },
): number {
  const steps: [number, number, number][] = []
  for (let i = 0; i < SIDE_POINTS; i++) {
    const t = reach * ((2 * i + 1) / SIDE_POINTS - 1)
    const on = (d: number) => applyMatrix(toImage, { x: d * n.x - t * n.y, y: d * n.y + t * n.x })
    const [a, b] = [colorAt(image, on(at - gap)), colorAt(image, on(at + gap))]
    if (a && b) steps.push([b[0] - a[0], b[1] - a[1], b[2] - a[2]])
  }
  if (steps.length < SIDE_POINTS / 2) return 0
  const mean = [0, 1, 2].map((c) => median1(steps.map((s) => nth(s, c))))
  const long = Math.hypot(...mean)
  if (long < SIDE_STEP) return 0
  const along = (s: readonly number[]) => s.reduce((sum, v, c) => sum + v * nth(mean, c), 0) / long
  return steps.filter((s) => along(s) >= SIDE_STEP / 2).length / steps.length
}

/** The mean color of the 3 x 3 px about `p`; undefined off the photo. */
function colorAt({ width, height, data }: RgbaImage, p: Point): [number, number, number] | undefined {
  const [x, y] = [Math.floor(p.x), Math.floor(p.y)]
  if (!(x >= 1 && y >= 1 && x < width - 1 && y < height - 1)) return undefined
  const sum: [number, number, number] = [0, 0, 0]
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const i = 4 * ((y + dy) * width + x + dx)
      sum[0] += u8(data, i) / 9
      sum[1] += u8(data, i + 1) / 9
      sum[2] += u8(data, i + 2) / 9
    }
  return sum
}
