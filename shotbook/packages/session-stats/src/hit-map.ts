/** Where many hits lie: the areas in which they are densest, from the hits themselves. */
import type { Point } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { fromHits } from './stats.ts'

type Lines = readonly (readonly Point[])[]

/** The densest places of many hits. */
export interface HitMap {
  hits: readonly Point[]
  centre: Point
  /** The closed lines around the densest half of the hits, m. */
  half: Lines
  /** Those around the densest three quarters. */
  most: Lines
  /** Whether a point lies among the densest three quarters. */
  covers: (p: Point) => boolean
}

/** So many points has the grid along each axis. */
const size = 80

const numbers = Array.from({ length: size }, (_, i) => i)

const meanOf = (values: readonly number[]) => values.reduce((a, v) => a + v, 0) / values.length

function varianceOf(values: readonly number[]): number {
  const mean = meanOf(values)
  return values.reduce((a, v) => a + (v - mean) ** 2, 0) / (values.length - 1)
}

const sdOf = (hits: readonly Point[]) =>
  Math.sqrt((varianceOf(hits.map((p) => p.x)) + varianceOf(hits.map((p) => p.y))) / 2)

const middleOf = (values: readonly number[]) => values.toSorted((a, b) => a - b)[values.length >> 1] ?? 0

/** `hits` without those farther than 4 SD from the middle one: a single hit far off would blur the map of all others. */
function nearOf(hits: readonly Point[]): readonly Point[] {
  const [x, y] = [middleOf(hits.map((p) => p.x)), middleOf(hits.map((p) => p.y))]
  const reach = 4 * sdOf(hits)
  return hits.filter((p) => Math.abs(p.x - x) <= reach && Math.abs(p.y - y) <= reach)
}

/** The values at the points of a grid that starts at `x`, `y`, in rows; 0 at its edge, so that every line closes. */
interface Grid {
  x: number
  y: number
  step: number
  values: Float64Array
}

/** The four points of `grid` around `p`, each with its share of it; none outside the grid. */
function around({ x, y, step }: Omit<Grid, 'values'>, p: Point): { at: number; share: number }[] {
  const [u, v] = [(p.x - x) / step, (p.y - y) / step]
  const [i, j] = [Math.floor(u), Math.floor(v)]
  if (!(i >= 0 && j >= 0 && i < size - 1 && j < size - 1)) return []
  const at = j * size + i
  return [
    { at, share: (1 + i - u) * (1 + j - v) },
    { at: at + 1, share: (u - i) * (1 + j - v) },
    { at: at + size, share: (1 + i - u) * (v - j) },
    { at: at + size + 1, share: (u - i) * (v - j) },
  ]
}

const valueAt = (grid: Grid, p: Point) =>
  around(grid, p).reduce((sum, { at, share }) => sum + (grid.values[at] ?? 0) * share, 0)

/** `values` spread along one axis, whose points are `next` apart, by the weights `kernel`. */
function smoothed(values: Float64Array, kernel: readonly number[], next: number): Float64Array {
  const across = size + 1 - next
  const to = new Float64Array(values.length)
  for (const line of numbers)
    for (const i of numbers) {
      const value = values[line * across + i * next] ?? 0
      if (value === 0) continue
      for (const j of numbers) {
        const at = line * across + j * next
        to[at] = (to[at] ?? 0) + value * (kernel[Math.abs(i - j)] ?? 0)
      }
    }
  return to
}

/** How dense the hits `near` each other are, each spread as a round normal curve with the SD `h`. */
function gridOf(near: readonly Point[], h: number): Grid {
  const [xs, ys] = [near.map((p) => p.x), near.map((p) => p.y)]
  const [left, low] = [Math.min(...xs), Math.min(...ys)]
  const step = (Math.max(Math.max(...xs) - left, Math.max(...ys) - low) + 6 * h) / (size - 1)
  const place = { x: left - 3 * h, y: low - 3 * h, step }
  const counts = new Float64Array(size * size)
  for (const p of near) for (const { at, share } of around(place, p)) counts[at] = (counts[at] ?? 0) + share
  const kernel = numbers.map((k) => Math.exp(-((k * step) ** 2) / (2 * h * h)))
  const values = smoothed(smoothed(counts, kernel, 1), kernel, size)
  for (const i of numbers) for (const at of [i, i * size, i * size + size - 1, (size - 1) * size + i]) values[at] = 0
  return { ...place, values }
}

/** The closed lines around where `grid` reaches `level`, by marching squares. */
function linesAt({ x, y, step, values }: Grid, level: number): Point[][] {
  /** Each cut edge of a square, with the place of the cut and the edge where the line goes on. */
  const cuts = new Map<number, { p: Point; next: number }>()
  const inner = numbers.slice(0, -1)
  for (const j of inner)
    for (const i of inner) {
      const at = j * size + i
      // around the square; an edge has the number of its first point, twice, and one more where it goes up
      const corners = [
        { v: values[at] ?? 0, i, j, edge: 2 * at },
        { v: values[at + 1] ?? 0, i: i + 1, j, edge: 2 * (at + 1) + 1 },
        { v: values[at + size + 1] ?? 0, i: i + 1, j: j + 1, edge: 2 * (at + size) },
        { v: values[at + size] ?? 0, i, j: j + 1, edge: 2 * at + 1 },
      ]
      const sides = corners.flatMap((from, k) => {
        const to = corners[(k + 1) % 4]
        return to && from.v >= level !== to.v >= level ? [{ from, to }] : []
      })
      sides.forEach(({ from, to }, k) => {
        const next = sides[(k + 1) % sides.length]
        if (from.v < level || !next) return
        const part = (from.v - level) / (from.v - to.v)
        const p = {
          x: si<'length'>(x + (from.i + (to.i - from.i) * part) * step),
          y: si<'length'>(y + (from.j + (to.j - from.j) * part) * step),
        }
        cuts.set(from.edge, { p, next: next.from.edge })
      })
    }
  const lines: Point[][] = []
  for (const first of cuts.keys()) {
    const line: Point[] = []
    for (let edge = first, cut = cuts.get(edge); cut; cut = cuts.get(edge)) {
      line.push(cut.p)
      cuts.delete(edge)
      edge = cut.next
    }
    lines.push(line)
  }
  return lines
}

/** The map of `hits`, m, with holes of the diameter `hole`, from {@link fromHits} on: below that its areas come and go by chance. */
export function hitMap(hits: readonly Point[], hole = 0): HitMap | undefined {
  const n = hits.length
  if (n < fromHits) return undefined
  const [xs, ys] = [hits.map((p) => p.x), hits.map((p) => p.y)]
  const near = nearOf(hits)
  // the usual rule for two axes; hits on one point, of a hole nobody knows, are 0.2 mm wide
  const h = Math.max(sdOf(near) * n ** (-1 / 6), hole / 2, 1e-4)
  const grid = gridOf(near, h)
  const own = hits.map((p) => valueAt(grid, p)).toSorted((a, b) => b - a)
  /** Between the last hit of the densest `share` and the next one. */
  const levelOf = (share: number) => {
    const last = own[Math.ceil(n * share) - 1] ?? 0
    return (last + (own.find((v) => v < last * (1 - 1e-9)) ?? 0)) / 2
  }
  const least = levelOf(0.75)
  return {
    hits,
    centre: { x: si(meanOf(xs)), y: si(meanOf(ys)) },
    half: linesAt(grid, levelOf(0.5)),
    most: linesAt(grid, least),
    covers: (p) => valueAt(grid, p) >= least,
  }
}
