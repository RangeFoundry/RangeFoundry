import { expect, test } from 'vitest'
import type { RgbaImage } from '../src/image.ts'
import { roundPatches } from '../src/round-patches.ts'

type Rgb = readonly [number, number, number]

/** A pale sheet with round spots on it, the later ones on top. */
function sheet(spots: readonly { x: number; y: number; r: number; colour: Rgb }[]): RgbaImage {
  const [width, height] = [900, 1200]
  const data = new Uint8ClampedArray(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const on = spots.findLast((s) => Math.hypot((i % width) - s.x, Math.floor(i / width) - s.y) <= s.r)
    data.set([...(on?.colour ?? [232, 229, 221]), 255], 4 * i)
  }
  return { width, height, data }
}

test('orange and black patches with shots in them are found, holes and pasted holes are not', async () => {
  const patches = [
    { x: 200, y: 220, r: 40, colour: [232, 89, 12] },
    { x: 690, y: 240, r: 40, colour: [232, 89, 12] },
    { x: 220, y: 900, r: 40, colour: [30, 30, 32] },
    { x: 700, y: 920, r: 40, colour: [30, 30, 32] },
  ] as const
  const holes = [
    { x: 230, y: 245 },
    { x: 330, y: 300 },
    { x: 560, y: 180 },
    { x: 670, y: 890 },
  ].map((at) => ({ ...at, r: 11, colour: [70, 66, 62] as const }))
  // white and brown pasters over old holes
  const pasted = [
    { x: 450, y: 560, r: 30, colour: [250, 250, 248] },
    { x: 520, y: 640, r: 30, colour: [214, 204, 184] },
  ] as const
  const image = sheet([...patches, ...holes, ...pasted])
  const found = await roundPatches(image, () => Promise.resolve(true))
  expect(found).toHaveLength(patches.length)
  for (const { x, y, r } of patches) {
    const near = found.find((f) => Math.hypot(f.x - x, f.y - y) < r / 4)
    expect(near?.r).toBeGreaterThan(0.8 * r)
    expect(near?.r).toBeLessThan(1.25 * r)
  }
  expect(await roundPatches(image, () => Promise.resolve(false))).toEqual([])
})
