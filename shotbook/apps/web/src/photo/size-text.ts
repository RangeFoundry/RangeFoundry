import { type Display, shownTo } from '@rangefoundry/range-ui'

/** `size` as far as it is known: a common bullet stands for all of about its size, so to a whole number of mm, below 6 mm to a half. */
export const roughly = (size: number): number =>
  Math.round(size * (size < 0.006 ? 2000 : 1000)) / (size < 0.006 ? 2000 : 1000)

/** The size of holes in words, no finer than it is known. */
export const sizeText = (display: Display, size: number): string => {
  const inMm = display.units.length.symbol === 'mm'
  return shownTo('length', display, roughly(size), inMm && size >= 0.006 ? 0 : 2 - Number(inMm))
}
