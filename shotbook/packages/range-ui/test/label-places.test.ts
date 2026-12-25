import { expect, it } from 'vitest'
import { around, type Label, placed, textBox } from '../src/label-places.ts'

const view = { x: -50, y: -50, w: 100, h: 100 }
const label = (key: string, circle: { x: number; y: number; r: number }): Label => {
  const of = { text: key, size: 8 }
  return { key, ...of, from: circle, spots: around(circle, of, [0.05, 1, 3]) }
}

it('puts a text up right of its mark, else at the next free place, with a line to one that stands off', () => {
  const mark = { x: 0, y: 0, r: 2 }
  const [alone] = placed([label('1', mark)], [mark], view)
  expect(alone?.at.x).toBeGreaterThan(0)
  expect(alone?.at.y).toBeLessThan(0)
  expect(alone?.line).toBeUndefined()
  // a ring of marks takes every near place
  const ring = Array.from({ length: 12 }, (_, i) => ({ x: 9 * Math.cos(i / 2), y: 9 * Math.sin(i / 2), r: 2 }))
  const [far] = placed([label('1', mark)], [mark, ...ring], view)
  expect(Math.hypot(far?.at.x ?? 0, far?.at.y ?? 0)).toBeGreaterThan(9)
  expect(far?.line).toBeDefined()
})

it('leaves out a text without a free place, and keeps all others inside the view', () => {
  const corner = { x: 49, y: -49, r: 1 }
  const [inside] = placed([label('10', corner)], [corner], view)
  const { w, h } = textBox('10', 8)
  expect((inside?.at.x ?? 99) + w / 2).toBeLessThanOrEqual(50)
  expect((inside?.at.y ?? -99) - h / 2).toBeGreaterThanOrEqual(-50)
  expect(placed([label('1', corner)], [{ x: 0, y: 0, r: 100 }], view)).toEqual([])
})

it('keeps a value clear of every line, however the line runs, and a number where it can', () => {
  const value = { key: 'v', text: '37.51 mm', size: 8 }
  const at = { x: 0, y: 0, r: 0 }
  const free = placed([{ ...value, spots: [at] }], [], view)[0]
  expect(free?.at).toMatchObject({ x: 0, y: 0 })
  const { w, h } = textBox(value.text, value.size)
  // lines right through the wanted place, one that ends in it and one that only cuts a corner
  const lines = [
    { x: -50, y: 0, r: 0.5, to: { x: 50, y: 0 } },
    { x: 0, y: -50, r: 0.5, to: { x: 0, y: 50 } },
    { x: 40, y: 40, r: 0.5, to: { x: 1, y: 1 } },
    { x: w / 2 - 2, y: -h, r: 0.5, to: { x: w / 2 + 4, y: h } },
  ]
  for (const line of lines) {
    const [moved] = placed(
      [{ ...value, spots: [at, { x: 0, y: 30 }, { x: -26, y: 0 }, { x: 0, y: -30 }] }],
      [line],
      view,
    )
    if (!moved) throw new Error('left out')
    for (let k = 0; k <= 1; k += 0.001) {
      const [x, y] = [line.x + (line.to.x - line.x) * k, line.y + (line.to.y - line.y) * k]
      expect(Math.abs(x - moved.at.x) < w / 2 && Math.abs(y - moved.at.y) < h / 2).toBe(false)
    }
    // without another place it is left out
    expect(placed([{ ...value, spots: [at] }], [line], view)).toEqual([])
  }
  // one that ends short of it takes nothing away
  expect(placed([{ ...value, spots: [at] }], [{ x: -50, y: 0, r: 0.5, to: { x: -w, y: 0 } }], view)[0]?.at).toBe(at)
  // a number stays by its shot, on a line when nothing else is free
  const mark = { x: 0, y: 0, r: 2 }
  const net = Array.from({ length: 50 }, (_, i) => ({ x: -50, y: i * 2 - 50, r: 0.5, to: { x: 50, y: i * 2 - 50 } }))
  expect(placed([label('1', mark)], [mark, ...net], view)).toHaveLength(1)
})

/** A line across the view. */
const row = (of: string, y: number) => ({ x: -40, y, r: 0.5, to: { x: 40, y }, of })

it('puts a value only where its own line is the nearest', () => {
  const value = { key: 'v', text: '6.00 mm', size: 8, of: 'own' }
  const lines = [row('own', 0), row('other', 20)]
  // 5 units under its own line, 6 from there to the other; then the other way round
  const [near, far] = [9, 10.5].map((y) => ({ x: 0, y }))
  if (!near || !far) throw new Error('no places')
  expect(placed([{ ...value, spots: [far, near] }], lines, view)[0]?.at).toBe(near)
  expect(placed([{ ...value, spots: [far] }], lines, view)).toEqual([])
})
