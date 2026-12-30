import type { Shot } from '@rangefoundry/session-model'
import { groupStats } from '@rangefoundry/session-stats'
import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { textBox } from '../src/label-places.ts'
import { PaperTarget, type PaperTargetProps } from '../src/PaperTarget.tsx'
import { usePlates } from '../src/Plates.tsx'
import { metric, mm, render, TargetScreen } from './render.tsx'

const p = (x: number, y: number, over: Partial<Shot> = {}): Shot => ({ x: mm(x), y: mm(y), ...over })
const view = { cx: 0, cy: 0, r: 50, w: 100, h: 100 }
const all = (at: string) => [...document.querySelectorAll(at)]
const num = (el: Element | undefined, name: string) => Number(el?.getAttribute(name))
const paper = (shots: Shot[], more: Partial<PaperTargetProps> = {}) =>
  render(<PaperTarget label="T" display={metric} shots={shots} hole={mm(4)} view={view} size={95} {...more} />)
const badge = () => {
  const [rect] = all('[data-times] rect')
  const [left, top] = [num(rect, 'x'), num(rect, 'y')]
  return { left, top, right: left + num(rect, 'width'), bottom: top + num(rect, 'height') }
}

describe('shots on one place', () => {
  it('belong to different plates where their holes differ', () => {
    const shots = [p(0, 0, { holeDiameter: mm(1) }), p(0, 0, { holeDiameter: mm(2) }), p(40, 40)]
    render(<TargetScreen {...{ label: 'T', display: metric, mode: 'look', show: ['numbers'], shots, selected: 1 }} />)
    const own = num(all('[data-plate="1"] circle')[0], 'cx')
    expect(own).toBeGreaterThan(0)
    expect(num(all('[data-picked] circle')[0], 'cx')).toBeCloseTo(own)
  })

  it('keep the dashes on paper of the one that does not count, when only the other has a plate', () => {
    paper([p(0, 0), p(0, 0, { excluded: true }), p(2, 0)])
    expect(all('[data-plate]').map((e) => e.getAttribute('data-plate'))).toEqual(['0', '2'])
    expect(all('[data-shot] [stroke-dasharray]')).toHaveLength(1)
  })

  it('keep the second edge of a cold bore that is not the first of them', () => {
    paper([p(0, 0), p(0, 0, { coldBore: true })])
    expect(all('[data-plate="0"] circle')).toHaveLength(2)
  })
})

describe('how many shots lie on one place', () => {
  it.each([
    [48, 48],
    [48, -48],
    [-48, 48],
    [48, 0],
    [0, 48],
  ])('is inside the photo and on no hole, at %i, %i', (x, y) => {
    const photo = { src: 'data:,', left: mm(-50), top: mm(50), width: mm(100), height: mm(100) }
    paper([p(x, y), p(x, y)], { photo, hole: mm(2) })
    const { left, top, right, bottom } = badge()
    expect(Math.max(-left, -top, right, bottom)).toBeLessThan(50)
    const [dx, dy] = [x - Math.min(Math.max(x, left), right), -y - Math.min(Math.max(-y, top), bottom)]
    expect(Math.hypot(dx, dy)).toBeGreaterThan(1)
  })

  it('is under no value of a line', () => {
    const shots = [p(-12, 4), p(-12, 4), p(40, 0), p(-40, 0), p(0, 40), p(0, -40)]
    const stats = groupStats({ id: 'g', name: 'G', aim: p(0, 0), shots })
    render(<TargetScreen {...{ label: 'T', display: metric, shots, stats, show: ['numbers', 'offset'] }} />)
    const [text] = all('[data-values] text')
    const size = num(text, 'font-size')
    const { w, h } = textBox(text?.textContent ?? '', size)
    const [x, y] = [num(text, 'x'), num(text, 'y') - size * 0.36]
    const { left, top, right, bottom } = badge()
    expect(Math.max(left - x - w / 2, x - w / 2 - right, top - y - h / 2, y - h / 2 - bottom)).toBeGreaterThanOrEqual(0)
  })
})

it('leaves the hole of a photo free while two fingers enlarge it', () => {
  const at = { shots: [p(0, 0)], hole: mm(10), face: undefined, onPhoto: true, bull: undefined, base: view }
  const { result, rerender } = renderHook(
    (px: number) => usePlates({ ...at, px, view: { ...view, r: 50 * px }, isWanted: true }),
    { initialProps: 1 },
  )
  // the first step is taken over at once, the second one only when the fingers rest
  for (const px of [0.95, 0.5]) rerender(px)
  const [plate] = result.current
  expect(Math.hypot(plate?.x ?? 0, plate?.y ?? 0) - (plate?.r ?? 0)).toBeGreaterThan(5)
})
