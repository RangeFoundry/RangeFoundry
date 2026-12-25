import { loadCartridges } from '@rangefoundry/range-catalog'
import { expect, it } from 'vitest'
import { bulletOf, cartridgesOf, likelyCartridges } from '../src/photo/use-photo.ts'

it('lists the cartridges of about a size, the nearest bullet first, and none without a bullet', async () => {
  const cartridges = await loadCartridges()
  const ids = cartridgesOf([...cartridges, { id: 'none', name: 'None' }], 0.00782)
  const off = ids.map((id) => Math.abs((bulletOf(cartridges.find((c) => c.id === id)) ?? 0) - 0.00782))
  expect(off).toEqual(off.toSorted((a, b) => a - b))
  expect(Math.max(...off)).toBeLessThan(0.001)
  expect(ids).toContain('308-win')
  expect(ids).not.toContain('9-mm-luger')
})

it('offers the pellet first for holes of 4.5 mm, and 22 Long Rifle before a pellet for those of .22', async () => {
  const cartridges = await loadCartridges()
  expect(cartridgesOf(cartridges, 0.0045)[0]).toBe('4-5-mm-diabolo')
  const ids = cartridgesOf(cartridges, 0.0057)
  expect(ids.indexOf('22-long-rifle')).toBeLessThan(ids.indexOf('5-5-mm-diabolo'))
})

it('offers for holes the cartridges that fit first, then those with a bullet up to a quarter larger, those shot before leading each', async () => {
  const cartridges = await loadCartridges()
  const ids = likelyCartridges(cartridges, 0.00782, ['22-long-rifle', '9-mm-luger', '308-win'])
  // holes of a 9 mm bullet can look as small as 7.8 mm, those of a .22 never as large
  expect(ids[0]).toBe('308-win')
  const fitting = cartridgesOf(cartridges, 0.00782)
  expect(ids.slice(0, fitting.length).toSorted()).toEqual(fitting.toSorted())
  expect(ids[fitting.length]).toBe('9-mm-luger')
  expect(ids).not.toContain('22-long-rifle')
  expect(new Set(ids).size).toBe(ids.length)
  expect(likelyCartridges(cartridges, 0.00903, [])).not.toContain('308-win')
  // one shot before does not lead with another size
  const nine = likelyCartridges(cartridges, 0.00903, ['44-rem-mag', '9-mm-luger'])
  expect(nine[0]).toBe('9-mm-luger')
  expect(nine.indexOf('44-rem-mag')).toBeGreaterThan(nine.indexOf('38-special'))
  // the size that stands for .40 to .45
  expect(likelyCartridges(cartridges, 0.0109, ['45-auto'])[0]).toBe('45-auto')
})
