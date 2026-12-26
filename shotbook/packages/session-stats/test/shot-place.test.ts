import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { shotPlace } from '../src/index.ts'

const at = (x: number, y: number) => ({ x: si<'length'>(x / 1000), y: si<'length'>(y / 1000) })
const bull = (x: number, y: number) => ({ x: { value: x }, y: { value: y } })
// record order is not reading order: bull 1 is the upper one
const sheet = { bulls: [bull(0, 0), bull(0, 100), { ...bull(-140, 0), sighter: true }] }

it.each([
  ['its number and the place from its centre', at(2, 97), { bull: 1, sighter: false, x: 0.002, y: -0.003 }],
  ['the lower one', at(-1, 4), { bull: 2, sighter: false, x: -0.001, y: 0.004 }],
  ['a sighting shot, from its own bull too', at(-139, -2), { bull: 1, sighter: true, x: 0.001, y: -0.002 }],
  ['the centre itself', at(0, 100), { bull: 1, sighter: false, x: 0, y: 0 }],
])('says on a sheet of several bulls: %s', (_, shot, place) => {
  expect(shotPlace(sheet, shot)).toEqual(place)
})

it('measures a shot from the bull it is named by, also where the middle of the sheet is nearer', () => {
  const noneInTheMiddle = { bulls: [bull(17.4, 0), bull(-37.6, 0)] }
  expect(shotPlace(noneInTheMiddle, at(8.4, 0))).toEqual({ bull: 2, sighter: false, x: -0.009, y: 0 })
})

it('leaves the place as it is on a face with one bull, and without a face', () => {
  expect(shotPlace({ bulls: [bull(0, 0)] }, at(3, 4))).toEqual({ sighter: false, x: 0.003, y: 0.004 })
  expect(shotPlace({}, at(3, 4))).toEqual({ sighter: false, x: 0.003, y: 0.004 })
})
