import { expect, it } from 'vitest'
import { loupeCorner, loupePlace, loupeSide } from '../src/Loupe.tsx'

const phone = { x: 0, y: 0, width: 390, height: 844 }

it('stays in its corner until the finger comes near, then goes to one above the hand if it can', () => {
  expect(loupeCorner({ x: 200, y: 400 }, phone)).toBe('top left')
  expect(loupeCorner({ x: 60, y: 150 }, phone)).toBe('top right')
  // the finger is clear of the other corner again, which is no reason to go back
  expect(loupeCorner({ x: 60, y: 400 }, phone, 'top right')).toBe('top right')
  expect(loupeCorner({ x: 195, y: 150 }, phone)).toBe('bottom left')
})

it.each([
  ['a phone', phone],
  ['a small one', { x: 0, y: 0, width: 320, height: 568 }],
  ['one on its side, with a notch', { x: 47, y: 0, width: 750, height: 369 }],
  ['a small one on its side', { x: 0, y: 0, width: 568, height: 320 }],
  ['a part of an enlarged page', { x: 90, y: 200, width: 195, height: 422 }],
])('is whole on the screen of %s and leaves the finger free, wherever that is', (_, screen) => {
  const side = loupeSide(screen)
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) {
      const finger = { x: screen.x + (screen.width * i) / 20, y: screen.y + (screen.height * j) / 20 }
      const { x, y } = loupePlace(loupeCorner(finger, screen), screen)
      expect(x).toBeGreaterThanOrEqual(screen.x)
      expect(y).toBeGreaterThanOrEqual(screen.y)
      expect(x + side).toBeLessThanOrEqual(screen.x + screen.width)
      expect(y + side).toBeLessThanOrEqual(screen.y + screen.height)
      const [dx, dy] = [Math.max(x - finger.x, finger.x - x - side, 0), Math.max(y - finger.y, finger.y - y - side, 0)]
      expect(Math.hypot(dx, dy)).toBeGreaterThan(20)
    }
})
