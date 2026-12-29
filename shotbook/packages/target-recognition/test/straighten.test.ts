import { applyMatrix, type Matrix, type Point, solveHomography } from '@rangefoundry/shot-groups'
import { expect, it } from 'vitest'
import type { RgbaImage } from '../src/index.ts'
import { straightened } from '../src/index.ts'

/** A white photo with a black dot of 4 px at each of `dots`. */
function photo(width: number, height: number, dots: readonly Point[]): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  for (let i = 0; i < width * height; i++) {
    const [x, y] = [(i % width) + 0.5, Math.floor(i / width) + 0.5]
    if (dots.some((dot) => Math.hypot(x - dot.x, y - dot.y) < 4)) data.fill(0, i * 4, i * 4 + 3)
  }
  return { width, height, data }
}

/** The middle of the dark px within `reach` m of `near`, target m. */
function darkAt({ image, left, top, width, height }: ReturnType<typeof straightened>, near: Point, reach: number) {
  const sum = { x: 0, y: 0, n: 0 }
  for (let row = 0; row < image.height; row++)
    for (let column = 0; column < image.width; column++) {
      const p = { x: left + ((column + 0.5) / image.width) * width, y: top - ((row + 0.5) / image.height) * height }
      if ((image.data[(row * image.width + column) * 4] ?? 255) > 128 || Math.hypot(p.x - near.x, p.y - near.y) > reach)
        continue
      sum.x += p.x
      sum.y += p.y
      sum.n += 1
    }
  return { x: sum.x / sum.n, y: sum.y / sum.n }
}

const upright: Matrix = [0.001, 0, -0.2, 0, -0.001, 0.15, 0, 0, 1]
/** A photo taken at an angle: the far edge of a 0.4 × 0.3 m sheet is shorter. */
const tilted = solveHomography(
  [
    { x: 90, y: 40 },
    { x: 310, y: 60 },
    { x: 380, y: 280 },
    { x: 20, y: 260 },
  ],
  [
    { x: -0.2, y: 0.15 },
    { x: 0.2, y: 0.15 },
    { x: 0.2, y: -0.15 },
    { x: -0.2, y: -0.15 },
  ],
)

it.each([
  ['square on', upright],
  ['at an angle', tilted],
])('a hole on a photo taken %s lies where the scale puts its shot', (_, toTarget) => {
  const dots = [
    { x: 150, y: 120 },
    { x: 260, y: 200 },
  ]
  const straight = straightened(photo(400, 300, dots), toTarget, { pxPerM: 1000, longest: 2000 })
  for (const dot of dots) {
    const shot = applyMatrix(toTarget, dot)
    const dark = darkAt(straight, shot, 0.012)
    expect(Math.hypot(dark.x - shot.x, dark.y - shot.y)).toBeLessThan(0.0006)
  }
})

it('is at most as long as asked, and no finer than the photo', () => {
  const small = straightened(photo(400, 300, []), upright, { pxPerM: 1000, longest: 200 })
  expect([small.image.width, small.image.height]).toEqual([200, 150])
  const full = straightened(photo(400, 300, []), upright, { pxPerM: 1000, longest: 2000 })
  expect([full.image.width, full.image.height]).toEqual([400, 300])
  expect(full.left).toBeCloseTo(-0.2)
  expect(full.top).toBeCloseTo(0.15)
  expect(full.width).toBeCloseTo(0.4)
  expect(full.height).toBeCloseTo(0.3)
})

it('gives a part of the target as the whole one has it, and nothing beside the photo', () => {
  const dot = { x: 260, y: 200 }
  const shot = applyMatrix(upright, dot)
  const area = { left: shot.x - 0.03, right: shot.x + 0.03, bottom: shot.y - 0.02, top: shot.y + 0.02 }
  const part = straightened(photo(400, 300, [dot]), upright, { pxPerM: 1000, longest: 2000, area })
  expect([part.image.width, part.image.height]).toEqual([60, 40])
  const dark = darkAt(part, shot, 0.012)
  expect(Math.hypot(dark.x - shot.x, dark.y - shot.y)).toBeLessThan(0.0006)
  const wide = straightened(photo(400, 300, []), upright, { pxPerM: 1000, longest: 2000, area: { ...area, right: 9 } })
  expect(wide.left + wide.width).toBeCloseTo(0.2)
})

it('ends before the horizon of a photo taken at a flat angle', () => {
  // the horizon is the row y = 100 of the photo
  const flat: Matrix = [1, 0, -200, 0, 0, 100, 0, 0.01, -1]
  const straight = straightened(photo(400, 300, []), flat, { pxPerM: 1, longest: 2000 })
  expect(Number.isFinite(straight.width) && Number.isFinite(straight.height)).toBe(true)
  expect(straight.height).toBeLessThanOrEqual(800)
  // the near edge is the narrow one: what lies beside it is not on the photo
  const { width, height, data } = straight.image
  expect(data[(height - 1) * width * 4]).toBe(206)
  expect(data[((height - 1) * width + Math.round(width / 2)) * 4]).toBe(255)
})
