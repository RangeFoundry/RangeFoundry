import { expect, it } from 'vitest'
import { compareCartridgeNames, loadCartridges } from '../src/index.ts'

it('orders a leading number by value, a decimal comma as a point', () => {
  const names = ['5,75 Velodog', '5,7 x 28', '5,6 x 57 R', '5,56 mm FX', '5,45 x 39', '5,45 x 18']
  expect(names.toSorted(compareCartridgeNames)).toEqual([
    '5,45 x 18',
    '5,45 x 39',
    '5,56 mm FX',
    '5,6 x 57 R',
    '5,7 x 28',
    '5,75 Velodog',
  ])
})

it('puts numbered names before the others and orders the rest with numbers by value', () => {
  expect(['Tubb 10', '7,62 x 39', 'Tubb 9', '4 Bore'].toSorted(compareCartridgeNames)).toEqual([
    '4 Bore',
    '7,62 x 39',
    'Tubb 9',
    'Tubb 10',
  ])
})

it('orders the real list by the number a name starts with, the shotgun gauges last', async () => {
  const names = (await loadCartridges()).map((c) => c.name).toSorted(compareCartridgeNames)
  expect(names[0]).toBe('4 Bore Rifle')
  expect(names.indexOf('4,6 X 30')).toBeLessThan(names.indexOf('10,3 Capra'))
  expect(names.at(-1)).toBe('Cal. 410')
})
