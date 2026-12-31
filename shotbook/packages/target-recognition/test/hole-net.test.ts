import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { onnxRun } from '../scripts/holdout-gate.mts'
import { holeNet } from '../src/hole-net.ts'

const file = (path: string) => new Uint8Array(readFileSync(new URL(path, import.meta.url)))
const wasm = file('../model/hole-net.wasm')
const model = file('../model/hole-model-0.4.0-a.onnx')

it.each(['0.4.0-b', '0.4.0-a'])('gives the heat map that ONNX Runtime gives, model %s', async (version) => {
  const bytes = file(`../model/hole-model-${version}.onnx`)
  const [own, onnx] = [await holeNet(wasm, bytes), await onnxRun(bytes)]
  // the net works in tiles of 4 px, 12 in a row: smallest maps 13, 1 and 3 px wide; a small picture after a large one
  for (const [width, height] of [
    [208, 80],
    [16, 48],
    [48, 16],
  ] as const) {
    const data = Float32Array.from(
      { length: 3 * width * height },
      (_, i) => (Math.sin(i / 7) + Math.sin(i / 311)) / 4 + 0.5,
    )
    const input = { data, dims: [1, 3, height, width] }
    const [ours, theirs] = [await own(input), await onnx(input)]
    expect(ours.dims).toEqual(theirs.dims)
    const off = ours.data.map((v, i) => Math.abs(v - (theirs.data[i] ?? Number.NaN)))
    expect(Math.max(...off)).toBeLessThan(1e-5)
  }
})

const picture = (width: number, height: number) => ({
  data: new Float32Array(3 * width * height),
  dims: [1, 3, height, width],
})

it('refuses a model file it cannot run, and a picture of another size', async () => {
  // the last bytes of the file are its opset, 17
  const other = model.with(model.length - 1, 18)
  for (const [onnx, why] of [
    [model.subarray(0, 500_000), 'cut off'],
    [model.subarray(0, -1), 'cut off'],
    [other, 'opset 18, not 17'],
    [file('./fixtures/decode-parity/dark-disks.onnx'), 'other layers'],
  ] as const)
    await expect(holeNet(wasm, onnx)).rejects.toThrow(why)
  const run = await holeNet(wasm, model)
  await expect(run(picture(24, 16))).rejects.toThrow('no room for 24 x 16')
  await expect(run({ ...picture(16, 16), dims: [1, 3, 16, 32] })).rejects.toThrow('one picture')
})
