import { expect, it } from 'vitest'
import { loupePlace } from '../src/Loupe.tsx'

// a target 360 px wide at 0.5 mm per px, from -90 to 90 mm
const view = { x: -90, y: -90, w: 180, h: 180 }
const k = 0.5

it('stands up and left of the finger, and right of it at the left edge', () => {
  expect(loupePlace({ x: 20, y: 20 }, view, k)).toEqual({ x: -22, y: -22, r: 30 })
  expect(loupePlace({ x: -80, y: 20 }, view, k)).toEqual({ x: -38, y: -22, r: 30 })
})

it.each([
  ['a wide target', view],
  ['a narrow one', { x: -25, y: -90, w: 50, h: 180 }],
  ['a low one', { x: -90, y: -25, w: 180, h: 50 }],
])('is whole in the view of %s and leaves the finger free, wherever that is', (_, area) => {
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) {
      const finger = { x: area.x + (area.w * i) / 20, y: area.y + (area.h * j) / 20 }
      const { x, y, r } = loupePlace(finger, area, k)
      expect(x - r).toBeGreaterThanOrEqual(area.x - 1e-9)
      expect(y - r).toBeGreaterThanOrEqual(area.y - 1e-9)
      expect(x + r).toBeLessThanOrEqual(area.x + area.w + 1e-9)
      expect(y + r).toBeLessThanOrEqual(area.y + area.h + 1e-9)
      expect(Math.hypot(x - finger.x, y - finger.y)).toBeGreaterThan(r)
    }
})
