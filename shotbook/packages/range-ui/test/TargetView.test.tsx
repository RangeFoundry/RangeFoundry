import { findById, loadTargetFaces, type TargetFace } from '@rangefoundry/range-catalog'
import type { Point, Shot } from '@rangefoundry/session-model'
import { bullOf, groupScore } from '@rangefoundry/session-stats'
import { act, fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type TargetMode, TargetView, type TargetViewProps } from '../src/index.ts'
import { textBox } from '../src/label-places.ts'
import { TargetThumb } from '../src/TargetView.tsx'
import { metric, mm, render, TargetScreen, us } from './render.tsx'

// a 100 mm face: rings 100, 50 and 20 mm, the black 50 mm, an inner ten of 10 mm
const face: TargetFace = {
  id: 'test',
  name: 'Test face',
  federation: 'x',
  rings: [
    { value: 8, diameter: { value: 100 } },
    { value: 9, diameter: { value: 50 } },
    { value: 10, diameter: { value: 20 } },
  ],
  innerTen: { diameter: { value: 10 } },
  blackDiameter: { value: 50 },
  events: [],
}

const screenOf = (held: readonly Shot[]) => <TargetScreen label="Target" display={metric} face={face} shots={held} />

const shots: Shot[] = [
  { x: mm(5), y: mm(-3) },
  { x: mm(-2), y: mm(4), excluded: true, coldBore: true },
]

const numbers = (text: string | null) => (text ?? '').split(/[ /]+/).map(Number)

/** The target's svg laid out 200 px wide at the page origin, as high as its shape makes it. */
function layOut(): SVGSVGElement {
  const svg = screen.getByRole('group', { name: 'Target' }) as unknown as SVGSVGElement
  const [, , w = 1, h = 1] = numbers(svg.getAttribute('viewBox'))
  const height = (200 * h) / w
  svg.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    width: 200,
    height,
    right: 200,
    bottom: height,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  })
  return svg
}

/** So many shots in a row. */
const some = (n: number, apart = 1) => Array.from({ length: n }, (_, i) => ({ x: mm(i * apart), y: mm(0) }))

/** The left, top, width and height of the view, mm. */
const viewBox = () => numbers(layOut().getAttribute('viewBox'))

const at = ([clientX, clientY]: [number, number]) => ({ clientX, clientY, pointerId: 1, isPrimary: true, button: 0 })
/** Drags with one pointer from and to a point, px. */
function drag(from: [number, number], to: [number, number], before?: () => void): void {
  const svg = layOut()
  svg.setPointerCapture = () => undefined
  fireEvent.pointerDown(svg, at(from))
  fireEvent.pointerMove(svg, at(to))
  before?.()
  fireEvent.pointerUp(svg, at(to))
  // as a mouse does after a drag
  fireEvent.click(svg, at(to))
}

const tap = (clientX: number, clientY: number) => fireEvent.click(layOut(), { clientX, clientY })

describe('TargetView', () => {
  it('draws the triangle of the BDS Z 6 as one', async () => {
    const z6 = findById(await loadTargetFaces(), 'bds-z6-50m-symbol')
    if (!z6) throw new Error('no Z 6')
    const { container } = render(<TargetView label="Target" display={metric} face={z6} shots={[]} />)
    // 150 mm wide and 147 mm high, on its point
    expect(container.querySelector('path[d="M-75 -73.5h150L0 73.5z"]')).toBeTruthy()
  })

  it('draws the face and names each shot', () => {
    const { container } = render(<TargetView label="Target" display={metric} face={face} shots={shots} />)
    // black, three ring lines and the inner ten
    expect(container.querySelectorAll('ellipse')).toHaveLength(5)
    expect(screen.getByRole('img', { name: 'Shot 1: 5.00 mm right, 3.00 mm low' })).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Shot 2: 2.00 mm left, 4.00 mm high, excluded, cold bore' })).toBeTruthy()
    expect(screen.queryAllByRole('button', { name: /^Shot/ })).toHaveLength(0)
  })

  it('keeps the other shots in view when one is far off any sheet', () => {
    const { rerender } = render(<TargetView label="Target" display={metric} shots={shots} />)
    const before = layOut().getAttribute('viewBox')
    rerender(<TargetView label="Target" display={metric} shots={[...shots, { x: mm(1e200), y: mm(0) }]} />)
    expect(layOut().getAttribute('viewBox')).toBe(before)
  })

  it('places a shot where the face is tapped, and the aim in aim mode', () => {
    const onAddShot = vi.fn<(p: Point) => void>()
    const onSetAim = vi.fn<(p: Point) => void>()
    const { rerender } = render(
      <TargetView label="Target" display={metric} face={face} mode="add" onAddShot={onAddShot} onSetAim={onSetAim} />,
    )
    // 200 px across 108 mm (the outer ring and 8 % margin): the centre is (100, 100) px
    fireEvent.click(layOut(), { clientX: 150, clientY: 100 })
    expect(onAddShot.mock.calls[0]?.[0].x).toBeCloseTo(0.027, 12)
    expect(onAddShot.mock.calls[0]?.[0].y).toBeCloseTo(0, 12)
    rerender(
      <TargetView label="Target" display={metric} face={face} mode="aim" onAddShot={onAddShot} onSetAim={onSetAim} />,
    )
    fireEvent.click(layOut(), { clientX: 100, clientY: 50 })
    expect(onSetAim.mock.calls[0]?.[0].y).toBeCloseTo(0.027, 12)
    expect(onAddShot).toHaveBeenCalledOnce()
  })

  it('draws overlays on a grid with a legend', () => {
    render(
      <TargetView
        label="Target"
        display={metric}
        overlays={[
          { label: 'A', shots },
          { label: 'B', shots: [{ x: mm(1), y: mm(1) }] },
        ]}
      />,
    )
    expect(screen.getByRole('img', { name: 'A: 2 shots' })).toBeTruthy()
    expect(screen.getByText('B')).toBeTruthy()
  })

  it('opens at its shots, stays there when one more is added, and has a button for the whole target and back', async () => {
    const { rerender } = render(screenOf(shots))
    const near = viewBox()
    const more = [...shots, { x: mm(5), y: mm(6) }]
    rerender(screenOf(more))
    expect(viewBox()).toEqual(near)
    await userEvent.click(screen.getByRole('button', { name: 'Whole target' }))
    expect(viewBox()[2]).toBeGreaterThan(100)
    // now with the new one
    await userEvent.click(screen.getByRole('button', { name: 'Zoom to shots' }))
    expect(screen.getByRole('button', { name: 'Whole target' })).toBeTruthy()
    expect(viewBox()[2]).toBeLessThan(60)
    expect(viewBox()).not.toEqual(near)
  })

  it('opens a group without shots at the whole target, and stays there for the first one', () => {
    const { rerender } = render(screenOf([]))
    const whole = viewBox()
    rerender(screenOf(shots))
    expect(viewBox()).toEqual(whole)
  })
})

/** The radii of the CEP circles, mm. */
const radii = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-cep]')].map((c) => Number(c.getAttribute('r')))

describe('a comparison on the TargetView', () => {
  const far = { x: mm(90), y: mm(0) }
  const compared = [
    { label: 'A: one', letter: 'A', shots: [{ x: mm(-10), y: mm(0) }], cep: 0.005 },
    { label: 'B: two', letter: 'B', shots: [far], cep: 0.008, strays: [{ number: 4, at: far }] },
  ]
  it('has every shot in the view, rings the stray one, and names the CEP of each', () => {
    const { container } = render(<TargetView label="Target" display={metric} overlays={compared} />)
    const [x = 0, , w = 0] = viewBox()
    expect(x).toBeLessThan(-10)
    expect(x + w).toBeGreaterThan(90)
    // and no more than they need, so that they are as large as they can be
    expect(w).toBeLessThan(150)
    expect(radii(container)).toEqual([5, 8])
    // the circles differ without their colour
    const dashes = [...container.querySelectorAll('[data-cep]')].map((c) => c.getAttribute('stroke-dasharray'))
    expect(new Set(dashes).size).toBe(2)
    expect(container.querySelector('[data-stray]')?.getAttribute('cx')).toBe('90')
    for (const text of ['Shot 4 (B)', 'CEP A 5.00 mm', 'CEP B 8.00 mm', /^□ = 10 mm$/])
      expect(screen.getByText(text)).toBeTruthy()
  })

  it('has no circle through a text', () => {
    const { container } = render(<TargetView label="Target" display={metric} overlays={compared} />)
    const texts = [...container.querySelectorAll('[data-overlay-values] text')]
    expect(texts).toHaveLength(3)
    for (const text of texts) {
      const [x = 0, base = 0, size = 0] = ['x', 'y', 'font-size'].map((a) => Number(text.getAttribute(a)))
      const { w, h } = textBox(text.textContent ?? '', size)
      const [across, down] = [Math.abs(x), Math.abs(base - size * 0.36)]
      // from the centre of the circles to the nearest and to the farthest point of the text
      const least = Math.hypot(Math.max(across - w / 2, 0), Math.max(down - h / 2, 0))
      const most = Math.hypot(across + w / 2, down + h / 2)
      expect(radii(container).filter((r) => r > least && r < most)).toEqual([])
    }
  })

  it('names the CEP of all four where the circles lie inside one another', () => {
    const nested = [1, 2, 4, 8].map((cep, i) => {
      const letter = 'ABCD'[i] ?? ''
      // evenly around the circle, where they take the near places
      const around = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4)
      const own = around.map((a) => ({ x: mm(cep * 1.5 * Math.cos(a)), y: mm(cep * 1.5 * Math.sin(a)) }))
      return { label: letter, letter, shots: own, cep: cep / 1000 }
    })
    const { container } = render(<TargetView label="Target" display={metric} overlays={nested} />)
    const texts = [...container.querySelectorAll('[data-overlay-values] text')].map((e) => e.textContent?.slice(0, 5))
    expect(texts).toEqual(['CEP A', 'CEP B', 'CEP C', 'CEP D'])
  })

  it('has shots above and below in the view, and a circle larger than its shots', () => {
    const tall = [
      { label: 'A', shots: [{ x: mm(0), y: mm(200) }] },
      { label: 'B', shots: [{ x: mm(0), y: mm(-120) }], cep: 0.3 },
    ]
    render(<TargetView label="Target" display={metric} overlays={tall} />)
    const [x = 0, y = 0, w = 0, h = 0] = viewBox()
    for (const side of [x, y]) expect(side).toBeLessThan(-300)
    for (const side of [x + w, y + h]) expect(side).toBeGreaterThan(300)
  })

  it('says angles where the distances differ, in squares as large as they say', () => {
    const { container } = render(<TargetView label="Target" display={metric} overlays={compared} angleAt={50} />)
    expect(screen.getByText('CEP A 0.10 mrad')).toBeTruthy()
    expect(radii(container)).toEqual([5, 8])
    const said = Number(/^□ = ([\d.]+) mrad$/.exec(screen.getByText(/^□ =/).textContent ?? '')?.[1])
    const lines = [...container.querySelectorAll('[data-grid] line')].map((l) => Number(l.getAttribute('x1')))
    // 1 mrad at 50 m is 50 mm
    expect((lines[2] ?? 0) - (lines[0] ?? 0)).toBeCloseTo(said * 50)
  })

  it('leaves one without shots out of the legend, and the others keep their marks', () => {
    const [a, b] = compared
    if (!a || !b) throw new Error('nothing compared')
    render(<TargetView label="Target" display={metric} overlays={[a, { label: 'C: none', shots: [] }, b]} />)
    expect(screen.queryByText('C: none')).toBeNull()
    expect(screen.queryByRole('img', { name: /0 shots/ })).toBeNull()
    expect(screen.getByRole('img', { name: 'B: two: 1 shot' })).toBeTruthy()
  })
})

describe('a shot on the TargetView', () => {
  it('opens the shot that a screen reader clicks, places one beside it, and in Move opens the nearest', () => {
    const onOpenShot = vi.fn<(i: number) => void>()
    const onAddShot = vi.fn<(p: Point) => void>()
    const view = (mode: 'add' | 'move') => (
      <TargetView
        label="Target"
        display={metric}
        face={face}
        shots={shots}
        mode={mode}
        onOpenShot={onOpenShot}
        onAddShot={onAddShot}
      />
    )
    const { rerender } = render(view('add'))
    expect(screen.getAllByRole('button', { name: /^Shot/ }).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Shot 1: 5.00 mm right, 3.00 mm low',
      'Shot 2: 2.00 mm left, 4.00 mm high, excluded, cold bore',
    ])
    // the marks are at (109.3, 105.6) and (96.3, 92.6) px, 2.5 px in radius
    tap(111, 106)
    expect(onOpenShot.mock.lastCall?.[0]).toBe(0)
    tap(97, 94)
    expect(onOpenShot.mock.lastCall?.[0]).toBe(1)
    // a hole that touches the first one
    tap(114.5, 105.6)
    expect(onAddShot).toHaveBeenCalledOnce()

    rerender(view('move'))
    tap(150, 106)
    expect(onOpenShot.mock.lastCall?.[0]).toBe(0)
    expect(onOpenShot).toHaveBeenCalledTimes(3)
    tap(160, 106)
    expect(onOpenShot).toHaveBeenCalledTimes(3)
    expect(onAddShot).toHaveBeenCalledOnce()
    fireEvent.keyDown(screen.getByRole('button', { name: /^Shot 1/ }), { key: 'Enter' })
    expect(onOpenShot).toHaveBeenLastCalledWith(0)
  })

  it('moves a shot by arrows, and deletes it', () => {
    const onMoveShot = vi.fn<(i: number, p: Point) => void>()
    const onDeleteShots = vi.fn<(i: readonly number[]) => void>()
    render(
      <TargetView
        label="Target"
        display={metric}
        face={face}
        shots={shots}
        mode="add"
        onMoveShot={onMoveShot}
        onDeleteShots={onDeleteShots}
      />,
    )
    const first = screen.getByRole('button', { name: /^Shot 1/ })
    fireEvent.keyDown(first, { key: 'ArrowUp', altKey: true })
    expect(onMoveShot.mock.calls[0]?.[1].y).toBeCloseTo(-0.0029, 12)
    fireEvent.keyDown(first, { key: 'Delete' })
    expect(onDeleteShots).toHaveBeenCalledWith([0])
  })
})

describe('TargetView with a photo behind the shots', () => {
  const photo = { src: 'photo.jpg', left: -0.06, top: 0.08, width: 0.16, height: 0.12 }

  it('draws the photo at its place in mm in place of the face, in the same view', () => {
    const { container, rerender } = render(<TargetView label="Target" display={metric} face={face} shots={shots} />)
    const view = viewBox()
    rerender(<TargetView label="Target" display={metric} face={face} photo={photo} shots={shots} />)
    expect(viewBox()).toEqual(view)
    const image = container.querySelector('image')
    // the face stays until the photo is there, and when it cannot be read
    expect(container.querySelectorAll('ellipse').length).toBeGreaterThan(0)
    expect(image?.getAttribute('visibility')).toBe('hidden')
    if (image) fireEvent.load(image)
    expect(container.querySelectorAll('ellipse')).toHaveLength(0)
    expect(image?.hasAttribute('visibility')).toBe(false)
    expect(['x', 'y', 'width', 'height'].map((a) => Number(image?.getAttribute(a)))).toEqual([-60, -80, 160, 120])
  })

  it('shows the whole photo when the group has no face, in the shape of the grid, so that nothing below moves', () => {
    const { rerender } = render(<TargetView label="Target" display={metric} shots={shots} />)
    const shape = () => (viewBox()[2] ?? 0) / (viewBox()[3] ?? 0)
    expect(shape()).toBe(1)
    rerender(<TargetView label="Target" display={metric} photo={photo} shots={shots} />)
    expect(shape()).toBe(1)
    expect(viewBox()).toEqual([-60, -100, 160, 160])
  })

  it('leaves the hole free in the ring of a shot, however small its mark is', () => {
    const holes: Shot[] = [4.5, 20].map((holeDiameter, i) => ({
      x: mm(i * 30),
      y: mm(0),
      holeDiameter: mm(holeDiameter),
    }))
    render(<TargetView label="Target" display={metric} face={face} photo={photo} shots={holes} />)
    const marks = screen.getAllByRole('img', { name: /^Shot/ })
    expect(marks).toHaveLength(2)
    marks.forEach((mark, i) => {
      const half = (viewBox()[2] ?? 0) / 2
      const hole = ((holes[i]?.holeDiameter ?? 0) * 1000) / 2
      const rings = [...mark.querySelectorAll('circle')].map((c) =>
        ['r', 'stroke-width'].map((a) => Number(c.getAttribute(a))),
      )
      expect(rings).toHaveLength(2)
      for (const [r = 0, line = 0] of rings) {
        expect(r - line / 2).toBeGreaterThanOrEqual(hole - 1e-9)
        expect(line).toBeLessThanOrEqual(half * 0.03)
      }
    })
  })

  it.each([
    ['the drawn face', undefined],
    ['the photo', photo],
  ])('says how many shots lie outside the view of %s, and shows them all on a tap', async (_, behind) => {
    const far: Shot[] = [...shots, { x: mm(200), y: mm(0) }]
    render(<TargetView label="Target" display={metric} face={face} photo={behind} shots={far} />)
    expect(screen.getByRole('status').textContent).toBe('1 shot lies outside the view.')
    await userEvent.click(screen.getByRole('button', { name: 'Show all shots' }))
    expect(screen.getByRole('status').textContent).toBe('')
    const [left = 0, , width = 0] = viewBox()
    expect(left).toBeLessThan(-2)
    expect(left + width).toBeGreaterThan(200)
  })

  it('says how large a square of the grid is, in the unit of the display', () => {
    const { container, rerender } = render(<TargetView label="Target" display={metric} shots={[]} />)
    const texts = () => [...container.querySelectorAll('svg text')].map((e) => e.textContent)
    expect(texts()).toEqual(['□ = 10 mm'])
    rerender(<TargetView label="Target" display={us} shots={[]} />)
    expect(texts()).toEqual(['□ = 0.1 in'])
    rerender(<TargetView label="Target" display={metric} face={face} shots={[]} />)
    expect(texts().some((s) => s?.includes('□'))).toBe(false)
  })

  it('has every shot in the view of a plain grid', () => {
    render(<TargetView label="Target" display={metric} shots={[...shots, { x: mm(200), y: mm(150) }]} />)
    expect(screen.queryByRole('button', { name: 'Show all shots' })).toBeNull()
  })
})

describe('TargetView numbers its shots', () => {
  it('up to 30, each clear of every hole and of the other numbers', () => {
    // ten on one hole, and a row of twenty
    const close = Array.from({ length: 10 }, (_, i) => ({ x: mm(i % 3), y: mm(i / 4) }))
    const list = [...close, ...some(20, 4).map((p) => ({ x: mm(p.x * 1000 - 38), y: mm(-20) }))]
    const { container, rerender } = render(<TargetView label="Target" display={metric} face={face} shots={list} />)
    const texts = () => [...container.querySelectorAll('[data-numbers] text')]
    expect(texts().map((e) => e.textContent)).toEqual(list.map((_, i) => `${i + 1}`))
    const boxes = texts().map((e) => {
      const [x, y, size] = ['x', 'y', 'font-size'].map((a) => Number(e.getAttribute(a))) as [number, number, number]
      const w = (e.textContent?.length ?? 0) * 0.5 * size
      return { left: x - w / 2, right: x + w / 2, top: y - 0.7 * size, bottom: y }
    })
    for (const [i, b] of boxes.entries()) {
      for (const { x, y } of list) {
        const [dx, dy] = [x * 1000, y * -1000]
        expect(dx > b.left && dx < b.right && dy > b.top && dy < b.bottom).toBe(false)
      }
      for (const o of boxes.slice(i + 1))
        expect(b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom).toBe(false)
    }
    rerender(<TargetView label="Target" display={metric} face={face} shots={some(31)} />)
    expect(texts()).toEqual([])
  })
})

const spies = {
  onAddShot: vi.fn<(p: Point) => void>(),
  onOpenShot: vi.fn<(i: number) => void>(),
  onMoveShot: vi.fn<(i: number, p: Point, byKey?: boolean) => void>(),
  onDeleteShots: vi.fn<(i: readonly number[]) => void>(),
  onSelectShot: vi.fn<(i: number | undefined) => void>(),
}
beforeEach(() => vi.clearAllMocks())
const view = (mode: TargetMode) => (
  <TargetView label="Target" display={metric} face={face} shots={shots} mode={mode} {...spies} />
)

const placeOfFirst = () => screen.getByRole('button', { name: /^Shot 1/ }).getAttribute('aria-label')

it('picks a shot out by a tap in Look, or none beside all, and changes nothing', () => {
  render(view('look'))
  tap(110, 105)
  expect(spies.onSelectShot).toHaveBeenLastCalledWith(0)
  tap(190, 10)
  expect(spies.onSelectShot).toHaveBeenLastCalledWith(undefined)
  drag([110, 105], [150, 150])
  for (const change of [spies.onAddShot, spies.onOpenShot, spies.onMoveShot, spies.onDeleteShots])
    expect(change).not.toHaveBeenCalled()
})

const ring = (value: number, innerTen: boolean) => ({ value: Math.floor(value), decimal: value, innerTen })

const pickedOut = (more?: Partial<TargetViewProps>) => (
  <TargetView
    {...{ label: 'Target', display: metric, face, shots, mode: 'look', selected: 0, ...spies }}
    scores={[ring(10.6, true), ring(9.9, false)]}
    countsTenths
    {...more}
  />
)
const framed = () => {
  const frames = [...document.querySelectorAll('[data-picked-frame]')]
  expect(frames).toHaveLength(1)
  return frames[0]?.nextElementSibling?.textContent
}

describe('the shot that is picked out', () => {
  it('shows its score on the target and names it, and opens by one more tap', () => {
    render(pickedOut())
    expect(framed()).toBe('1 · 10.6\u00a0X')
    expect(screen.getByRole('button', { name: /^Shot 1.*Score 10.6/ })).toBeTruthy()
    tap(97, 94)
    expect(spies.onSelectShot).toHaveBeenLastCalledWith(1)
    expect(spies.onOpenShot).not.toHaveBeenCalled()
    tap(110, 105)
    expect(spies.onOpenShot).toHaveBeenCalledExactlyOnceWith(0)
  })

  it('has its number also without scores, with the numbers off, and where no place is free', () => {
    const { rerender } = render(pickedOut({ scores: undefined }))
    expect(framed()).toBe('1')
    rerender(pickedOut({ show: [] }))
    expect(framed()).toBe('1 · 10.6\u00a0X')
    rerender(pickedOut({ shots: some(40, 0.1), selected: 20, scores: undefined }))
    expect(framed()).toBe('21')
    // the later of two on one place: one text for both
    rerender(pickedOut({ shots: shots.flatMap((s) => [s, s]).slice(0, 2), selected: 1, scores: undefined }))
    expect(framed()).toBe('2 (×2)')
    expect([...document.querySelectorAll('text')].filter((e) => e.textContent?.includes('×'))).toHaveLength(1)
  })
})

describe('the modes of the TargetView', () => {
  // the marks are at (109.3, 105.6) and (96.3, 92.6) px
  it('deletes the shot under a tap, those in a box dragged any way, and none beside', () => {
    const { container } = render(view('delete'))
    tap(125, 106)
    expect(spies.onDeleteShots).toHaveBeenLastCalledWith([0])
    tap(150, 150)
    drag([10, 10], [60, 60])
    expect(spies.onDeleteShots).toHaveBeenCalledTimes(1)
    drag([130, 130], [80, 80], () => expect(container.querySelector('[data-delete-box]')).toBeTruthy())
    expect(spies.onDeleteShots).toHaveBeenLastCalledWith([0, 1])
    expect(container.querySelector('[data-delete-box]')).toBeNull()
    drag([80, 80], [100, 100])
    expect(spies.onDeleteShots).toHaveBeenLastCalledWith([1])
    expect(spies.onDeleteShots).toHaveBeenCalledTimes(3)
    expect(document.activeElement).toBe(layOut())
  })

  it('deletes nothing when a second finger comes or the mode changes during the drag', () => {
    const { rerender } = render(view('delete'))
    drag([130, 130], [80, 80], () => fireEvent.pointerDown(layOut(), { pointerId: 2, isPrimary: false }))
    drag([130, 130], [80, 80], () => rerender(view('move')))
    expect(spies.onDeleteShots).not.toHaveBeenCalled()
    expect(spies.onMoveShot).not.toHaveBeenCalled()
  })

  it('moves the shot a drag starts on by as much, and leaves it where it was when it goes off the target', () => {
    render(view('move'))
    drag([112, 106], [132, 106])
    expect(spies.onMoveShot.mock.lastCall?.[0]).toBe(0)
    expect(spies.onMoveShot.mock.lastCall?.[1].x).toBeCloseTo(0.005 + 0.0108, 12)
    expect(spies.onMoveShot.mock.lastCall?.[1].y).toBeCloseTo(-0.003, 12)
    expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Shot 1/)
    const was = placeOfFirst()
    drag([112, 106], [900, 106], () => expect(placeOfFirst()).toBe(was))
    // the pointer is on the target still, the shot no more
    drag([100, 106], [195, 106])
    drag([10, 10], [60, 60])
    expect(spies.onMoveShot).toHaveBeenCalledOnce()
    expect(spies.onOpenShot).not.toHaveBeenCalled()
  })
})

describe('accidents on the TargetView', () => {
  it('takes a shot by a drag only within 22 px, and a mouse drag beside it opens nothing', () => {
    render(view('move'))
    drag([135, 106], [145, 106])
    expect(spies.onMoveShot).not.toHaveBeenCalled()
    expect(spies.onOpenShot).not.toHaveBeenCalled()
    drag([135, 106], [135, 106])
    expect(spies.onOpenShot.mock.lastCall?.[0]).toBe(0)
  })

  it('goes by the width and the height of a sheet that is no square', () => {
    const tall = { ...face, paper: { width: { value: 50 }, height: { value: 100 } } }
    const { unmount } = render(
      <TargetView label="Target" display={metric} face={tall} shots={shots} mode="move" {...spies} />,
    )
    // 200 x 400 px at 4 px per mm: the first shot is at (120, 212)
    drag([150, 212], [160, 212])
    expect(spies.onMoveShot).not.toHaveBeenCalled()
    drag([120, 212], [120, 404])
    expect(spies.onMoveShot).not.toHaveBeenCalled()
    drag([120, 212], [120, 396])
    expect(spies.onMoveShot.mock.lastCall?.[1].y).toBeCloseTo(-0.049, 12)
    unmount()
    const wide = { ...face, paper: { width: { value: 100 }, height: { value: 50 } } }
    render(<TargetView label="Target" display={metric} face={wide} shots={shots} mode="move" {...spies} />)
    // 200 x 100 px at 2 px per mm: the first shot is at (110, 56)
    drag([110, 56], [110, 104])
    drag([110, 56], [190, 96])
    expect(spies.onMoveShot).toHaveBeenCalledTimes(2)
    expect(spies.onMoveShot.mock.lastCall?.[1].x).toBeCloseTo(0.045, 12)
    expect(spies.onMoveShot.mock.lastCall?.[1].y).toBeCloseTo(-0.023, 12)
  })

  it('ends a box at the edge of the target, before the shots beyond', () => {
    const far = [...shots, { x: mm(95), y: mm(0) }]
    render(<TargetView label="Target" display={metric} face={face} shots={far} mode="delete" {...spies} />)
    drag([10, 10], [900, 190])
    expect(spies.onDeleteShots).toHaveBeenCalledExactlyOnceWith([0, 1])
  })

  it('deletes nothing by a held key, and leaves the shortcuts of the browser alone', () => {
    render(view('delete'))
    const first = screen.getByRole('button', { name: /^Shot 1/ })
    for (const key of ['Delete', 'Backspace', 'Enter']) fireEvent.keyDown(first, { key, repeat: true })
    fireEvent.keyDown(first, { key: 'Backspace', metaKey: true })
    fireEvent.keyDown(first, { key: 'Delete', ctrlKey: true })
    expect(fireEvent.keyDown(first, { key: 'ArrowLeft', ctrlKey: true })).toBe(true)
    fireEvent.keyDown(first, { key: 'ArrowLeft', altKey: true, metaKey: true })
    expect(spies.onDeleteShots).not.toHaveBeenCalled()
    expect(spies.onMoveShot).not.toHaveBeenCalled()
    // Alt+Left would go back a page
    expect(fireEvent.keyDown(first, { key: 'ArrowLeft', altKey: true, repeat: true })).toBe(false)
    expect(spies.onMoveShot.mock.lastCall?.[2]).toBe(true)
  })
})

describe('a tap and Enter on the TargetView', () => {
  it('adds with a tap in Add; Enter on a shot deletes it in Delete', () => {
    const { rerender } = render(view('add'))
    tap(150, 150)
    expect(spies.onAddShot).toHaveBeenCalledTimes(1)
    rerender(view('delete'))
    fireEvent.keyDown(screen.getByRole('button', { name: /^Shot 2/ }), { key: 'Enter' })
    expect(spies.onDeleteShots).toHaveBeenLastCalledWith([1])
  })
})

const nameOf = (e: Element | null) => e?.getAttribute('aria-label')?.slice(0, 6)
const radius = (e: Element | null | undefined) => Number(e?.getAttribute('r'))
const press = (key: string, more = {}) => fireEvent.keyDown(document.activeElement ?? document.body, { key, ...more })

describe('the keys of the TargetView', () => {
  it('has one tab stop: the arrows, Home and End go from shot to shot, and Tab comes back to the last one', () => {
    const three = [...shots, { x: mm(20), y: mm(20) }]
    const target = (held: readonly Shot[]) => (
      <TargetView label="Target" display={metric} face={face} shots={held} mode="move" {...spies} />
    )
    const { container, rerender } = render(target(three))
    const stops = () => [...container.querySelectorAll('svg [tabindex="0"]')].map(nameOf)
    expect(stops()).toEqual(['Shot 1'])
    container.querySelector<SVGElement>('svg [tabindex="0"]')?.focus()
    const gone = ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Home', 'ArrowUp', 'End'].map((key) => {
      press(key)
      return nameOf(document.activeElement)
    })
    expect(gone).toEqual(['Shot 2', 'Shot 3', 'Shot 3', 'Shot 2', 'Shot 1', 'Shot 1', 'Shot 3'])
    expect(stops()).toEqual(['Shot 3'])
    expect(spies.onMoveShot).not.toHaveBeenCalled()
    rerender(target(shots))
    expect(stops()).toEqual(['Shot 2'])
  })

  it('rings the shot that a key takes the focus to, clear of its mark, and no shot while a pointer drags or after it', () => {
    const { container } = render(
      <TargetView label="Target" display={metric} face={face} shots={shots} mode="move" {...spies} />,
    )
    const focusRing = () => container.querySelector('[data-key-focus]')
    container.querySelector<SVGElement>('[data-shot="0"]')?.focus()
    press('ArrowRight')
    expect(focusRing()?.parentElement?.getAttribute('data-shot')).toBe('1')
    expect(radius(focusRing()?.querySelector('circle'))).toBeGreaterThan(
      1.5 * radius(container.querySelector('[data-shot="1"] > circle')),
    )
    const { x, y } = { x: 100 + 2 * 5 * (100 / 110), y: 100 + 2 * 3 * (100 / 110) }
    drag([x, y], [x + 20, y + 20], () => expect(focusRing()).toBeNull())
    expect(spies.onMoveShot).toHaveBeenCalledOnce()
    expect(nameOf(document.activeElement)).toBe('Shot 1')
    expect(focusRing()).toBeNull()
    press('ArrowRight')
    expect(focusRing()).not.toBeNull()
  })

  it.each([
    ['a small face', 1],
    ['one ten times as large', 10],
  ])('moves a shot by the same step on %s', (_, times) => {
    const rings = face.rings.map((r) => ({ ...r, diameter: { value: r.diameter.value * times } }))
    render(
      <TargetView label="Target" display={metric} face={{ ...face, rings }} shots={shots} mode="move" {...spies} />,
    )
    screen.getByRole('button', { name: /^Shot 1/ }).focus()
    press('ArrowRight', { altKey: true })
    expect(spies.onMoveShot.mock.lastCall?.[1].x).toBeCloseTo(0.0051, 12)
    press('ArrowDown', { altKey: true, shiftKey: true })
    expect(spies.onMoveShot.mock.lastCall?.[1].y).toBeCloseTo(-0.004, 12)
  })

  it('moves the point of aim by the arrows, and ends with Enter', () => {
    const onSetAim = vi.fn<(p: Point, byKey?: boolean) => void>()
    const aim = { x: mm(2), y: mm(0) }
    const { container } = render(
      <TargetView label="Target" display={metric} face={face} shots={shots} aim={aim} mode="aim" onSetAim={onSetAim} />,
    )
    expect(container.querySelectorAll('svg [tabindex="0"]')).toHaveLength(1)
    screen.getByRole('button', { name: 'Point of aim: 2.00 mm right, 0.00 mm high' }).focus()
    press('ArrowLeft')
    expect(onSetAim.mock.lastCall?.[0].x).toBeCloseTo(0.0019, 12)
    press('ArrowUp', { shiftKey: true })
    expect(onSetAim.mock.lastCall?.[0].y).toBeCloseTo(0.001, 12)
    expect(onSetAim.mock.lastCall?.[1]).toBe(true)
    press('Enter')
    expect(onSetAim.mock.lastCall).toEqual([aim])
    expect(onSetAim.mock.lastCall?.[0]).toBe(aim)
  })
})

/** A finger on the target, px. */
const finger = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', [x, y]: [number, number], id = 1) => {
  const svg = layOut()
  svg.setPointerCapture = () => undefined
  const init = { clientX: x, clientY: y, pointerId: id, isPrimary: id === 1, pointerType: 'touch', button: 0 }
  fireEvent[type](svg, init)
}
const loupe = () => document.querySelector('[data-loupe]')

/** Until the loupe comes. */
const rest = () => {
  act(() => {
    vi.advanceTimersByTime(300)
  })
}

describe('a tap on the TargetView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('that rests in Add gets the loupe and places a shot where it lifts, once', () => {
    render(view('add'))
    finger('pointerDown', [50, 50])
    expect(loupe()).toBeNull()
    rest()
    expect(loupe()).toBeTruthy()
    finger('pointerMove', [150, 100])
    finger('pointerUp', [150, 100])
    tap(150, 100)
    expect(loupe()).toBeNull()
    expect(spies.onAddShot).toHaveBeenCalledOnce()
    expect(spies.onAddShot.mock.lastCall?.[0].x).toBeCloseTo(0.027, 12)
  })

  it('that rested and leaves the target places nothing', () => {
    render(view('add'))
    finger('pointerDown', [50, 50])
    rest()
    finger('pointerMove', [50, 230])
    expect(loupe()).toBeNull()
    finger('pointerUp', [50, 230])
    tap(50, 230)
    expect(spies.onAddShot).not.toHaveBeenCalled()
  })

  it.each([false, true])(
    'on a shot sets a second one there, as two bullets go through one hole; rested: %s',
    (rests) => {
      render(view('add'))
      finger('pointerDown', [110, 106])
      if (rests) rest()
      finger('pointerUp', [110, 106])
      tap(110, 106)
      expect(spies.onAddShot).toHaveBeenCalledOnce()
      expect(spies.onOpenShot).not.toHaveBeenCalled()
    },
  )

  it('that moves at once scrolls the page: no loupe and no shot', () => {
    render(view('add'))
    finger('pointerDown', [50, 50])
    finger('pointerMove', [50, 80])
    rest()
    expect(loupe()).toBeNull()
    finger('pointerUp', [50, 120])
    expect(spies.onAddShot).not.toHaveBeenCalled()
  })

  it('that drags a shot sees it enlarged, on the drawn target and on a photo; a mouse does not', () => {
    const photo = { src: 'photo.jpg', left: -0.06, top: 0.08, width: 0.16, height: 0.12 }
    const { rerender } = render(view('move'))
    finger('pointerDown', [109, 106])
    finger('pointerMove', [129, 106])
    expect(loupe()?.querySelectorAll('ellipse')).toHaveLength(5)
    // the shot, 5 mm right and 3 mm down, 20 px of 0.54 mm further
    const [, x, y] = /scale\(4\) translate\((\S+) (\S+)\)/.exec(loupe()?.innerHTML ?? '') ?? []
    expect([Number(x), Number(y)].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-15.8, -3])
    finger('pointerUp', [129, 106])
    expect(spies.onMoveShot).toHaveBeenCalledOnce()
    rerender(<TargetView label="Target" display={metric} photo={photo} shots={shots} mode="move" {...spies} />)
    fireEvent.load(document.querySelector('image') ?? document.body)
    drag([79, 104], [90, 110], () => expect(loupe()).toBeNull())
    finger('pointerDown', [81, 104])
    finger('pointerMove', [100, 104])
    expect(loupe()?.querySelector('image')?.getAttribute('href')).toBe('photo.jpg')
    expect(loupe()?.querySelector('image')?.getAttribute('visibility')).toBeNull()
  })
})

/** The point in the middle of the loupe, mm, y up. */
const crossed = () => {
  const [, x = '', y = ''] = /scale\(4\) translate\((\S+) (\S+)\)/.exec(loupe()?.innerHTML ?? '') ?? []
  return [-Number(x), Number(y)]
}

const onSetAim = vi.fn<(p: Point) => void>()
const inMode = (mode: TargetMode) => (
  <TargetScreen
    {...{ label: 'Target', display: metric, face, shots, mode, whole: true, ...spies }}
    onSetAim={onSetAim}
  />
)
const nothingDone = () => {
  for (const spy of [...Object.values(spies), onSetAim]) expect(spy).not.toHaveBeenCalled()
}

/** Taps at `x` after `ms`, the way a browser sends it: `detail` is its own count of the clicks. */
const tapAt = (pointerType: string, x: number, ms: number, detail = 1) => {
  const init = { clientX: x, clientY: 40, bubbles: true, pointerId: 1, isPrimary: true, pointerType, button: 0 }
  const svg = layOut()
  svg.setPointerCapture = () => undefined
  for (const type of ['pointerdown', 'pointerup', 'click']) {
    const event = type === 'click' ? new MouseEvent(type, { ...init, detail }) : new PointerEvent(type, init)
    Object.defineProperty(event, 'timeStamp', { value: 1000 + ms })
    fireEvent(svg, event)
  }
}

describe('one tap and two on the TargetView', () => {
  it('that taps sets the shot where it lifts, not where the browser moves its click', () => {
    render(<TargetView label="Target" display={metric} face={face} shots={shots} mode="add" {...spies} />)
    finger('pointerDown', [118, 105.6])
    finger('pointerUp', [118.3, 105.6])
    tap(109.3, 105.6)
    expect(spies.onOpenShot).not.toHaveBeenCalled()
    expect(spies.onAddShot.mock.lastCall?.[0].x).toBeCloseTo((118.3 - 100) * 0.54e-3, 9)
    // a click without a pointer, as of a screen reader, still counts by its own place
    tap(109.3, 105.6)
    expect(spies.onOpenShot).toHaveBeenCalledOnce()
  })

  it.each([
    // a double tap, and after it five in a row, of which none waits for one that did not count
    [60, 15, 2, 1],
    [200, 15, 2, 1],
    [250, 14, 5, 5],
    [150, 14, 5, 3],
    // further away it is the next hole
    [60, 16, 2, 2],
  ])('of a finger every %s ms, %s px apart, %s times set %s', (ms, px, times, sets) => {
    render(<TargetView label="Target" display={metric} face={face} mode="add" {...spies} />)
    for (let n = 0; n < times; n++) tapAt('touch', 40 + n * px, n * ms)
    expect(spies.onAddShot).toHaveBeenCalledTimes(sets)
  })

  it('of a mouse go by the count of the browser alone', () => {
    render(<TargetView label="Target" display={metric} face={face} mode="add" {...spies} />)
    tapAt('mouse', 40, 0)
    tapAt('mouse', 53, 150)
    expect(spies.onAddShot).toHaveBeenCalledTimes(2)
    tapAt('mouse', 53, 300, 2)
    expect(spies.onAddShot).toHaveBeenCalledTimes(2)
  })
})

describe('a finger held on the TargetView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it.each(['add', 'aim'] as const)('that drifts 4 px in %s sets the point at the cross', (mode) => {
    render(inMode(mode))
    finger('pointerDown', [50, 50])
    finger('pointerMove', [51, 50])
    rest()
    expect(crossed()[0]).toBeCloseTo(-49 * 0.54, 9)
    finger('pointerMove', [54, 52])
    const [x = 0, y = 0] = crossed()
    expect(x).toBeCloseTo(-46 * 0.54, 9)
    finger('pointerUp', [54, 52])
    tap(54, 52)
    const { calls } = (mode === 'aim' ? onSetAim : spies.onAddShot).mock
    expect(calls).toHaveLength(1)
    expect(calls[0]?.[0].x).toBeCloseTo(x / 1000, 12)
    expect(calls[0]?.[0].y).toBeCloseTo(y / 1000, 12)
  })

  it.each([undefined, mm(7.82)])('that rests beside a shot sets one more, with a hole of %s m', (holeDiameter) => {
    const holes = shots.map((s) => ({ ...s, ...(holeDiameter && { holeDiameter }) }))
    render(<TargetView label="Target" display={metric} face={face} shots={holes} mode="add" {...spies} />)
    // the shot is at 109.3, 105.6 and its hole 7.2 px in radius
    finger('pointerDown', [118.3, 105.6])
    rest()
    finger('pointerUp', [118.3, 105.6])
    expect(spies.onOpenShot).not.toHaveBeenCalled()
    expect(spies.onAddShot).toHaveBeenCalledOnce()
    // the cross slides onto the shot: a hole may overlap it
    finger('pointerDown', [50, 50])
    rest()
    finger('pointerMove', [110, 106])
    finger('pointerUp', [110, 106])
    expect(spies.onOpenShot).not.toHaveBeenCalled()
    expect(spies.onAddShot).toHaveBeenCalledTimes(2)
  })

  it('has the loupe in the part of the target that no bar covers', () => {
    render(inMode('add'))
    // a bar down to 60 px, another from 160 px on
    vi.spyOn(document, 'elementFromPoint').mockImplementation((_, y) => (y > 60 && y < 160 ? layOut() : document.body))
    finger('pointerDown', [150, 70])
    rest()
    const glass = loupe()?.querySelector('circle')
    const [cy, r] = ['cy', 'r'].map((name) => Number(glass?.getAttribute(name)) / 0.54)
    expect(r).toBeGreaterThan(25)
    expect(100 + (cy ?? 0) - (r ?? 0)).toBeGreaterThanOrEqual(60)
    expect(100 + (cy ?? 0) + (r ?? 0)).toBeLessThanOrEqual(160)
  })
})

describe('a finger held or dragging on the TargetView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it.each([
    ['add', false],
    ['add', true],
    ['aim', true],
    ['move', true],
    ['delete', true],
  ] as const)('is dropped when the target changes its size, in %s, moved: %s', (mode, slides) => {
    let resized: (() => void) | undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(told: () => void) {
          resized = told
        }
        observe = () => undefined
        disconnect = () => undefined
      },
    )
    render(inMode(mode))
    finger('pointerDown', [109, 106])
    rest()
    if (slides) finger('pointerMove', [80, 80])
    act(() => {
      resized?.()
    })
    expect(loupe()).toBeNull()
    finger('pointerMove', [82, 80])
    finger('pointerUp', [82, 80])
    tap(82, 80)
    nothingDone()
  })

  it.each(['add', 'aim', 'move', 'delete'] as const)(
    'is dropped in %s by a second finger beside the target, and by a cancelled touch',
    (mode) => {
      render(inMode(mode))
      const ends = [
        () => fireEvent.pointerDown(document.body, { pointerId: 2, isPrimary: false, pointerType: 'touch' }),
        () => fireEvent.pointerCancel(layOut(), { pointerId: 1, isPrimary: true, pointerType: 'touch' }),
      ]
      for (const end of ends) {
        finger('pointerDown', [109, 106])
        rest()
        finger('pointerMove', [80, 80])
        end()
        expect(loupe()).toBeNull()
        finger('pointerMove', [70, 70])
        finger('pointerUp', [70, 70])
      }
      nothingDone()
    },
  )
})

/** Whether the loupe shows the drawn face, and whether it hides the photo. */
const seen = () => {
  const glass = loupe()
  const hidden = glass?.querySelector('image')?.getAttribute('visibility') === 'hidden'
  return [(glass?.querySelectorAll('ellipse').length ?? 0) > 0, hidden]
}

describe('the loupe on a photo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('sees what is behind the shots: the face while the photo loads or cannot be read, then the photo', () => {
    const photo = { src: 'photo.jpg', left: -0.06, top: 0.08, width: 0.16, height: 0.12 }
    render(<TargetView label="Target" display={metric} face={face} photo={photo} mode="add" {...spies} />)
    const image = document.querySelector('image')
    finger('pointerDown', [50, 50])
    rest()
    expect(seen()).toEqual([true, true])
    if (image) fireEvent.error(image)
    finger('pointerMove', [80, 80])
    expect(seen()).toEqual([true, true])
    // it loads while the finger is down
    if (image) fireEvent.load(image)
    expect(seen()).toEqual([false, false])
    finger('pointerUp', [80, 80])
    expect(spies.onAddShot).toHaveBeenCalledOnce()
  })
})

/** Two fingers spread to twice their distance around the middle of the target. */
const spread = () => {
  finger('pointerDown', [80, 100])
  finger('pointerDown', [120, 100], 2)
  finger('pointerMove', [60, 100])
  finger('pointerMove', [140, 100], 2)
}
const lift = () => {
  finger('pointerUp', [140, 100], 2)
  // the finger that stays is no drag
  finger('pointerMove', [100, 20])
  finger('pointerUp', [100, 20])
  tap(100, 20)
}

describe('two fingers on the TargetView', () => {
  it.each(['add', 'move', 'delete', 'aim'] as const)('enlarge a part in %s and change nothing', async (mode) => {
    render(inMode(mode))
    const whole = viewBox()
    expect(screen.getByRole('button', { name: 'Zoom to shots' })).toBeTruthy()
    spread()
    expect(loupe()).toBeNull()
    lift()
    expect(viewBox().map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-27, -27, 54, 54])
    nothingDone()
    await userEvent.click(screen.getByRole('button', { name: 'Whole target' }))
    expect(viewBox()).toEqual(whole)
  })

  it('leave the taps of the enlarged part right, and the keys bring a shot outside it into view', () => {
    const far = [...shots, { x: mm(45), y: mm(0) }]
    render(<TargetView label="Target" display={metric} face={face} shots={far} mode="add" {...spies} />)
    spread()
    lift()
    finger('pointerDown', [150, 100])
    finger('pointerUp', [150, 100])
    tap(150, 100)
    expect(spies.onAddShot.mock.lastCall?.[0].x).toBeCloseTo(0.0135, 12)
    fireEvent.focus(screen.getByRole('button', { name: /^Shot 3/ }))
    const [left = 0, , width = 0] = viewBox()
    expect(left).toBeLessThan(45)
    expect(left + width).toBeGreaterThanOrEqual(45)
    expect(width).toBeCloseTo(54, 9)
  })
})

describe('the hint of the TargetView for a screen reader', () => {
  const add = 'By keyboard, add a shot with “Add by X and Y”.'
  const keys = 'The arrows go from shot to shot. Alt and an arrow move a shot by 0.1 mm, with Shift by 1 mm.'
  const aim = 'The arrows move the point of aim by 0.1 mm, with Shift by 1 mm. Enter ends it.'
  it.each([
    ['add', [add, keys]],
    ['move', [keys]],
    ['delete', [keys]],
    ['aim', [aim]],
  ] as const)('names the keys of %s', (mode, texts) => {
    render(view(mode))
    const hint = document.getElementById(layOut().getAttribute('aria-describedby') ?? '')
    expect([...(hint?.children ?? [])].map((p) => p.textContent)).toEqual(texts)
  })
})

const faces = await loadTargetFaces()
const sheets = faces.filter((f) => (f.bulls?.length ?? 0) > 1)

describe('TargetView on a sheet of several bulls', () => {
  it.each(sheets)(
    'draws every bull of $id in the view, and after a tap on it the next in its middle scores the highest ring it has',
    (sheet) => {
      const onAddShot = vi.fn<(p: Point) => void>()
      const { container } = render(
        <TargetScreen label="Target" display={metric} face={sheet} mode="add" onAddShot={onAddShot} />,
      )
      const [left = 0, top = 0, width = 0, height = 0] = numbers(layOut().getAttribute('viewBox'))
      const outer = (sheet.rings[0]?.diameter.value ?? 0) / 2
      const bulls = sheet.bulls ?? []
      for (const { x, y } of bulls) {
        const [cx, cy] = [x.value, -y.value]
        expect(container.querySelector(`g[transform="translate(${cx} ${cy})"]`)).toBeTruthy()
        expect(Math.min(cx - outer - left, cy - outer - top)).toBeGreaterThan(0)
        expect(cx + outer - left).toBeLessThan(width)
        expect(cy + outer - top).toBeLessThan(height)
      }
      for (const { x, y } of bulls) {
        tap(((x.value - left) / width) * 200, ((-y.value - top) / width) * 200)
        tap(100, 100)
        fireEvent.click(screen.getByRole('button', { name: 'Whole target' }))
      }
      const taps = onAddShot.mock.calls.map(([p]) => p)
      const highest = sheet.rings.at(-1)?.value
      const score = groupScore({ id: 'g', name: 'g', aim: { x: mm(0), y: mm(0) }, shots: taps }, sheet, {
        bullet: mm(5),
      })
      expect('issue' in score ? score.issue.code : score.score.shots.map((s) => s.value)).toEqual(
        highest === undefined ? 'no-rings' : bulls.map(() => highest),
      )
      const middles = taps.map((p) => bullOf(sheet, p)?.centre)
      expect(middles).toEqual(bulls.map(({ x, y }) => ({ x: x.value * 1e-3, y: y.value * 1e-3 })))
    },
  )
})

const z18 = findById(faces, 'bds-z18-pg')
// on bull 3, a sighting bull and bull 17, the middle of the record
const three: Shot[] = [
  { x: mm(57.15 + 2), y: mm(171.45 - 3) },
  { x: mm(-199.35), y: mm(171.45) },
  { x: mm(1), y: mm(1) },
]

describe('the bulls of the TargetView', () => {
  it('names the bull of each shot and counts from its middle', () => {
    render(<TargetView label="Target" display={metric} face={z18} shots={three} />)
    expect(screen.getAllByRole('img', { name: /^Shot/ }).map((s) => s.getAttribute('aria-label'))).toEqual([
      'Shot 1 on bull 3: 2.00 mm right, 3.00 mm low',
      'Shot 2 on sighting bull 1: 0.00 mm right, 0.00 mm high, sighter',
      'Shot 3 on bull 17: 1.00 mm right, 1.00 mm high',
    ])
  })

  it('says nothing of shots on the other bulls while one fills the view, on a photo too', () => {
    const photo = { src: 'photo.jpg', left: -0.3, top: 0.3, width: 0.6, height: 0.6 }
    const far = { x: mm(900), y: mm(0) }
    const sheet = (held: readonly Shot[]) => (
      <TargetView label="Target" display={metric} face={z18} photo={photo} shots={held} mode="move" {...spies} />
    )
    const { rerender } = render(sheet(three))
    const [left = 0, top = 0, width = 1] = viewBox()
    tap(((57.15 - left) / width) * 200, ((-171.45 - top) / width) * 200)
    expect(viewBox()[2]).toBeCloseTo(57.15, 9)
    expect(screen.queryByRole('button', { name: 'Show all shots' })).toBeNull()
    rerender(sheet([...three, far]))
    expect(screen.getByText('1 shot lies outside the view.')).toBeTruthy()
  })

  it('shows a bull by key, the next one by an arrow, and once more the whole sheet; Tab stops at one', () => {
    const { container } = render(
      <TargetView label="Target" display={metric} face={z18} shots={[]} mode="add" {...spies} />,
    )
    const whole = viewBox()
    expect(container.querySelectorAll('svg [tabindex="0"]')).toHaveLength(1)
    container.querySelector<SVGElement>('svg [tabindex="0"]')?.focus()
    press('End')
    press('Home')
    expect(viewBox()).toEqual(whole)
    press('Enter')
    const first = viewBox()
    expect(first[2]).toBeCloseTo(57.15, 9)
    expect(document.activeElement?.getAttribute('aria-pressed')).toBe('true')
    press('ArrowRight')
    expect(viewBox()[2]).toBeCloseTo(57.15, 9)
    expect(viewBox()).not.toEqual(first)
    press(' ')
    expect(viewBox()).toEqual(whole)
    expect(spies.onAddShot).not.toHaveBeenCalled()
  })

  it('deletes by a tap only on one bull, by a box on the whole sheet too', () => {
    render(<TargetView label="Target" display={metric} face={z18} shots={three} mode="delete" {...spies} />)
    const [left = 0, top = 0, width = 1] = viewBox()
    const px = (x: number, y: number): [number, number] => [((x - left) / width) * 200, ((-y - top) / width) * 200]
    drag(px(30, 200), px(90, 140))
    expect(spies.onDeleteShots).toHaveBeenCalledExactlyOnceWith([0])
    expect(viewBox()[2]).toBe(width)
    drag(px(57.15, 171.45), px(57.15, 171.45))
    expect(spies.onDeleteShots).toHaveBeenCalledOnce()
    // the shot, 2 mm right of the middle and 3 mm below it
    tap(100 + (2 / 57.15) * 200, 100 + (3 / 57.15) * 200)
    expect(spies.onDeleteShots).toHaveBeenCalledTimes(2)
  })

  it('keeps the view while a shot in it has the focus, and follows the keys out of it', () => {
    // in the view of bull 3 but nearer to the bull below it, less than a step from the edge
    const beside = { x: mm(57.15), y: mm(171.45 - 28.57) }
    render(<TargetView label="Target" display={metric} face={z18} shots={[beside]} mode="move" {...spies} />)
    const [left = 0, top = 0, width = 1] = viewBox()
    tap(((57.15 - left) / width) * 200, ((-171.45 - top) / width) * 200)
    const near = viewBox()
    const shot = screen.getByRole('button', { name: /^Shot 1/ })
    fireEvent.focus(shot)
    expect(viewBox()).toEqual(near)
    fireEvent.keyDown(shot, { key: 'ArrowDown', altKey: true })
    expect(spies.onMoveShot).toHaveBeenCalledOnce()
    expect(viewBox()[1]).toBeGreaterThan(near[1] ?? 0)
  })
})

/** The target of the result, whose view starts fitted to the shots. */
const resultOf = (on: TargetFace | undefined, held: readonly Shot[]) => (
  <TargetScreen label="Target" display={metric} face={on} shots={held} mode="look" />
)

describe('the view of a bull', () => {
  it('stops Tab at a bull that shows, and shows the sheet once the keys go to one that does not', () => {
    const { container, rerender } = render(resultOf(z18, three.slice(2)))
    const stop = () => container.querySelector<SVGElement>('[data-bull][tabindex="0"]')
    const fitted = viewBox()
    stop()?.focus()
    expect(document.activeElement?.getAttribute('data-bull')).not.toBeNull()
    expect(viewBox()).toEqual(fitted)
    press('End')
    expect(viewBox()[2]).toBeGreaterThan(200)
    expect(document.activeElement).toBe(stop())
    // a sheet of fewer bulls
    rerender(resultOf(findById(faces, 'bdmp-nr1-50m'), []))
    expect(stop()).not.toBeNull()
  })

  it('shows the bull under a tap whole, also after two fingers enlarged the sheet', () => {
    render(<TargetView label="Target" display={metric} face={z18} shots={three} mode="add" {...spies} />)
    for (let i = 0; i < 4; i++) {
      spread()
      lift()
    }
    expect(viewBox()[2]).toBeLessThan(57)
    finger('pointerDown', [100, 100])
    finger('pointerUp', [100, 100])
    tap(100, 100)
    expect(viewBox()[2]).toBeCloseTo(57.15, 9)
    expect(spies.onAddShot).not.toHaveBeenCalled()
  })

  it('shows a bull large enough for a finger, and follows the focus to another', async () => {
    const onAddShot = vi.fn<(p: Point) => void>()
    render(
      <TargetScreen label="Target" display={metric} face={z18} shots={three} mode="add" onAddShot={onAddShot} whole />,
    )
    const whole = viewBox()
    const [left = 0, top = 0, width = 1] = whole
    tap(((57.15 - left) / width) * 200, ((-171.45 - top) / width) * 200)
    expect(onAddShot).not.toHaveBeenCalled()
    const [x = 0, y = 0, w = 0, h = 0] = viewBox()
    expect([x + w / 2, y + h / 2].map((v) => Math.round(v * 100) / 100)).toEqual([57.15, -171.45])
    // the bull and the paper halfway to the next one
    expect(w).toBeCloseTo(57.15, 9)
    fireEvent.focus(screen.getByRole('button', { name: /^Shot 3/ }))
    expect(viewBox()[0]).toBeCloseTo(-57.15 / 2, 9)
    // the view of all shots takes a tap too
    await userEvent.dblClick(screen.getByRole('button', { name: 'Whole target' }))
    expect(viewBox()[2]).toBeGreaterThan(200)
    tap(10, 100)
    expect(onAddShot).toHaveBeenCalledOnce()
  })
})

describe('the drawn face', () => {
  it.each(['bds-z18-pg', 'bdmp-1500-reduced', 'kyf-grosskaliber'])(
    'draws the sheet of %s as large as the view',
    (id) => {
      const { container } = render(<TargetView label="Target" display={metric} face={findById(faces, id)} />)
      const svg = layOut()
      const sheet = svg.querySelector('svg')
      const [boxW = 0, boxH = 1] = numbers(svg.style.aspectRatio)
      const [, , w = 0, h = 1] = viewBox()
      // the box, the view and the sheet have one shape, so nothing stretches or leaves a bar
      expect(boxW / boxH).toBeCloseTo(w / h, 6)
      expect(sheet?.getAttribute('viewBox')).toBe(svg.getAttribute('viewBox'))
      expect(['x', 'y', 'width', 'height'].map((a) => Number(sheet?.getAttribute(a)))).toEqual(viewBox())
      expect(container.querySelector('[preserveAspectRatio]')).toBeNull()
    },
  )

  it('draws the lines in the black white', () => {
    render(<TargetView label="Target" display={metric} face={findById(faces, 'kyf-grosskaliber')} />)
    const lines = [...layOut().querySelectorAll('ellipse[fill="none"]')].slice(0, 10)
    const white = lines.flatMap((l, i) => (l.getAttribute('stroke')?.endsWith('#fff)') ? [i + 1] : []))
    expect(white).toEqual([6, 7, 8])
  })

  it('draws the 1500 face as in its rules: stadium rings on a black rectangle that reaches lower', () => {
    render(<TargetView label="Target" display={metric} face={findById(faces, 'bdmp-1500-reduced')} />)
    const svg = layOut()
    const black = svg.querySelector('g g rect')
    expect(['width', 'height', 'rx'].map((a) => Number(black?.getAttribute(a)))).toEqual([285, 420, 0])
    expect(black?.parentElement?.getAttribute('transform')).toBe('translate(0 58)')
    // four rings and the inner ten, each with round ends
    const rings = [...svg.querySelectorAll('g > rect')].slice(1).map((r) => Number(r.getAttribute('rx')))
    expect(rings).toEqual([100, 75, 50, 25, 13.5])
  })
})

it('shows every bull in the small picture of a sheet whose shots count from one of them', async () => {
  const sheet = findById(await loadTargetFaces(), 'bdmp-nr1-50m')
  if (!sheet?.bulls) throw new Error('no sheet of several bulls')
  const { container } = render(<TargetThumb face={sheet} shots={[]} />)
  const [x = 0, y = 0, w = 0, h = 0] = numbers(container.querySelector('svg')?.getAttribute('viewBox') ?? null)
  const r = (sheet.rings[0]?.diameter.value ?? 0) / 2
  for (const b of sheet.bulls) {
    expect([b.x.value - r >= x, b.x.value + r <= x + w]).toEqual([true, true])
    expect([-b.y.value - r >= y, -b.y.value + r <= y + h]).toEqual([true, true])
  }
})
