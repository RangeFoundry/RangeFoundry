import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyMatrix, invertMatrix, type Point } from '@rangefoundry/shot-groups'
import { nth, seededUniforms } from '@rangefoundry/statistics'
import { expect, it } from 'vitest'
import { onnxRun } from '../scripts/holdout-gate.mts'
import { detectHoles, type HoleModel, type Mark, measuredScale } from '../src/detect.ts'
import type { RgbaImage } from '../src/image.ts'
import { modelManifest } from '../src/model-manifest.ts'
import { inHole } from './face-render.ts'

// The shipped model on drawn holes with known centres: where the marks lie, and where the app's path looks for them.

const read = (name: string) => readFileSync(join(import.meta.dirname, '..', 'model', name))
const manifest = modelManifest.parse(JSON.parse(read('hole-model-0.4.0-a.json').toString()))
const model: HoleModel = { manifest, run: await onnxRun(read(manifest.file.name)) }

/** 4 x 4 points spread over the px about (x, y). */
const samples = (x: number, y: number): Point[] =>
  Array.from({ length: 16 }, (_, i) => ({ x: x + ((i % 4) - 1.5) / 4, y: y + (Math.floor(i / 4) - 1.5) / 4 }))

/** Dark holes with torn edges, `d` px across, about `centres` (px centers at integers) on the grey `paper` gives, 4 x 4 samples per px. */
function sheet(size: number, d: number, centres: readonly Point[], paper: (x: number) => number): RgbaImage {
  const noise = seededUniforms(3)
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const near = centres.filter((c) => Math.hypot(x - c.x, y - c.y) < d)
      const inside = near.length === 0 ? 0 : samples(x, y).filter((p) => near.some((c) => inHole(p, c, d, true))).length
      const grey = paper(x) + ((38 - paper(x)) * inside) / 16 + 8 * (noise() - 0.5)
      data.set([grey, grey, grey, 255], (y * size + x) * 4)
    }
  return { width: size, height: size, data }
}

/** Centres on an `n` x `n` grid of `pitch` px, each off the grid by up to half a hole. */
function grid(n: number, pitch: number, d: number): Point[] {
  const next = seededUniforms(11)
  return Array.from({ length: n * n }, (_, i) => ({
    x: pitch * (1 + (i % n)) + (next() - 0.5) * d,
    y: pitch * (1 + Math.floor(i / n)) + (next() - 0.5) * d,
  }))
}

/** The marks of a run at 1 px per mm, in px. */
async function marksOn(image: RgbaImage, d: number): Promise<Mark[]> {
  const scale = measuredScale({ x: 0, y: 0 }, { x: 100, y: 0 }, 0.1, { x: 0, y: 0 })
  const toImage = invertMatrix(scale.toTarget)
  const { marks, detector } = await detectHoles(image, scale, { holeDiameter: d / 1000, model })
  expect(detector).toBe('learned')
  // the marks count from the px edges, the sheet is drawn with px centres at integers
  return marks.map((m) => {
    const at = applyMatrix(toImage, m)
    return { ...m, x: at.x - 0.5, y: at.y - 0.5 }
  })
}

it.each([16, 40])('puts the marks on the centres of %i px holes, within 0.012 diameters on average', async (d) => {
  const centres = grid(8, 3.5 * d, d)
  const marks = await marksOn(
    sheet(Math.round(31.5 * d), d, centres, () => 228),
    d,
  )
  const off = centres.flatMap((c) => {
    const m = marks.find((k) => Math.hypot(k.x - c.x, k.y - c.y) < d / 2)
    return m ? [{ x: m.x - c.x, y: m.y - c.y }] : []
  })
  expect(off.length).toBeGreaterThanOrEqual(60)
  for (const axis of ['x', 'y'] as const)
    expect(Math.abs(off.reduce((sum, o) => sum + o[axis], 0) / off.length / d)).toBeLessThan(0.012)
})

it('falls back to the classical detector for holes the pixel cap shrinks too far for the model', async () => {
  // 10 px holes on a photo so large that the cap leaves them 8 working px, where the model finds none
  const d = 10
  const centres = grid(5, 100, d)
  const image = sheet(1700, d, centres, () => 228)
  const scale = measuredScale({ x: 0, y: 0 }, { x: 100, y: 0 }, 0.1, { x: 0, y: 0 })
  const { marks, detector } = await detectHoles(image, scale, { holeDiameter: d / 1000, model })
  expect(detector).toBe('classical')
  expect(marks.length).toBeGreaterThanOrEqual(centres.length - 1)
})

it('finds holes the outline of the paper leaves out, on a photo without a face', async () => {
  // the right half of the sheet lies in shadow, so the outline holds the left half only
  const centres = [100, 200, 300].flatMap((y) => [
    { x: 100, y },
    { x: 320, y },
  ])
  const marks = await marksOn(
    sheet(400, 24, centres, (x) => (x < 220 ? 230 : 120)),
    24,
  )
  const shaded = centres.filter((c) => c.x === nth(centres, 1).x)
  expect(shaded.filter((c) => marks.some((m) => Math.hypot(m.x - c.x, m.y - c.y) < 12))).toHaveLength(3)
})
