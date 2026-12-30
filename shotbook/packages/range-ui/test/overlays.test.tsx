import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Shot } from '@rangefoundry/session-model'
import { groupStats } from '@rangefoundry/session-stats'
import { fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { overlayLines } from '../src/GroupOverlay.tsx'
import { type OverlayKey, overlayKeys, TargetOptions, TargetView } from '../src/index.ts'
import { textBox } from '../src/label-places.ts'
import { metric, mm, render, TargetScreen } from './render.tsx'

const p = (x: number, y: number, over: Partial<Shot> = {}): Shot => ({ x: mm(x), y: mm(y), ...over })
const shots = [p(0, 0), p(30, 0), p(0, 40), p(10, 10), p(-45, -45, { excluded: true })]
const group = { id: 'g', name: 'G', aim: p(0, 0), shots }
const face: TargetFace = {
  id: 'one',
  name: 'One',
  federation: 'x',
  rings: [{ value: 10, diameter: { value: 100 } }],
  blackDiameter: { value: 50 },
  events: [],
}

const drawn = (el: Element | null | undefined, ...names: string[]) => names.map((n) => Number(el?.getAttribute(n)) + 0)
const line = (container: HTMLElement, key: OverlayKey) =>
  [...container.querySelectorAll(`[data-overlay="${key}"]`)].at(-1)
const texts = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-values] text')].map((e) => e.textContent?.replaceAll('\u00a0', ' '))

describe('the values on the target', () => {
  it('are drawn where the shots that count lie, with the numbers of the statistics', () => {
    const stats = groupStats(group)
    const { container } = render(
      <TargetView
        label="Target"
        display={metric}
        face={face}
        shots={shots}
        aim={group.aim}
        stats={stats}
        show={overlayKeys}
      />,
    )
    // the drawing has y down
    expect(drawn(line(container, 'extremeSpread'), 'x1', 'y1', 'x2', 'y2')).toEqual([30, 0, 0, -40])
    expect(drawn(line(container, 'offset'), 'x1', 'y1', 'x2', 'y2')).toEqual([0, 0, 10, -12.5])
    expect(drawn(line(container, 'size'), 'x', 'y', 'width', 'height')).toEqual([0, -40, 30, 40])
    expect(drawn(line(container, 'cep'), 'cx', 'cy', 'r')).toEqual([10, -12.5, (stats.cep?.length ?? 0) * 1000])
    const [rx = 0] = drawn(line(container, 'sd1'), 'rx')
    expect(rx).toBeCloseTo((stats.shape?.ellipse?.semiMajor ?? 0) * 1000)
    expect(drawn(line(container, 'sd3'), 'rx')[0]).toBeCloseTo(3 * rx)
    // the place of a text is its middle
    for (const text of container.querySelectorAll('[data-values] text, [data-numbers] text'))
      expect(text.getAttribute('text-anchor')).toBe('middle')
    // the flyer stays, and nothing takes a tap
    expect(container.querySelectorAll('[data-shot]')).toHaveLength(5)
    expect(container.querySelector('[data-group-lines]')?.getAttribute('pointer-events')).toBe('none')
  })

  it('have the size and the turn of the statistics', () => {
    const stats = groupStats(group)
    const e = stats.shape?.ellipse
    const { container } = render(
      <TargetView label="Target" display={metric} face={face} shots={shots} stats={stats} show={overlayKeys} />,
    )
    const r = (stats.meanRadius?.length ?? 0) * 1000
    expect(drawn(line(container, 'meanRadius'), 'cx', 'cy', 'r')).toEqual([10, -12.5, r])
    // from (10, 12.5) to the four shots, worked out by hand
    expect(r).toBeCloseTo((16.008 + 23.585 + 29.262 + 2.5) / 4, 2)
    if (!e) throw new Error('no ellipse')
    const [major, minor] = [e.semiMajor * 1000, e.semiMinor * 1000]
    for (const [key, k] of [
      ['sd1', 1],
      ['sd2', 2],
      ['sd3', 3],
      ['density', 3],
    ] as const) {
      const [rx = 0, ry = 0] = drawn(line(container, key), 'rx', 'ry')
      expect([rx / k, ry / k], key).toEqual([expect.closeTo(major), expect.closeTo(minor)])
      // the group falls from the upper left to the lower right, and so does the drawing, where y and turns go down
      const turn = Number(/rotate\(([-\d.]+)\)/.exec(line(container, key)?.getAttribute('transform') ?? '')?.[1])
      const along = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)] as const
      expect(along[0] * along[1], key).toBeGreaterThan(0.1)
    }
  })

  it('draw shots in one row as a line, not as nothing', () => {
    const row = [p(0, 0), p(20, 0)]
    const { container } = render(
      <TargetView
        label="Target"
        display={metric}
        shots={row}
        stats={groupStats({ ...group, shots: row })}
        show={['sd1']}
      />,
    )
    const [rx = 0, ry = 0] = drawn(line(container, 'sd1'), 'rx', 'ry')
    expect(rx).toBeGreaterThan(5)
    expect(ry).toBeGreaterThan(0)
    expect(ry).toBeLessThan(0.2)
  })
})

const boxes = () => screen.getAllByRole('checkbox').length

/** The target with a group of the shots `own` and what is on. */
const drawing = (own: Shot[], show: readonly OverlayKey[]) =>
  render(
    <TargetView
      label="Target"
      display={metric}
      shots={own}
      aim={group.aim}
      stats={groupStats({ ...group, shots: own })}
      show={show}
    />,
  ).container

describe('the texts of the values', () => {
  it('are the numbers of the statistics', () => {
    expect(texts(drawing(shots, ['extremeSpread', 'offset']))).toEqual(['50.00 mm', '16.01 mm'])
    expect(texts(drawing(shots, ['size']))).toEqual(['↔ 30.00 mm', '↕ 40.00 mm'])
  })

  it.each([
    [p(-13, 15), p(3, 22), p(-4, -9), p(-21, 1), p(15, 10)],
    [p(2, 6), p(-5, -1), p(-9, 15), p(13, 5), p(-2, 5)],
  ])('have no line through them, and no other line nearer than their own (group %#)', (...own) => {
    const container = drawing(own, ['extremeSpread', 'offset', 'numbers'])
    const placedTexts = [...container.querySelectorAll('[data-values] text')]
    expect(placedTexts.length).toBeGreaterThan(0)
    for (const text of placedTexts) {
      const [x = 0, base = 0, size = 0] = drawn(text, 'x', 'y', 'font-size')
      const { w, h } = textBox(text.textContent ?? '', size)
      const y = base - size * 0.36
      /** How far a line runs from the text. */
      const away = (key: OverlayKey) => {
        const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = drawn(line(container, key), 'x1', 'y1', 'x2', 'y2')
        const steps = Array.from({ length: 1001 }, (_, i) => i / 1000)
        const aside = (k: number) => Math.max(Math.abs(x1 + (x2 - x1) * k - x) - w / 2, 0)
        const above = (k: number) => Math.max(Math.abs(y1 + (y2 - y1) * k - y) - h / 2, 0)
        // the cross of the centre belongs to that line, and its arms reach this far from its end
        const arm = Number(container.querySelector('svg')?.getAttribute('viewBox')?.split(' ')[2]) * 0.02 * Math.SQRT2
        return {
          line: Math.min(...steps.map((k) => Math.hypot(aside(k), above(k)))),
          sign: key === 'offset' ? Math.hypot(aside(1), above(1)) - arm : Infinity,
        }
      }
      const isSpread = text.getAttribute('fill') === overlayLines.extremeSpread.colour
      const [near, far]: OverlayKey[] = isSpread ? ['extremeSpread', 'offset'] : ['offset', 'extremeSpread']
      if (!near || !far) throw new Error('no lines')
      const its = away(near)
      expect(its.line).toBeGreaterThan(0)
      expect(Math.min(its.line, its.sign)).toBeLessThan(away(far).line)
    }
  })
})

describe('the values in the result', () => {
  it('lie over the bull a tap goes to, also from all the shots, with those of other bulls drawn pale', async () => {
    const bulls = [-100, 100].map((x) => ({ x: { value: x }, y: { value: 0 } }))
    const sheet = { ...face, bulls }
    const three = [p(-90, 0), p(110, 10), p(90, 0)]
    const stats = groupStats({ ...group, faceId: sheet.id, shots: three }, 0.95, sheet)
    const { container } = render(
      <TargetScreen
        label="Target"
        display={metric}
        face={sheet}
        shots={three}
        stats={stats}
        show={overlayKeys}
        mode="look"
      />,
    )
    const svg = container.querySelector<SVGSVGElement>('svg[role="group"]')
    if (!svg) throw new Error('no target')
    const [x = 0, y = 0, w = 0, h = 0] = svg.getAttribute('viewBox')?.split(' ').map(Number) ?? []
    vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, w, h))
    // on the second bull, beside its shots
    fireEvent.click(svg, { clientX: 100 - x, clientY: 0 - y })
    const [ax, ay] = drawn(line(container, 'offset'), 'x1', 'y1')
    expect([ax, ay]).toEqual([100, 0])
    const { centre } = stats.shape ?? {}
    expect(drawn(line(container, 'cep'), 'cx', 'cy')).toEqual([
      expect.closeTo(100 + (centre?.x ?? 0) * 1000),
      expect.closeTo((centre?.y ?? 0) * -1000),
    ])
    const pale = [...container.querySelectorAll('[data-elsewhere] circle:last-child')].map((c) => drawn(c, 'cx', 'cy'))
    expect(pale).toEqual([[expect.closeTo(110), expect.closeTo(0)]])
  })

  it('are none when all are off, for no shot, and on a whole sheet of several bulls', () => {
    const props = { label: 'Target', display: metric, shots, stats: groupStats(group) }
    const { container, rerender } = render(<TargetView {...props} show={[]} />)
    const lines = () => container.querySelectorAll('[data-overlay]').length
    expect(lines()).toBe(0)
    expect(container.querySelector('[data-numbers] text')).toBeNull()
    rerender(<TargetView {...props} shots={[]} stats={groupStats({ ...group, shots: [] })} show={overlayKeys} />)
    expect(lines()).toBe(0)
    const bulls = [-100, 100].map((x) => ({ x: { value: x }, y: { value: 0 } }))
    rerender(<TargetView {...props} face={{ ...face, bulls }} show={overlayKeys} />)
    expect(lines()).toBe(0)
  })
})

describe('TargetOptions', () => {
  it('shows each value beside its switch, and what SD means and when it is uncertain', async () => {
    const onToggle = vi.fn<(key: OverlayKey) => void>()
    const props = { stats: groupStats(group), display: metric, onToggle }
    const { rerender } = render(<TargetOptions {...props} scored show={['cep']} />)
    // without a point of aim that is moved
    expect(boxes()).toBe(6)
    await userEvent.click(screen.getByRole('radio', { name: 'Ring values' }))
    expect(onToggle).toHaveBeenLastCalledWith('values')
    onToggle.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'More lines' }))
    expect(boxes()).toBe(10)
    expect(screen.getByRole('checkbox', { name: /^CEP/, checked: true })).toBeTruthy()
    await userEvent.click(screen.getByRole('checkbox', { name: /^Extreme spread ?50\.00\smm$/, checked: false }))
    expect(onToggle.mock.calls).toEqual([['extremeSpread']])
    // no width and height: it lies as the group does
    expect(screen.getByRole('checkbox', { name: /^1 SD/ }).textContent).toMatch(
      /^1 SD ?long \d+\.\d\d, short \d+\.\d\d\smm$/,
    )
    expect(screen.queryByText(/39 of 100/)).toBeNull()
    rerender(<TargetOptions {...props} show={['sd2']} />)
    expect(screen.queryByRole('radio', { name: 'Ring values' })).toBeNull()
    expect(screen.getByText(/39 of 100/)).toBeTruthy()
    expect(screen.getByText('Under 10 shots, SD and density are uncertain.')).toBeTruthy()
  })
})
