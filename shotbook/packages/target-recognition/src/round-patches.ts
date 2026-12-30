/** Finds the round, evenly coloured patches on a sheet, which people stick or print on it as points of aim: only to suggest them. */
import { buildColorGrid, type ColorGrid, colorGridToImage } from './foreground-grid.ts'
import type { RgbaImage } from './image.ts'

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the rim around the grid keeps the index in range
const i32 = (a: Int32Array, i: number) => a[i] as number

/** A patch on the photo, px. */
export interface RoundPatch {
  x: number
  y: number
  r: number
}

/** On the grid, px; `strong`: how round it is and how far its colour is from that of the paper. */
interface Spot extends RoundPatch {
  score: number
  strong: number
}

/** The longer side of the grid it looks at, px. */
const gridLong = 400
/** The smallest and the largest radius, as a share of the longer side of the photo, and the step from one to the next. */
const radii = { min: 0.02, max: 0.15, by: 1.12 }
/** Points looked at on each circle. */
const around = 24
/** The share of the points of a circle that must be as they should: just inside and outside the edge, farther in, and outside among themselves. */
const share = { edge: 0.66, inside: 0.5, paper: 0.55 }
/** Two colours nearer than `same` are one, farther than `other` two; squares of RGB distances. */
const same = 38 ** 2
const other = 60 ** 2
/** So much nearer in size, as a logarithm, are the patches of one sheet. */
const alike = 0.35
/** A sheet with more is a pattern or print. */
const most = 12

/** Beside the photo: far from every colour. */
const beside = 9999

/** The colours of the grid one after the other, with a rim that saves the test for the edge of the photo. */
function padded({ width, height, r, g, b }: ColorGrid) {
  const long = Math.max(width, height)
  const pad = Math.ceil(radii.max * long * 1.2) + 2
  const row = width + 2 * pad
  const colours = new Int32Array(3 * row * (height + 2 * pad)).fill(beside)
  for (let y = 0; y < height; y++) {
    const to = 3 * ((y + pad) * row + pad)
    for (const [channel, values] of [r, g, b].entries())
      for (let x = 0; x < width; x++) colours[to + 3 * x + channel] = Math.round(values[y * width + x] ?? 0)
  }
  return { width, height, long, pad, row, colours }
}
type Padded = ReturnType<typeof padded>

const apart = (c: Int32Array, a: number, b: number) =>
  (i32(c, a) - i32(c, b)) ** 2 + (i32(c, a + 1) - i32(c, b + 1)) ** 2 + (i32(c, a + 2) - i32(c, b + 2)) ** 2

/** Where the points of a circle lie from its middle. */
const circle = (r: number, row: number) =>
  Int32Array.from({ length: around }, (_, k) => {
    // 7 points on at a time: a bad place shows itself early
    const angle = (14 * Math.PI * k) / around
    return 3 * (Math.round(r * Math.sin(angle)) * row + Math.round(r * Math.cos(angle)))
  })

/** How many points of `ring` around `at` have the colour at `own`. */
function countLike(c: Int32Array, at: number, own: number, ring: Int32Array): number {
  let n = 0
  for (const to of ring) if (apart(c, own, at + to) < same) n++
  return n
}

interface Rings {
  inner: Int32Array
  outer: Int32Array
  deep: Int32Array
}

/** How well a patch of the colour at `own` has its edge between the rings around `at`: at how many points, and how far the two colours are apart there. */
function edgeOf(c: Int32Array, at: number, own: number, { inner, outer }: Rings) {
  let [good, sum] = [0, 0]
  for (let k = 0; k < around && k - good <= (1 - share.edge) * around; k++) {
    const out = at + i32(outer, k)
    const far = apart(c, own, out)
    if (far <= other || i32(c, out) === beside || apart(c, own, at + i32(inner, k)) >= same) continue
    good++
    sum += Math.min(150, Math.sqrt(far))
  }
  return { good, contrast: sum / good }
}

/** The patch around `at`, if one is there: its colour is that of one of three points inside, that of the paper the one of three outside. */
function spotAt(c: Int32Array, at: number, rings: Rings): Pick<Spot, 'score' | 'strong'> | undefined {
  let best: Pick<Spot, 'score' | 'strong'> | undefined
  for (const to of rings.inner.subarray(0, 3)) {
    const own = at + to
    if (i32(c, own) === beside) continue
    const { good, contrast } = edgeOf(c, at, own, rings)
    if (good < share.edge * around || countLike(c, at, own, rings.deep) < share.inside * around) continue
    const isPaper = (o: number) => countLike(c, at, at + o, rings.outer) >= share.paper * around
    if (!rings.outer.subarray(0, 3).some(isPaper)) continue
    const score = good / around + contrast / 500
    if (score > (best?.score ?? 0)) best = { score, strong: (good / around - 0.5) * contrast }
  }
  return best
}

/** The places where a patch of radius `r` may lie. */
function spotsOf({ width, height, long, pad, row, colours }: Padded, r: number): Spot[] {
  const gap = Math.max(1.5, 0.13 * r)
  const hop = Math.max(1, Math.round(r / 10))
  const rings = { inner: circle(r - gap, row), outer: circle(r + gap, row), deep: circle(0.6 * r, row) }
  // of circles in one another the larger one is the patch
  const larger = 0.25 * Math.log(r / long / radii.min)
  const spots: Spot[] = []
  for (let y = Math.ceil(0.8 * r); y < height - 0.8 * r; y += hop)
    for (let x = Math.ceil(0.8 * r); x < width - 0.8 * r; x += hop) {
      const spot = spotAt(colours, 3 * ((y + pad) * row + x + pad), rings)
      if (spot) spots.push({ x, y, r, score: spot.score + larger, strong: spot.strong })
    }
  return spots
}

/** The best of the spots that lie on one another, and of these the ones of one size that are most of the sheet: patches come from one roll. */
function bestOf(spots: readonly Spot[]): Spot[] {
  const kept: Spot[] = []
  for (const s of spots.toSorted((a, b) => b.score - a.score))
    if (kept.every((o) => Math.hypot(s.x - o.x, s.y - o.y) > 0.9 * Math.max(s.r, o.r))) kept.push(s)
  const weight = (all: readonly Spot[]) => all.reduce((sum, s) => sum + s.strong * s.r ** 2, 0)
  const [group = []] = kept
    .map((s) => kept.filter((o) => Math.abs(Math.log(s.r / o.r)) < alike))
    .toSorted((a, b) => weight(b) - weight(a))
  const strongest = Math.max(...group.map((s) => s.strong))
  return group.filter((s) => s.strong > 0.3 * strongest)
}

/** The patches on `image`; none where there are too many to be patches, or once `goesOn`, which is asked before each size, says no. */
export async function roundPatches(image: RgbaImage, goesOn: () => Promise<boolean>): Promise<RoundPatch[]> {
  const grid = buildColorGrid(image, gridLong)
  const all = padded(grid)
  const spots: Spot[] = []
  for (let r = radii.min * all.long; r <= radii.max * all.long; r *= radii.by) {
    if (!(await goesOn())) return []
    spots.push(...spotsOf(all, r))
  }
  const best = bestOf(spots)
  return best.length > most ? [] : best.map((s) => ({ ...colorGridToImage(grid, s), r: s.r * grid.blockSize }))
}
