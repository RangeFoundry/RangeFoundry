import { expect, it } from 'vitest'
import { withCentreLook } from '../src/centre-look.ts'
import type { InferencePort, Proposals } from '../src/inference-port.ts'

const image = { width: 400, height: 200, data: new Uint8ClampedArray(400 * 200 * 4) }
const request = { image, pxPerM: 1000, expectedHoleDiameter: 0.01 }
const hole = (x: number, y: number, confidence = 0.9) => ({
  x,
  y,
  confidence,
  diameter: 10,
  clusterSize: 1,
  clusterId: 0,
})
const of = (...proposals: Proposals['proposals']): Proposals => ({ proposals, flagged: [] })

it('adds a hole at each centre without one, never sure, and nothing beside a mark or off the centre', async () => {
  let looks = 0
  const port: InferencePort = {
    propose: async () => {
      looks++
      return of(hole(101, 100, 0.6), hole(103, 100), hole(120, 100), hole(201, 100), hole(296, 100))
    },
  }
  // the first centre is free, the second has a mark, the third one beside it, and the last is not on the photo
  const centres = [100, 200, 300, 500].map((x) => ({ x, y: 100 }))
  const found = of(hole(202, 100, 0.8), hole(290, 100, 0.3))
  const { proposals } = await withCentreLook(port, request, found, centres)
  expect(proposals.map((p) => [p.x, p.confidence])).toEqual([
    [202, 0.8],
    [103, 0.499],
    [290, 0.3],
  ])
  expect(looks).toBe(2)
})

/** A look at `bulls` centres that sees a hole at the first `holes` of them. */
async function lookAt({ bulls, holes }: { bulls: number; holes: number }): Promise<Proposals> {
  const centres = Array.from({ length: bulls }, (_, k) => ({ x: 20 + 25 * k, y: 100 }))
  const port: InferencePort = { propose: async () => of(...centres.slice(0, holes).map((c) => hole(c.x, c.y))) }
  return withCentreLook(port, request, { ...of(), weak: [hole(5, 5)] }, centres)
}

it('marks a hole at every bull of a small sheet, and at some of a large one', async () => {
  expect((await lookAt({ bulls: 6, holes: 6 })).proposals).toHaveLength(6)
  expect((await lookAt({ bulls: 15, holes: 5 })).proposals).toHaveLength(5)
})

it('takes what it sees at many bulls of a large sheet for their printed centre, and keeps the places as likely missed', async () => {
  const { proposals, weak } = await lookAt({ bulls: 15, holes: 6 })
  expect(proposals).toHaveLength(0)
  expect(weak).toHaveLength(7)
})

it('keeps what was found when the look fails', async () => {
  const broken: InferencePort = { propose: () => Promise.reject(new Error('no room')) }
  const found = of()
  expect(await withCentreLook(broken, request, found, [{ x: 100, y: 100 }])).toBe(found)
})
