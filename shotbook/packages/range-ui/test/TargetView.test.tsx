import { findById, loadTargetFaces, type TargetFace } from '@rangefoundry/range-catalog'
import type { Shot } from '@rangefoundry/session-model'
import { fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { TargetView, type TargetViewProps } from '../src/index.ts'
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
    await userEvent.click(screen.getByRole('button', { name: 'Whole' }))
    expect(viewBox()[2]).toBeGreaterThan(100)
    // now with the new one
    await userEvent.click(screen.getByRole('button', { name: 'Whole', pressed: true }))
    expect(screen.getByRole('button', { name: 'Whole', pressed: false })).toBeTruthy()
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

const texts = () => [...document.querySelectorAll('[data-numbers] text')].map((e) => e.textContent)

describe('TargetView numbers its shots', () => {
  const onRoom = vi.fn<(room: unknown) => void>()
  const target = (list: readonly Shot[], more?: Partial<TargetViewProps>) => (
    <TargetView {...{ label: 'Target', display: metric, face, shots: list, onRoom }} {...more} />
  )

  it('on their holes, those on one place once, and says how many have room', () => {
    const { rerender } = render(target([...some(9, 5), { x: mm(0), y: mm(0) }]))
    expect(texts()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9'])
    expect(document.querySelector('[data-times]')?.textContent).toBe('×2')
    expect(onRoom).toHaveBeenLastCalledWith({ of: 'numbers', shown: 10, all: 10 })
    rerender(target(some(60, 0.1)))
    expect(texts()).toEqual([])
    expect(onRoom).toHaveBeenLastCalledWith({ of: 'numbers', shown: 0, all: 60 })
  })

  it('or none at all where not each has room', () => {
    // two that lie nearly on each other among many free ones
    const list = [...some(9, 5), { x: mm(0), y: mm(20) }, { x: mm(0.2), y: mm(20) }, { x: mm(0.4), y: mm(20) }]
    const { rerender } = render(target(list))
    expect(texts().length).toBeGreaterThan(8)
    expect(texts().length).toBeLessThan(12)
    rerender(target(list, { allOrNone: true }))
    expect(texts()).toEqual([])
  })

  it('but only of the ring that is lit', () => {
    const scores = [9, 8, 9].map((value) => ({ value, innerTen: false }))
    render(target(some(3, 20), { scores, show: ['values'], lit: { value: 9, x: false } }))
    expect(texts()).toEqual(['9', '9'])
    expect(document.querySelectorAll('[data-lit]')).toHaveLength(2)
    expect(document.querySelectorAll('[data-shot][opacity]')).toHaveLength(1)
  })
})

const spies = {
  onOpenShot: vi.fn<(i: number) => void>(),
  onSelectShot: vi.fn<(i: number | undefined) => void>(),
}
beforeEach(() => vi.clearAllMocks())
it('picks a shot out by a tap, or none beside all, and opens nothing by a drag', () => {
  render(<TargetView label="Target" display={metric} face={face} shots={shots} mode="look" {...spies} />)
  tap(110, 105)
  expect(spies.onSelectShot).toHaveBeenLastCalledWith(0)
  tap(190, 10)
  expect(spies.onSelectShot).toHaveBeenLastCalledWith(undefined)
  drag([110, 105], [150, 150])
  expect(spies.onOpenShot).not.toHaveBeenCalled()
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

const nameOf = (e: Element | null) => e?.getAttribute('aria-label')?.slice(0, 6)
const press = (key: string, more = {}) => fireEvent.keyDown(document.activeElement ?? document.body, { key, ...more })

const target = (held: readonly Shot[]) => (
  <TargetView label="Target" display={metric} face={face} shots={held} mode="look" {...spies} />
)

describe('the keys of the TargetView', () => {
  it('has one tab stop: the arrows, Home and End go from shot to shot, and Tab comes back to the last one', () => {
    const three = [...shots, { x: mm(20), y: mm(20) }]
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
    rerender(target(shots))
    expect(stops()).toEqual(['Shot 2'])
  })
})

/** A finger on the target, px. */
const finger = (type: 'pointerDown' | 'pointerMove' | 'pointerUp', [x, y]: [number, number], id = 1) => {
  const svg = layOut()
  svg.setPointerCapture = () => undefined
  const init = { clientX: x, clientY: y, pointerId: id, isPrimary: id === 1, pointerType: 'touch', button: 0 }
  fireEvent[type](svg, init)
}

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

it('enlarges a part of the target by two fingers, and shows the whole again', async () => {
  render(<TargetScreen {...{ label: 'Target', display: metric, face, shots, mode: 'look', whole: true, ...spies }} />)
  const whole = viewBox()
  const button = screen.getByRole('button', { name: 'Whole' })
  expect(button.getAttribute('aria-pressed')).toBe('true')
  spread()
  lift()
  expect(viewBox().map((v) => Math.round(v * 1e6) / 1e6)).toEqual([-27, -27, 54, 54])
  await userEvent.click(button)
  expect(viewBox()).toEqual(whole)
})

const faces = await loadTargetFaces()
const sheets = faces.filter((f) => (f.bulls?.length ?? 0) > 1)

describe('TargetView on a sheet of several bulls', () => {
  it.each(sheets)('draws every bull of $id in the view', (sheet) => {
    const { container } = render(<TargetScreen label="Target" display={metric} face={sheet} />)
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
  })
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
      <TargetView label="Target" display={metric} face={z18} photo={photo} shots={held} mode="look" {...spies} />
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
      <TargetView label="Target" display={metric} face={z18} shots={[]} mode="look" {...spies} />,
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
    expect(spies.onSelectShot).not.toHaveBeenCalled()
  })

  it('keeps the view while a shot in it has the focus', () => {
    // in the view of bull 3 but nearer to the bull below it, less than a step from the edge
    const beside = { x: mm(57.15), y: mm(171.45 - 28.57) }
    render(<TargetView label="Target" display={metric} face={z18} shots={[beside]} mode="look" {...spies} />)
    const [left = 0, top = 0, width = 1] = viewBox()
    tap(((57.15 - left) / width) * 200, ((-171.45 - top) / width) * 200)
    const near = viewBox()
    const shot = screen.getByRole('button', { name: /^Shot 1/ })
    fireEvent.focus(shot)
    expect(viewBox()).toEqual(near)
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

  it('shows a bull large enough for a finger, and follows the focus to another', async () => {
    render(<TargetScreen label="Target" display={metric} face={z18} shots={three} mode="look" {...spies} whole />)
    const whole = viewBox()
    const [left = 0, top = 0, width = 1] = whole
    tap(((57.15 - left) / width) * 200, ((-171.45 - top) / width) * 200)
    expect(spies.onSelectShot).not.toHaveBeenCalled()
    const [x = 0, y = 0, w = 0, h = 0] = viewBox()
    expect([x + w / 2, y + h / 2].map((v) => Math.round(v * 100) / 100)).toEqual([57.15, -171.45])
    // the bull and the paper halfway to the next one
    expect(w).toBeCloseTo(57.15, 9)
    fireEvent.focus(screen.getByRole('button', { name: /^Shot 3/ }))
    expect(viewBox()[0]).toBeCloseTo(-57.15 / 2, 9)
    // the view of all shots takes a tap too
    await userEvent.dblClick(screen.getByRole('button', { name: 'Whole' }))
    expect(viewBox()[2]).toBeGreaterThan(200)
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
