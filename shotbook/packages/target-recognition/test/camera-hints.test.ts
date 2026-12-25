import { loadTargetFaces } from '@rangefoundry/range-catalog'
import { describe, expect, it } from 'vitest'
import { brightness, hintFor, outlineOf, tiltOf } from '../src/index.ts'

/** 100 pixels: `n` of them at `other`, the rest at `value`. */
const picture = (value: number, n = 0, other = 0) => Uint8Array.from({ length: 100 }, (_, i) => (i < n ? other : value))

describe('hintFor', () => {
  it('says nothing for a black target on evenly lit paper', () => {
    const target = picture(205, 40, 30)
    expect(hintFor(target, target, 3)).toBeUndefined()
  })

  it('finds a dark picture by its paper, not by a large black area', () => {
    expect(hintFor(picture(60, 40, 15), undefined, undefined)).toBe('dark')
    expect(hintFor(picture(30, 20, 200), undefined, undefined)).toBeUndefined()
  })

  it('finds blown highlights, but lets a small one pass', () => {
    expect(hintFor(picture(180, 20, 255), undefined, undefined)).toBe('glare')
    expect(hintFor(picture(180, 3, 255), undefined, undefined)).toBeUndefined()
  })

  it('finds motion between two looks, then tilt', () => {
    expect(hintFor(picture(200, 30, 20), picture(200), 40)).toBe('moving')
    expect(hintFor(picture(200), picture(198), 40)).toBe('tilted')
  })
})

it('tiltOf is 0 upright and flat, on either side, and most halfway', () => {
  for (const [beta, gamma] of [
    [90, 0],
    [-90, 0],
    [0, 90],
    [0, 0],
    [180, 0],
  ] as const)
    expect(tiltOf(beta, gamma)).toBeCloseTo(0)
  expect(tiltOf(45, 0)).toBeCloseTo(45)
  expect(tiltOf(70, 0)).toBeCloseTo(20)
})

it('brightness weighs the colours', () => {
  expect([...brightness(new Uint8ClampedArray([255, 255, 255, 255, 0, 255, 0, 255]))]).toEqual([255, 150])
})

it('outlineOf takes the paper, the rings or all bulls, and a square without a face', async () => {
  const faces = await loadTargetFaces()
  const of = (id: string) => outlineOf(faces.find((f) => f.id === id))
  expect(of('bdmp-nr5')).toMatchObject({ round: true })
  expect(of('bdmp-nr5').width).toBe(of('bdmp-nr5').height)
  expect(of('bdmp-1500-reduced')).toEqual({ width: 300, height: 630, round: false })
  const moving = of('issf-10m-moving-target')
  expect(moving.round).toBe(false)
  expect(moving.width).toBeGreaterThan(moving.height)
  const ring = { value: 5, diameter: { value: 300 }, height: { value: 450 }, shape: 'stadium' } as const
  const oval = { rings: [ring], blackDiameter: { value: 200 } }
  expect(outlineOf(oval)).toEqual({ width: 300, height: 450, round: false })
  expect(outlineOf({ ...oval, blackHeight: { value: 500 } }).height).toBe(500)
  expect(outlineOf(undefined)).toEqual({ width: 1, height: 1, round: false })
})
