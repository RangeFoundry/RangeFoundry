import { expect, it } from 'vitest'
import { type Hole, type Plates, platesBeside, platesOver } from '../src/plate-places.ts'

/** Where 23 shots at a target lie, mm from its centre, y up. */
const many: readonly (readonly [number, number])[] = [
  [5.5, 113.5],
  [90.9, 92.1],
  [-56.6, 71.9],
  [-108.9, 46.5],
  [32.7, 70.4],
  [-35.6, 44.4],
  [1.3, 33.2],
  [61.3, 17.6],
  [60.9, 7.4],
  [-28.2, 2.9],
  [-17.1, -3.6],
  [9.6, -6.6],
  [45.2, -5.8],
  [51.3, -7.1],
  [118.9, -15.4],
  [12.2, -33.3],
  [-38.7, -40.9],
  [-24.9, -45.6],
  [-63.8, -54.5],
  [37, -44.1],
  [55.3, -31.1],
  [5.7, -73.4],
  [41.7, -75.8],
]
/** Those on a screen, `size` px for the span of `mm` that is in view, with holes of 9 mm. */
const on = (places: typeof many, size: number, mm: number): Hole[] =>
  places.map(([x, y]) => ({ x: (x * size) / mm, y: (y * -size) / mm, r: (4.5 * size) / mm }))
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const standing = ({ at }: Plates) => at.filter((p) => p !== undefined)

/** That each plate is nearest to its own hole, and which are nearer to another one than `least`. */
function check(plates: Plates, holes: readonly Hole[], least: number) {
  for (const [i, p] of plates.at.entries()) {
    const own = holes[i]
    if (!p || !own) continue
    for (const h of holes) expect(far(p, h)).toBeGreaterThanOrEqual(far(p, own))
    for (const q of standing(plates).filter((o) => o !== p)) expect(far(p, q)).toBeGreaterThanOrEqual(least)
  }
}

it.each([358, 288])('gives each of 23 shots a plate on its hole, with no digit covered, %i px wide', (size) => {
  const holes = on(many, size, 265)
  const plates = platesOver(holes)
  if (!plates) throw new Error('no room')
  expect(standing(plates)).toHaveLength(23)
  // the digits are 0.7 radii to each side
  check(plates, holes, plates.r * 1.42)
})

it('puts them beside the holes of a photo, on no hole', () => {
  const holes = on(many, 358, 265)
  const plates = platesBeside(holes, { left: -179, right: 179, top: -179, bottom: 179 })
  if (!plates) throw new Error('no room')
  expect(standing(plates)).toHaveLength(23)
  check(plates, holes, plates.r * 1.8)
  for (const p of standing(plates)) for (const h of holes) expect(far(p, h)).toBeGreaterThan(h.r + plates.r - 2)
})

it('leaves out those without room, and all where that is more than a third', () => {
  // six in one hole beside thirty that stand free
  const free = Array.from({ length: 30 }, (_, i): Hole => ({ x: (i % 6) * 40, y: Math.floor(i / 6) * 40, r: 5 }))
  const torn = Array.from({ length: 6 }, (_, i): Hole => ({ x: 300 + i, y: 300, r: 5 }))
  const some = platesOver([...free, ...torn])
  if (!some) throw new Error('no room')
  expect(standing(some).length).toBeGreaterThanOrEqual(30)
  expect(standing(some).length).toBeLessThan(36)
  const tight = Array.from({ length: 60 }, (_, i): Hole => ({ x: (i % 8) * 9, y: Math.floor(i / 8) * 9, r: 8 }))
  expect(platesBeside(tight, { left: -179, right: 179, top: -179, bottom: 179 })).toBeUndefined()
})
