import { expect, it } from 'vitest'
import { freeSpot, pinched } from '../src/photo-window.ts'

const size = { width: 100, height: 200 }
const view = { x: 0, y: 0, w: 100 }

it('keeps the point between the fingers under them while they spread and move', () => {
  // 200 screen px wide: the point at (100, 100) px is (50, 50); twice as large it goes to (120, 90)
  const part = pinched(view, size, { by: 2, from: { x: 100, y: 100 }, to: { x: 120, y: 90 } }, 200)
  expect(part.w).toBe(50)
  expect(part.x + (120 * part.w) / 200).toBeCloseTo(50, 12)
  expect(part.y + (90 * part.w) / 200).toBeCloseTo(50, 12)
})

it('shows no more than the whole, and enlarges 16 times at most', () => {
  const middle = { x: 100, y: 100 }
  expect(pinched(view, size, { by: 0.5, from: middle, to: { x: 0, y: 0 } }, 200)).toEqual(view)
  expect(pinched(view, size, { by: 100, from: middle, to: middle }, 200).w).toBe(100 / 16)
})

it('puts the buttons on the photo in a corner where they and the room around them cover no mark, or nowhere', () => {
  const box = { width: 300, height: 400 }
  expect(freeSpot([], box)).toMatchObject({ flexDirection: 'row', right: 0, bottom: 0 })
  // beside the buttons, but in their room, which takes no tap for the photo
  const inCorner = [
    { x: 142, y: 335, r: 8 },
    { x: 10, y: 390, r: 8 },
  ]
  expect(freeSpot(inCorner, box)).toMatchObject({ right: 0, top: 0 })
  const all = [0, 100, 200, 300].flatMap((x) => [0, 100, 200, 300, 400].map((y) => ({ x, y, r: 40 })))
  expect(freeSpot(all, box)).toBeUndefined()
})
