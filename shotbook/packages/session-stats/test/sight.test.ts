import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { groupStats, sightMove } from '../src/index.ts'

/** The move of shots at these places, mm, at 100 m. */
const moveOf = (places: readonly (readonly [number, number])[]) => {
  const shots = places.map(([x, y]) => ({ x: si<'length'>(x / 1000), y: si<'length'>(y / 1000) }))
  const aim = { x: si<'length'>(0), y: si<'length'>(0) }
  const stats = groupStats({ id: 'g', name: '', distance: si<'length'>(100), aim, shots })
  return sightMove(stats)
}

/** 30 mm left, and as high as low. */
const left = [
  [-20, 12],
  [-25, -9],
  [-30, 3],
  [-35, -14],
  [-40, 8],
] as const

it('moves the hits the other way than they lie, and only across where the height may be chance', () => {
  // left: mean 30 mm, standard error 3.54 mm, so t = 8.5 with 4 degrees of freedom; height: mean 0
  const move = moveOf(left)
  expect(move?.x).toBeCloseTo(0.0003, 9)
  expect(move).not.toHaveProperty('y')
})

it('says neither where the offset may be chance', () => {
  // t = 2.12 of the 2.78 that 4 degrees of freedom need alone, and 3.50 for the first of two
  expect(moveOf(left.map(([x, y]) => [x + 22.5, y]))).toEqual({})
  // t = 3.1: enough for one test, not for the first of two
  expect(moveOf(left.map(([x, y]) => [x + 19, y]))).toEqual({})
})

it('says nothing of fewer than 5 shots, of equal ones, or without a distance', () => {
  expect(moveOf(left.slice(1))).toBeUndefined()
  expect(moveOf(left.map(() => [10, 10]))).toEqual({})
  const { distance: _, ...bare } = groupStats({
    id: 'g',
    name: '',
    aim: { x: si<'length'>(0), y: si<'length'>(0) },
    shots: left.map(([x, y]) => ({ x: si<'length'>(x / 1000), y: si<'length'>(y / 1000) })),
  })
  expect(sightMove(bare)).toBeUndefined()
})
