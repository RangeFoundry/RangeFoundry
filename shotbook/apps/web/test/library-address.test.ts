import { expect, it } from 'vitest'
import { addressOf, kindOf, stateOf } from '../src/library-address.ts'
import { readAddress } from '../src/read-address.ts'

it('reads back every list state it writes', () => {
  const state = { query: '308 win', sort: 'bullet', page: 3, chosen: { bullet: ['-5', '6-7'], ignition: ['rimfire'] } }
  const address = addressOf('cartridges', state)
  expect(address).toEqual({ q: '308 win', sort: 'bullet', page: 3, bullet: '-5,6-7', ignition: 'rimfire' })
  expect(stateOf(address)).toEqual(state)
})

it('leaves out what is as at first', () => {
  expect(addressOf('cartridges', { query: '', sort: '', page: 1, chosen: { bullet: [] } })).toEqual({})
  expect(addressOf('faces')).toEqual({ kind: 'faces' })
})

it('makes the best of an address typed by hand', () => {
  const address = readAddress({ kind: 'guns', q: 308, page: 'x', bullet: -5, federation: { a: 1 } })
  expect(kindOf(address)).toBe('cartridges')
  expect(stateOf(address)).toEqual({ query: '308', sort: '', page: 1, chosen: { bullet: ['-5'] } })
})
