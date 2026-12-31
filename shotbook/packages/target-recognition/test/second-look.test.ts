import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { expect, it } from 'vitest'
import { detectHoles } from '../src/detect.ts'
import { matchHoles } from '../src/hole-matching.ts'
import { holeNet } from '../src/hole-net.ts'
import type { InferencePort } from '../src/inference-port.ts'
import { modelManifest } from '../src/model-manifest.ts'
import { withSecondLook } from '../src/second-look.ts'

const model = (file: string) => readFileSync(join(import.meta.dirname, '..', 'model', file))
const manifest = modelManifest.parse(JSON.parse(model('hole-model-0.4.0-a.json').toString()))
const run = await holeNet(model('hole-net.wasm'), model(manifest.file.name))

// drawn by test/fixtures/target-photos/make.mts
const dir = join(import.meta.dirname, 'fixtures', 'target-photos')
type Fixture = { pxPerMm: number; visibleDiameterPx: number; holes: { x: number; y: number }[] }
const { photos } = JSON.parse(readFileSync(join(dir, 'holes.json'), 'utf8')) as { photos: Record<string, Fixture> }

async function open(file: 'phone-black.jpg' | 'phone-night.jpg' | 'scan-light.jpg') {
  const { pxPerMm = 0, visibleDiameterPx = 0, holes = [] } = photos[file] ?? {}
  const { data, info } = await sharp(join(dir, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const image = { width: info.width, height: info.height, data: new Uint8ClampedArray(data) }
  const pxPerM = pxPerMm * 1000
  return { image, pxPerM, holeDiameter: visibleDiameterPx / pxPerM, holes }
}

/** The app's search with no bullet stated, in px. */
async function searched(file: Parameters<typeof open>[0]) {
  const { image, pxPerM, holeDiameter, holes } = await open(file)
  const target = { toTarget: [1, 0, 0, 0, 1, 0, 0, 0, 1] as const, pxPerM }
  const { marks, missed } = await detectHoles(image, target, { model: { manifest, run } })
  const { matched, false: wrong } = matchHoles(marks, holes, holeDiameter * pxPerM)
  return { matched, wrong, sure: marks.filter((m) => m.sure).length, missed: missed.length }
}

it('adds the holes with only a faint rim on very dark black, to check, and marks ordinary black as before', async () => {
  // three holes on the paper, and eight on the black that only the second look sees
  expect(await searched('phone-black.jpg')).toEqual({ matched: 11, wrong: 0, sure: 3, missed: 0 })
  expect(await searched('phone-night.jpg')).toEqual({ matched: 10, wrong: 0, sure: 10, missed: 0 })
})

it('takes no noise for tiny holes on a small scan with a scale but no face', async () => {
  expect(await searched('scan-light.jpg')).toEqual({ matched: 7, wrong: 0, sure: 7, missed: 0 })
})

it('looks again on very dark black only, and keeps what was found when that fails', async () => {
  let looks = 0
  const broken: InferencePort = {
    propose: async () => {
      looks++
      throw new Error('no room')
    },
  }
  const found = { proposals: [], flagged: [] }
  for (const [file, times] of [
    ['phone-night.jpg', 0],
    ['phone-black.jpg', 1],
  ] as const) {
    const { image, pxPerM, holeDiameter } = await open(file)
    const request = { image, pxPerM, expectedHoleDiameter: holeDiameter }
    expect(await withSecondLook(broken, request, found)).toBe(found)
    expect(looks).toBe(times)
  }
  // no memory for the raised copy: the look fails before the model runs
  const { image, pxPerM, holeDiameter } = await open('phone-black.jpg')
  Object.defineProperty(image.data, 'length', { value: Number.MAX_SAFE_INTEGER })
  expect(await withSecondLook(broken, { image, pxPerM, expectedHoleDiameter: holeDiameter }, found)).toBe(found)
  expect(looks).toBe(1)
})
