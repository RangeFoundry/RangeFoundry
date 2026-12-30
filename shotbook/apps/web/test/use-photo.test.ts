import type { PhotoScale } from '@rangefoundry/photo-marks'
import { loadCartridges, loadTargetFaces } from '@rangefoundry/range-catalog'
import { expect, it } from 'vitest'
import { type FaceHints, faceByBullet, isFaceUnclear } from '../src/photo/face-doubt.ts'
import { sizeRead } from '../src/photo/HoleSize.tsx'
import type { Detection } from '../src/photo/protocol.ts'
import { bulletOf, cartridgesOf, likelyCartridges, type PhotoState } from '../src/photo/use-photo.ts'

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

it('is in doubt between faces of clearly different size, where the holes would be of a bullet on both, and where they are of none', async () => {
  const faces = await loadTargetFaces()
  const on = (
    id: string,
    other: string,
    holeSize?: number,
    { search, ...hints }: FaceHints & { search?: Partial<PhotoScale> } = {},
  ) => {
    const alternatives = faces.filter((f) => f.id === other)
    const scale = { source: 'guessed', face: { id, name: '', approximate: false }, alternatives, ...search }
    const found = holeSize === undefined ? undefined : { holeSize, sizeClear: true }
    return isFaceUnclear({ scale, found } as unknown as PhotoState, faces, hints)
  }
  // 5.6 mm on the smaller one are 7.9 mm on the other
  expect(on('bds-z2-50m-zf', 'bds-z4-100m-zf', 0.0056)).toBe(true)
  expect(on('bds-z2-50m-zf', 'bds-z4-100m-zf')).toBe(true)
  // 9 mm would be 26 mm there
  expect(on('bdmp-nr1-100m', 'issf-300m-rifle', 0.009)).toBe(false)
  // no shot leaves such a hole
  expect(on('bdmp-nr1-100m', 'oesb-100m', 0.026, { search: { weak: true, tooWide: true } })).toBe(true)
  // a musket does, where the search knows of one, and little of a face to see is no doubt of its own
  expect(on('bdmp-nr1-100m', 'oesb-100m', 0.026, { search: { weak: true } })).toBe(false)
  expect(on('bdmp-nr1-100m', 'oesb-100m', 0.0035)).toBe(true)
  // about as large
  expect(on('bdmp-nr1-100m', 'oesb-100m', 0.009)).toBe(false)
  // the bullet fits one of the two, or the session has the face, or the other is the user's own and never used
  const [small, large] = ['bds-z2-50m-zf', 'bds-z4-100m-zf']
  expect(on(small, large, 0.0056, { bullet: 0.0057 })).toBe(false)
  expect(on(small, large, 0.0056, { bullet: 0.0114 })).toBe(true)
  expect(on(small, large, 0.0056, { bullet: 0.00782, last: small })).toBe(true)
  expect(on(small, large, 0.0056, { last: small })).toBe(false)
  expect(on(small, large, 0.0056, { last: large })).toBe(true)
  const shotWith = (...bullets: number[]) => ({ shotWith: new Map([[large, bullets]]) })
  expect(on(small, large, 0.0056, shotWith())).toBe(false)
  // an own face was shot, with a bullet that the holes would be of there, or with none like it
  expect(on(small, large, 0.0056, shotWith(0.0057, 0.00782))).toBe(true)
  expect(on(small, large, undefined, shotWith(0.0057))).toBe(true)
  expect(on(small, large, 0.0056, shotWith(0.0057))).toBe(false)
  const scale = { source: 'guessed', face: { id: small, name: '' }, alternatives: faces.filter((f) => f.id === large) }
  const by = (bullet: number) =>
    faceByBullet({ scale, holeSize: 0.0056, sizeClear: true } as unknown as Detection, faces, bullet)?.id
  expect([0.0057, 0.00782, 0.0114].map(by)).toEqual([undefined, large, undefined])
})

/** A photo with holes of 9 mm on a guessed face, and the size said for them, m. */
const guessedWith = (hole?: number) =>
  ({
    scale: { source: 'guessed', face: { id: 'f', name: '' } },
    found: { holeSize: 0.009, sizeClear: true },
    hole,
  }) as unknown as PhotoState

it('scores by the size of the holes on a guessed face, but not while it is in doubt, nor against a size that is said', () => {
  expect([sizeRead(guessedWith(), false), sizeRead(guessedWith(), true), sizeRead(guessedWith(0.0056), false)]).toEqual(
    [0.009, undefined, undefined],
  )
})
