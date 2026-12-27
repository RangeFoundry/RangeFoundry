/** Whether a photo is too blurred for its holes: how wide its sharpest edges are, as a share of a hole. */
import type { Point } from '@rangefoundry/shot-groups'
import { nth } from '@rangefoundry/statistics'
import { sampleBilinear } from './face-image.ts'
import { cropBox } from './hole-detection.ts'
import type { RgbaImage } from './image.ts'
import { type Box, resample } from './learned-detector.ts'
import { clamp, upperMedian } from './raster-ops.ts'

// Unchecked pixel-buffer reads inside loops whose bounds keep the index in range; module-local so the calls inline.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the loop bounds keep the index in range
const f32 = (a: Float32Array, i: number) => a[i] as number

/** An edge wider than this share of a hole hides holes. */
const LIMIT = 0.25
/** The edges are measured where a hole is this many px across, as the hole model sees it; smaller holes stay as they are. */
const HOLE = 16
/** Motion leaves the edges along it sharp, so edges are judged by direction. */
const DIRECTIONS = 4
/** The least step of an edge, grey levels. */
const STEP = 40
/** The sharpest edges measured per direction, how many are tried for them, and the fewest that tell something. */
const [MOST, TRIED, LEAST] = [60, 1500, 12]

type Grey = { grey: Float32Array; width: number; height: number }
/** A place on an edge, the unit vector towards the lighter side and the slope, grey levels per px. */
type Slope = Point & { dx: number; dy: number; slope: number }

/** The holes the search found, px from the edge of the image, `d` across; without one the whole photo is judged. */
export function isBlurred(image: RgbaImage, marks: readonly (Point & { d: number })[]): boolean {
  const { width, height } = image
  const holePx = marks[0]?.d ?? Math.max(width, height) / 40
  // px are counted from their centres here
  const at = marks.map((m) => ({ x: m.x - 0.5, y: m.y - 0.5 }))
  const box = at.length ? cropBox(at, 3 * holePx, image) : { x0: 0, y0: 0, x1: width, y1: height }
  const shrink = Math.max(1, holePx / HOLE)
  const hole = holePx / shrink
  const grey = greyOf(image, box, shrink)
  // the softest direction counts
  return slopesOf(grey).some((slopes) => (edgeWidth(grey, slopes, hole) ?? 0) > LIMIT * hole)
}

/** The grey levels of `box`, reduced by `shrink`. */
function greyOf(image: RgbaImage, box: Box, shrink: number): Grey {
  const width = Math.max(1, Math.round((box.x1 - box.x0) / shrink))
  const height = Math.max(1, Math.round((box.y1 - box.y0) / shrink))
  const rgb = resample(image, box, { w: width, h: height })
  const n = width * height
  const grey = new Float32Array(n)
  for (let i = 0; i < n; i++) grey[i] = 0.299 * f32(rgb, i) + 0.587 * f32(rgb, n + i) + 0.114 * f32(rgb, 2 * n + i)
  return { grey, width, height }
}

/** The slopes by direction, each over 3 px, which noise of single px moves little; every second px will do. */
function slopesOf({ grey, width, height }: Grey): Slope[][] {
  const found = Array.from({ length: DIRECTIONS }, (): Slope[] => [])
  for (let y = 2; y < height - 2; y += 2)
    for (let x = 2; x < width - 2; x += 2) {
      const at = (dx: number, dy: number) => f32(grey, (y + dy) * width + x + dx)
      const [down, up] = [at(1, 1) - at(-1, -1), at(1, -1) - at(-1, 1)]
      const gx = (down + up + 2 * (at(1, 0) - at(-1, 0))) / 8
      const gy = (down - up + 2 * (at(0, 1) - at(0, -1))) / 8
      const slope = Math.hypot(gx, gy)
      if (slope < 3) continue
      const direction = Math.floor((Math.atan2(gy, gx) / Math.PI + 1) * DIRECTIONS + 0.5) % DIRECTIONS
      nth(found, direction).push({ x, y, dx: gx / slope, dy: gy / slope, slope })
    }
  return found
}

/** The width of the sharpest edges, px: each one's step over its slope; undefined where too few are seen. */
function edgeWidth(grey: Grey, slopes: Slope[], hole: number): number | undefined {
  slopes.sort((a, b) => b.slope - a.slope)
  const reach = clamp(0.6 * hole, 4, 20)
  const widths: number[] = []
  let steepest = 0
  for (const s of slopes.slice(0, TRIED)) {
    // where a photo shows few edges, what is left lies beside them
    if (s.slope < steepest / 2) break
    const step = climb(grey, s, reach, 1) + climb(grey, s, reach, -1)
    if (step < STEP) continue
    steepest ||= s.slope
    widths.push(step / s.slope)
    if (widths.length === MOST) break
  }
  return widths.length >= LEAST ? upperMedian(widths) : undefined
}

/** How far the grey goes on rising (`sign` 1) or falling (-1) from `s`, at most `reach` px away. */
function climb(grey: Grey, { x, y, dx, dy }: Slope, reach: number, sign: 1 | -1): number {
  let most = 0
  const from = sampleBilinear(grey, x, y)
  for (let t = 1; t <= reach; t++) {
    const change = sign * (sampleBilinear(grey, x + sign * t * dx, y + sign * t * dy) - from)
    if (change < most - 2) break
    most = Math.max(most, change)
  }
  return most
}
