import sharp from 'sharp'
import { expect, it } from 'vitest'
import { photoQuality } from '../src/photo-quality.ts'
import { defined } from './defined.ts'
import { render, scenes, tilted } from './fixtures/target-photos/scenes.ts'

const scene = defined(scenes.find((s) => s.file === 'phone-light.jpg'))
const { width, height, jpeg: quality } = scene
const raw = { width, height, channels: 3 } as const
const drawn = Buffer.from(render(scene))
const d = scene.caliberMm * scene.visible * scene.pxPerMm
const marks = scene.holes.map((h) => ({ ...tilted(scene, h), d }))

/** What is said of the drawn photo, made as `make.mts` does with another `blur`. */
async function problems(blur: number, found: typeof marks) {
  const jpeg = await sharp(drawn, { raw }).blur(blur).jpeg({ quality }).toBuffer()
  const data = new Uint8ClampedArray(await sharp(jpeg).ensureAlpha().raw().toBuffer())
  return photoQuality({ image: { width, height, data }, scale: 1, marks: found }).map((i) => i.problem)
}

it.each([
  ['with its holes found', marks],
  ['with none found', []],
])('tells a photo too blurred for its holes, and no sharp one, %s', async (_, found) => {
  expect(await problems(5, found)).toEqual(['blur'])
  expect(await problems(scene.blur, found)).toEqual([])
})
