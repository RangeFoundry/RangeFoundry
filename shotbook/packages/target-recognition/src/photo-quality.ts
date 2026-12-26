/** Says what the photo makes hard for detection, never that a detection is right. Codes only: the app has the words. */
import type { Ellipse } from '@rangefoundry/shot-groups'
import { nth } from '@rangefoundry/statistics'
import { grayGrid, shareInside } from './face-image.ts'
import type { RgbaImage } from './image.ts'
import { clamp } from './raster-ops.ts'

/** What is wrong with the photo; each code stands for one thing to say and one to change when retaking it. */
export type QualityProblem =
  /** No edge of a target or a hole was found. */
  | 'face'
  /** Taken at a slant; `n` degrees. */
  | 'tilt'
  /** The black area and the paper are close in brightness: more light. */
  | 'contrast'
  /** The black zones of the target look grey: less light, no reflection. */
  | 'greyBlack'
  /** Even the brightest part is dim. */
  | 'exposure'
  /** The edges of the target are soft. */
  | 'blur'
  /** A bright reflection covers part of the paper. */
  | 'glare'
  /** One side of the target is much darker than another. */
  | 'shadow'
  /** A bullet hole is small on the photo; `n` px across. */
  | 'resolution'
  /** The photo is small; `n` px on its longer side. */
  | 'photoSize'
  /** The black area is cut off by the edge of the photo. */
  | 'framing'

/** `bad` makes a wrong or missing result likely; `fair` is a note. */
export type QualityLevel = 'fair' | 'bad'

export type QualityIssue = {
  problem: QualityProblem
  level: QualityLevel
  /** The number to name with it, whole: degrees or px. */
  n?: number
}

/** The photo may show only the center or cut the rings, so only the presence of a black zone is used, never a ring, size or extent. */
export type TargetLayout = {
  /** Whether the target has a black zone; absent when the record does not give the zone colors. */
  dark?: boolean | undefined
}

/** The layout of a target face record: a black zone when a ring's fill is black, none when every fill is given and none is. No record: no layout. */
export function layoutOf(
  face: { readonly rings: readonly { readonly fill?: string | undefined }[] } | undefined,
): TargetLayout | undefined {
  if (!face) return undefined
  const fills = face.rings.flatMap((r) => (r.fill ? [r.fill] : []))
  if (fills.includes('black')) return { dark: true }
  return { dark: fills.length > 0 && fills.length === face.rings.length ? false : undefined }
}

/** The photo as the face search saw it: `image` is the photo resized by `scale` (image px per photo px). */
export type PhotoView = {
  image: RgbaImage
  scale: number
  /** The black area found, image px; absent when none was. */
  black?: Ellipse | undefined
  /** The hole diameter on `image`, px, from the scale of a face found for sure; absent without one, and then only a strong blur and a small photo are told. */
  holePx?: number | undefined
  /** The black area may be a thing on the sheet, such as a coin: its contrast is not judged. */
  blackUnsure?: boolean | undefined
  /** The selected target's layout, or the one of the face found for sure; absent: no target known. */
  layout?: TargetLayout | undefined
}

/** Grey levels of the grid the photo is judged on: its longer side in blocks. */
const GRID = 700
/** Grey level of a block without any drawing left in it. */
const SATURATED = 250
/** How far apart two tints of one sheet may lie. */
const SAME_TINT = 0.06
/** The least share of the photo that lit paper covers where the light is judged without a black area. */
const LEAST_LIT = 0.2
/** The least share of the sheet's blocks that one of its four sides needs to be judged. */
const LEAST_SIDE = 0.05

/** The least share of the black area's diameter that a soft edge takes where it hides holes. */
const LEAST_SOFT = 0.01
/** How much steeper than the edge of the black area nothing is on a photo that is soft all over. */
const STEEPER = 1.6

/** Fair and bad limits per measure; the first number is the fair limit. */
const limits = {
  /** Tilt of the black area's plane, degrees (arccos of its axis ratio). */
  tilt: [30, 55],
  /** Paper over black area, grey levels (below). */
  contrast: [80, 45],
  /** Darkest part of a target with a black zone, grey levels (above). */
  greyBlack: [110, 150],
  /** Brightest part of the photo, grey levels (below). */
  exposure: [90, 50],
  /** Width of the black area's edge in holes (above). */
  blur: [0.3, 0.6],
  /** Width of the black area's edge, image px, where no hole size is known (above): a sharp photo of `FACE_LONG` px has 2 to 4. */
  softEdge: [8, 16],
  /** Share of saturated paper (above). */
  glare: [0.04, 0.15],
  /** Largest relative difference of the sheet's grey level between the four sides (above). */
  shadow: [0.25, 0.45],
  /** Hole diameter on the photo, px (below). */
  resolution: [6, 3.5],
  /** Share of the black area inside the photo (below). */
  framing: [0.9, 0.5],
} as const

/** A limit pair with the bad limit above the fair one is passed by a higher value, else by a lower one. */
const levelOf = (value: number, [fair, bad]: readonly [number, number]): QualityLevel | undefined => {
  const past = (limit: number) => (bad > fair ? value > limit : value < limit)
  if (past(bad)) return 'bad'
  return past(fair) ? 'fair' : undefined
}

/** A typed array sorts numbers without a call per pair: the grid has up to half a million. */
const sorted = (v: readonly number[]): Float64Array => Float64Array.from(v).toSorted()

/** Median of the numbers in `v`, NaN when it has none (a bin no ray reached is NaN and left out). */
function median(v: readonly number[]): number {
  const s = sorted(v.filter((x) => !Number.isNaN(x)))
  return s.length ? nth(s, s.length >> 1) : Number.NaN
}

/** Position of a point relative to an ellipse: 1 on its edge, 0 at its middle. */
function ellipseRadius(e: Ellipse, x: number, y: number): number {
  const [dx, dy] = [x - e.centreX, y - e.centreY]
  const [c, s] = [Math.cos(e.angle), Math.sin(e.angle)]
  return Math.hypot((c * dx + s * dy) / e.semiMajor, (-s * dx + c * dy) / e.semiMinor)
}

/** The grey level of px `i`. */
const lumaOf = (data: Uint8ClampedArray, i: number) =>
  0.299 * nth(data, 4 * i) + 0.587 * nth(data, 4 * i + 1) + 0.114 * nth(data, 4 * i + 2)

function lumaAt({ width, height, data }: RgbaImage, x: number, y: number): number {
  const [xc, yc] = [clamp(x, 0, width - 1), clamp(y, 0, height - 1)]
  const [i, j] = [Math.floor(xc), Math.floor(yc)]
  const [i1, j1] = [Math.min(width - 1, i + 1), Math.min(height - 1, j + 1)]
  const [fx, fy] = [xc - i, yc - j]
  const at = (a: number, b: number) => lumaOf(data, b * width + a)
  return at(i, j) * (1 - fx) * (1 - fy) + at(i1, j) * fx * (1 - fy) + at(i, j1) * (1 - fx) * fy + at(i1, j1) * fx * fy
}

/** Median grey level of the first and of the last quarter of a profile. */
const ends = (p: readonly number[]): [number, number] => [
  median(p.slice(0, p.length >> 2)),
  median(p.slice(p.length - (p.length >> 2))),
]

/** Index of the steepest rise of `p` between a quarter and three quarters of its length, and the rise per sample. */
function steepestRise(p: readonly number[]): { at: number; rise: number } {
  const [from, to] = [p.length >> 2, p.length - (p.length >> 2)]
  let [at, rise] = [p.length >> 1, 0]
  for (let i = from; i < to; i++) {
    const g = (nth(p, i + 1) - nth(p, i - 1)) / 2
    if (g > rise) [at, rise] = [i, g]
  }
  return { at, rise }
}

/** Grey levels along the outward normal of the ellipse at parameter `t`, `n` samples `step` px apart about its edge. */
function normalProfile(image: RgbaImage, e: Ellipse, t: number, { n, step }: { n: number; step: number }) {
  const [c, s] = [Math.cos(e.angle), Math.sin(e.angle)]
  const [u, v] = [e.semiMajor * Math.cos(t), e.semiMinor * Math.sin(t)]
  const [nu, nv] = [Math.cos(t) / e.semiMajor, Math.sin(t) / e.semiMinor]
  const [nx, ny] = [c * nu - s * nv, s * nu + c * nv]
  const nl = Math.hypot(nx, ny)
  return Array.from({ length: n }, (_, i) => {
    const o = (i - (n >> 1)) * step
    return lumaAt(image, e.centreX + c * u - s * v + (nx / nl) * o, e.centreY + s * u + c * v + (ny / nl) * o)
  })
}

/** The profile averaged over 5 samples. */
const smooth = (p: readonly number[]) =>
  p.map((_, i) => {
    const w = p.slice(Math.max(0, i - 2), i + 3)
    return w.reduce((a, b) => a + b, 0) / w.length
  })

/** Profiles on 120 normal rays aligned at their steepest point: the 10 to 90 % width of a Gaussian edge, image px, and its steepest rise, grey levels per px; undefined without a step. */
function edgeOf(image: RgbaImage, e: Ellipse): { width: number; slope: number } | undefined {
  const [span, step, rays] = [clamp(0.1 * ((e.semiMajor + e.semiMinor) / 2), 6, 30), 0.25, 120]
  const n = Math.round((2 * span) / step) + 1
  const [sum, count] = [new Float64Array(n), new Float64Array(n)]
  let used = 0
  for (let k = 0; k < rays; k++) {
    const p = normalProfile(image, e, (2 * Math.PI * k) / rays, { n, step })
    const [lo, hi] = ends(p)
    // the black area is darker inside than outside
    if (hi - lo < 25) continue
    const shift = (n >> 1) - steepestRise(smooth(p)).at
    p.forEach((g, i) => {
      const j = i + shift
      if (j < 0 || j >= n) return
      sum[j] = nth(sum, j) + g
      count[j] = nth(count, j) + 1
    })
    used++
  }
  if (used < rays / 4) return undefined
  // bins that fewer than half of the rays reach are left out
  const avg = Array.from({ length: n }, (_, i) =>
    nth(count, i) >= used / 2 ? nth(sum, i) / nth(count, i) : Number.NaN,
  )
  const [lo, hi] = ends(avg)
  const { rise } = steepestRise(avg)
  return rise > 0 && hi > lo ? { width: (hi - lo) / (rise / step), slope: rise / step } : undefined
}

/** Red and blue over green: a shadow leaves them as they are, another material has its own. */
type Tint = { red: number; blue: number }
type Spot = Tint & { g: number; x: number; y: number; rho: number }

/** The blocks of the photo with their place relative to the black area. */
function spotsOf(image: RgbaImage, black: Ellipse | undefined, s: number): Spot[] {
  const { grey, width } = grayGrid(image, s)
  return Array.from(grey, (g, i) => {
    const [x0, y0] = [(i % width) * s, Math.floor(i / width) * s]
    const [x, y] = [x0 + s / 2, y0 + s / 2]
    return { g, x, y, rho: black ? ellipseRadius(black, x, y) : 0, ...tintAt(image, x0, y0, s) }
  })
}

/** The tint of the block of `s` px at (x0, y0). */
function tintAt({ width, height, data }: RgbaImage, x0: number, y0: number, s: number): Tint {
  let [red, green, blue] = [0, 0, 0]
  for (let y = y0; y < Math.min(height, y0 + s); y++)
    for (let x = x0; x < Math.min(width, x0 + s); x++) {
      const k = (y * width + x) * 4
      red += nth(data, k)
      green += nth(data, k + 1)
      blue += nth(data, k + 2)
    }
  return { red: red / Math.max(1, green), blue: blue / Math.max(1, green) }
}

/** Those of `spots` with the tint of `paper`, so not the table or a thing on the sheet; light that saturates has lost its tint. */
function onSheet(spots: readonly Spot[], paper: readonly Spot[]): Spot[] {
  const [red, blue] = [median(paper.map((p) => p.red)), median(paper.map((p) => p.blue))]
  return spots.filter((p) => p.g >= SATURATED || Math.hypot(p.red - red, p.blue - blue) < SAME_TINT)
}

/** Largest relative difference between four sides' grey levels; undefined with fewer than three sides. */
function sidesDifference(levels: readonly number[]): number | undefined {
  const sides = levels.filter((v) => !Number.isNaN(v))
  const top = Math.max(...sides)
  return sides.length >= 3 && top > 0 ? (top - Math.min(...sides)) / top : undefined
}

const quantileOf = (v: readonly number[], p: number) => {
  const s = sorted(v)
  return s.length ? nth(s, Math.min(s.length - 1, Math.floor(p * s.length))) : Number.NaN
}

/** Grey level that counts as lit paper. */
const LIT = 120

/** The four sides of the sheet about `at`, by the grey level that `levelIn` gives; NaN for one with too little of it. */
const sidesOf = (sheet: readonly Spot[], at: { x: number; y: number }, levelIn: (grey: number[]) => number) =>
  [0, 1, 2, 3].map((k) => {
    const side = sheet.filter((p) => (p.x >= at.x ? 1 : 0) + (p.y >= at.y ? 2 : 0) === k)
    return side.length < LEAST_SIDE * sheet.length ? Number.NaN : levelIn(side.map((p) => p.g))
  })

/** The unevenness of the light over the quarters' 90th percentiles, the paper level of any pattern; undefined below three lit quarters, as a black zone may fill the photo. */
function quarterLight(sheet: readonly Spot[], { width, height }: RgbaImage): number | undefined {
  const levels = sidesOf(sheet, { x: width / 2, y: height / 2 }, (grey) => quantileOf(grey, 0.9))
  return levels.filter((v) => v >= LIT).length >= 3 ? sidesDifference(levels) : undefined
}

/** Share of saturated paper among the paper that is lit. Where most of the lit blocks `around` it are saturated, or the open ones are nearly white too, it is a white scan or border and nothing shines on it. */
function glareOf(paper: readonly Spot[], around: readonly Spot[]): number {
  const isLit = (p: Spot) => p.g >= LIT
  const isOpen = (p: Spot) => p.g < SATURATED
  const lit = paper.filter(isLit)
  const open = lit.filter(isOpen)
  const all = around.filter(isLit)
  const white = all.filter(isOpen).length * 2 < all.length || median(open.map((p) => p.g)) > 232
  return lit.length === 0 || white ? 0 : (lit.length - open.length) / lit.length
}

/** The sheet as far as the light is judged on it, and the blocks it was picked from. Around a black area in frame it is a ring (1.12 to 1.4 radii), as a white zone inside does not count; else the lit paper of the whole photo, where there is enough of it: a black zone may fill the photo. */
function paperOf(spots: readonly Spot[], black: Ellipse | undefined): { ring: Spot[]; paper: Spot[]; from: Spot[] } {
  // right beside the black area is the sheet
  const between = (lo: number, hi: number) => spots.filter((p) => black && p.rho >= lo && p.rho <= hi)
  const around = between(1.12, 1.4)
  const ring = onSheet(around, between(1.04, 1.12))
  if (ring.length > 0) return { ring, paper: ring, from: around }
  const lit = spots.filter((p) => p.g >= LIT)
  const isPaper = !black && lit.length >= LEAST_LIT * spots.length
  return { ring, paper: isPaper ? onSheet(spots, lit) : [], from: [...spots] }
}

/** Exposure (95th percentile) and dark (darkest 5 %) are always the whole photo's; glare and the light are the sheet's. */
function gridMeasures(image: RgbaImage, black: Ellipse | undefined, s: number) {
  const spots = spotsOf(image, black, s)
  const { ring, paper, from } = paperOf(spots, black)
  const whole = spots.map((p) => p.g)
  const inside = black ? spots.filter((p) => p.rho < 0.8).map((p) => p.g) : []
  const step =
    quantileOf(
      ring.map((p) => p.g),
      0.75,
    ) - quantileOf(inside, 0.2)
  return {
    contrast: Number.isNaN(step) ? undefined : step,
    exposure: quantileOf(whole, 0.95),
    dark: quantileOf(whole, 0.05),
    glare: glareOf(paper, from),
    shadow: black
      ? sidesDifference(sidesOf(ring, { x: black.centreX, y: black.centreY }, median))
      : quarterLight(paper, image),
  }
}

/** The gradient of the grey levels at a px not on the edge of the photo, and its size. */
function slopeAt({ width, data }: RgbaImage, x: number, y: number): { gx: number; gy: number; g: number } {
  const i = y * width + x
  const gx = (lumaOf(data, i + 1) - lumaOf(data, i - 1)) / 2
  const gy = (lumaOf(data, i + width) - lumaOf(data, i - width)) / 2
  return { gx, gy, g: Math.hypot(gx, gy) }
}

/** The grey step of a profile over its steepest slope, px; undefined when the step is below 40 grey levels. */
function stepWidth(p: readonly number[], step: number): number | undefined {
  const [lo, hi] = ends(p)
  if (Math.abs(hi - lo) < 40) return undefined
  // the profile rises along the gradient; a falling one is turned over
  const { rise } = steepestRise(hi > lo ? p : p.map((v) => -v))
  return rise > 0 ? Math.abs(hi - lo) / (rise / step) : undefined
}

/** Width in px of the sharpest edges: steps of 40 grey levels leave thin lines out, so rings alone give no measure; undefined below 20 points. */
function edgeSharpness(image: RgbaImage, hole: number): number | undefined {
  const { width, height } = image
  const [span, step] = [clamp(0.75 * hole, 6, 30), 0.5]
  const n = Math.round((2 * span) / step) + 1
  const points: Array<{ x: number; y: number; gx: number; gy: number; g: number }> = []
  for (let y = 2; y < height - 2; y += 3)
    for (let x = 2; x < width - 2; x += 3) {
      const slope = slopeAt(image, x, y)
      if (slope.g >= 3) points.push({ x, y, ...slope })
    }
  points.sort((a, b) => b.g - a.g)
  const widths: number[] = []
  for (const { x, y, gx, gy, g } of points.slice(0, 6000)) {
    const p = smooth(
      Array.from({ length: n }, (_, i) =>
        lumaAt(image, x + (gx / g) * (i - (n >> 1)) * step, y + (gy / g) * (i - (n >> 1)) * step),
      ),
    )
    const w = stepWidth(p, step)
    if (w !== undefined) widths.push(w)
    if (widths.length >= 300) break
  }
  return widths.length >= 20 ? median(widths) : undefined
}

/** Adds the problem when `value` is past a limit. */
type Add = (problem: QualityProblem, value: number, limit: readonly [number, number], n?: number) => void

/** Contrast or brightness, glare and uneven light. */
function lightIssues(
  add: Add,
  m: ReturnType<typeof gridMeasures>,
  { layout, blackUnsure }: Pick<PhotoView, 'layout' | 'blackUnsure'>,
) {
  if (m.contrast !== undefined && !blackUnsure) add('contrast', m.contrast, limits.contrast)
  // the target has a black zone and the photo may be filled with it: judge the black itself
  else if (layout?.dark === true) add('greyBlack', m.dark, limits.greyBlack)
  // a dark photo may show a black zone alone, so only a target without one makes this a bad level
  else add('exposure', m.exposure, layout?.dark === false ? limits.exposure : [limits.exposure[0], 0])
  add('glare', m.glare, limits.glare)
  if (m.shadow !== undefined) add('shadow', m.shadow, limits.shadow)
}

/** A black area cut by the frame gives no tilt, and with a known target no framing note: the photo may show only the center. */
function shapeIssues(add: Add, black: Ellipse, image: RgbaImage, layout: TargetLayout | undefined) {
  const framed = shareInside(black, image.width, image.height)
  if (framed >= limits.framing[0]) {
    const tilt = (Math.acos(clamp(black.semiMinor / black.semiMajor, 0, 1)) * 180) / Math.PI
    add('tilt', tilt, limits.tilt, Math.round(tilt))
  }
  if (!layout) add('framing', framed, limits.framing)
}

/** Width of the edge of the black area, px, when it is a measure of the whole photo: 0 where something else on it is sharp, as the area may be a soft shadow, and on a black area so large that its holes are too. */
function softEdge(image: RgbaImage, black: Ellipse): number {
  const { width, slope } = edgeOf(image, black) ?? { width: 0, slope: 0 }
  if (width <= limits.softEdge[0] || width < LEAST_SOFT * 2 * black.semiMajor) return 0
  let steeper = 0
  for (let y = 2; y < image.height - 2; y += 3)
    for (let x = 2; x < image.width - 2; x += 3)
      if (slopeAt(image, x, y).g > STEEPER * slope && ++steeper === 20) return 0
  return width
}

/** Soft edges and small holes. The size of a hole tells how soft an edge may be and whether a hole is small: without a face's scale only a photo that is bad for any hole is told. */
function sizeIssues(add: Add, { image, scale, holePx }: PhotoView, black: Ellipse | undefined) {
  if (holePx) {
    const width = (black && edgeOf(image, black)?.width) || edgeSharpness(image, holePx)
    if (width !== undefined) add('blur', width / holePx, limits.blur)
    const px = holePx / scale
    add('resolution', px, limits.resolution, Math.max(1, Math.round(px)))
  } else if (black) add('blur', softEdge(image, black), limits.softEdge)
  if (!black || !holePx) {
    const longPhoto = Math.max(image.width, image.height) / scale
    add('photoSize', longPhoto / 80, limits.resolution, Math.round(longPhoto))
  }
}

/** Worst first; empty is no statement that the holes will be found right. */
export function photoQuality(view: PhotoView): QualityIssue[] {
  const { image, layout } = view
  // an ellipse without an area is none
  const black = view.black && view.black.semiMinor > 0 ? view.black : undefined
  const issues: QualityIssue[] = []
  const add: Add = (problem, value, limit, n) => {
    const level = levelOf(value, limit)
    if (level) issues.push({ problem, level, ...(n === undefined ? {} : { n }) })
  }
  const long = Math.max(image.width, image.height)
  const s = Math.max(1, Math.ceil(long / GRID))
  const m = gridMeasures(image, black, s)
  if (black) shapeIssues(add, black, image, layout)
  if (!black && edgeSharpness(image, long / 80) === undefined) issues.push({ problem: 'face', level: 'bad' })
  sizeIssues(add, view, black)
  lightIssues(add, m, view)
  return issues.toSorted((a, b) => Number(b.level === 'bad') - Number(a.level === 'bad'))
}
