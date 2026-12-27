import { act, createEvent, fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { type ReactElement, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type PhotoMark, PhotoView, type PhotoViewProps } from '../src/index.ts'
import { around, framed, inBox, nearest, panned, showing, wholePhoto, zoomed } from '../src/photo-window.ts'
import { render } from './render.tsx'

const size = { width: 400, height: 200 }
const marks: PhotoMark[] = [
  { id: 'a', x: 100, y: 100, r: 5, look: 'sure', label: 'Mark 1, found' },
  { id: 'b', x: 300, y: 100, r: 5, look: 'unsure', label: 'Mark 2, to check' },
]

const spies = {
  onSelect: vi.fn<PhotoViewProps['onSelect']>(),
  onPlace: vi.fn<(p: { x: number; y: number }) => void>(),
  onMove: vi.fn<(id: string, p: { x: number; y: number }) => void>(),
  onDelete: vi.fn<(ids: readonly string[]) => void>(),
}
beforeEach(() => vi.clearAllMocks())

/** The view with its selection held, as a screen does. */
function Held(props: Pick<PhotoViewProps, 'tapMoves'> & { start?: string; of?: readonly PhotoMark[] }): ReactElement {
  const { start, tapMoves, of = marks } = props
  const [selected, setSelected] = useState<string | undefined>(start)
  return (
    <PhotoView
      label="Photo"
      src="photo.jpg"
      size={size}
      marks={of}
      tapMoves={tapMoves}
      placeLabel="Add mark"
      regions={[
        {
          outline: [
            { x: 1, y: 1 },
            { x: 9, y: 1 },
            { x: 9, y: 9 },
          ],
          text: 'about 3 holes here',
        },
      ]}
      {...spies}
      selected={selected}
      onSelect={(id, beside) => {
        if (beside) spies.onSelect(id, beside)
        else spies.onSelect(id)
        setSelected(id)
      }}
    />
  )
}

/** The photo, laid out at 1 screen px per photo px. */
function photo(): Element {
  const svg = screen.getByRole('group', { name: 'Photo' })
  svg.getBoundingClientRect = () => new DOMRect(0, 0, 400, 200)
  svg.setPointerCapture = () => undefined
  return svg
}

const at = (x: number, y: number, pointerId = 1) => ({
  clientX: x,
  clientY: y,
  pointerId,
  isPrimary: pointerId === 1,
  button: 0,
})
/** ms; each lift comes a second after the last one, so that no two are a double tap. */
let clock = 0
function lift(svg: Element, init: ReturnType<typeof at> & { pointerType?: string }, after = 1000): void {
  clock += after
  const up = createEvent.pointerUp(svg, init)
  Object.defineProperty(up, 'timeStamp', { value: clock })
  fireEvent(svg, up)
}
function drag(svg: Element, from: [number, number], to: [number, number]): void {
  fireEvent.pointerDown(svg, at(...from))
  fireEvent.pointerMove(svg, at(...to))
  lift(svg, at(...to))
}

describe('PhotoView', () => {
  it('places a mark where the photo is tapped, and selects a mark tapped', () => {
    render(<Held />)
    const svg = photo()
    drag(svg, [200, 50], [200, 50])
    expect(spies.onPlace).toHaveBeenCalledWith({ x: 200, y: 50 })
    // beside a hole is the next hole
    drag(svg, [107, 100], [107, 100])
    expect(spies.onPlace).toHaveBeenLastCalledWith({ x: 107, y: 100 })
    expect(spies.onSelect).not.toHaveBeenCalled()
    drag(svg, [104, 100], [104, 100])
    expect(spies.onSelect).toHaveBeenLastCalledWith('a')
    expect(spies.onPlace).toHaveBeenCalledTimes(2)
  })

  it.each([
    // a double tap, and two holes that touch
    ['touch', 200, 15, 1],
    ['touch', 250, 14, 2],
    ['touch', 60, 16, 2],
    ['mouse', 150, 2, 1],
    ['mouse', 150, 13, 2],
  ])('of a %s taken twice within %s ms, %s px apart, gets %s marks', (pointerType, ms, px, times) => {
    render(<Held />)
    const svg = photo()
    for (const [x, after] of [
      [200, 1000],
      [200 + px, ms],
    ] as const) {
      fireEvent.pointerDown(svg, { ...at(x, 50), pointerType })
      lift(svg, { ...at(x, 50), pointerType }, after)
    }
    expect(spies.onPlace).toHaveBeenCalledTimes(times)
  })

  it('moves the selected mark by a drag; a drag beside it moves nothing, and a tap there only ends the selection', () => {
    render(<Held start="a" />)
    const svg = photo()
    drag(svg, [102, 100], [132, 110])
    expect(spies.onMove).toHaveBeenLastCalledWith('a', { x: 130, y: 110 })
    drag(svg, [300, 100], [340, 100])
    expect(spies.onMove).toHaveBeenCalledTimes(1)
    drag(svg, [200, 50], [200, 50])
    expect(spies.onMove).toHaveBeenCalledTimes(1)
    expect(spies.onSelect).toHaveBeenLastCalledWith(undefined)
    expect(spies.onPlace).not.toHaveBeenCalled()
    drag(svg, [200, 20], [200, 20])
    expect(spies.onPlace).toHaveBeenCalledTimes(1)
  })

  it('moves the selected mark by a tap where a tap moves', () => {
    render(<Held start="a" tapMoves />)
    drag(photo(), [200, 50], [200, 50])
    expect(spies.onMove.mock.calls).toEqual([['a', { x: 200, y: 50 }]])
    expect(spies.onSelect).toHaveBeenLastCalledWith(undefined)
  })
})

describe('PhotoView by two fingers, keys and buttons', () => {
  it('zooms on a pinch and places nothing', () => {
    render(<Held />)
    const svg = photo()
    fireEvent.pointerDown(svg, at(150, 100, 1))
    fireEvent.pointerDown(svg, at(250, 100, 2))
    fireEvent.pointerMove(svg, at(350, 100, 2))
    fireEvent.pointerUp(svg, at(350, 100, 2))
    fireEvent.pointerUp(svg, at(150, 100, 1))
    expect(Number(svg.getAttribute('viewBox')?.split(' ')[2])).toBeCloseTo(200)
    expect(spies.onPlace).not.toHaveBeenCalled()
  })

  it('works by keyboard as the target does: arrows go to a mark, with Alt they move it, Delete deletes, Enter selects, the button places', async () => {
    const user = userEvent.setup()
    render(<Held />)
    expect(photo().getAttribute('aria-describedby')).toBe(screen.getByText(/^The arrows go from mark to mark\./).id)
    const mark = screen.getByRole('button', { name: 'Mark 2, to check' })
    const first = screen.getByRole('button', { name: 'Mark 1, found' })
    expect([first.tabIndex, mark.tabIndex]).toEqual([0, -1])
    first.focus()
    await user.keyboard('{ArrowUp}{ArrowDown}{ArrowRight}')
    expect(document.activeElement).toBe(mark)
    // Tab goes past the others, and comes back to this one
    expect([first.tabIndex, mark.tabIndex]).toEqual([-1, 0])
    expect(spies.onMove).not.toHaveBeenCalled()
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
    expect(spies.onMove).toHaveBeenLastCalledWith('b', { x: 300, y: 99 }, true)
    await user.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}')
    expect(spies.onMove).toHaveBeenLastCalledWith('b', { x: 310, y: 100 }, true)
    await user.keyboard('{Enter}')
    expect(mark.getAttribute('aria-pressed')).toBe('true')
    await user.keyboard('{Delete}')
    expect(spies.onDelete).toHaveBeenCalledWith(['b'])
    // from the photo itself it deletes the selected one
    fireEvent.keyDown(photo(), { key: 'Delete' })
    expect(spies.onDelete).toHaveBeenCalledTimes(2)
    await user.click(screen.getByRole('button', { name: 'Add mark' }))
    expect(spies.onPlace).toHaveBeenCalledWith({ x: 200, y: 100 })
  })

  it('takes a tap for a new mark once the selected one is gone or hidden', () => {
    render(<Held start="gone" />)
    drag(photo(), [200, 50], [200, 50])
    expect(spies.onPlace).toHaveBeenCalledWith({ x: 200, y: 50 })
    expect(spies.onMove).not.toHaveBeenCalled()
  })

  it('names the areas it cannot count, and zooms and fits by button', async () => {
    const user = userEvent.setup()
    render(<Held />)
    expect(screen.getByRole('img', { name: 'about 3 holes here' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(photo().getAttribute('viewBox')).toBe('100 50 200 100')
    fireEvent.keyDown(photo(), { key: 'ArrowRight' })
    expect(photo().getAttribute('viewBox')).toBe('120 50 200 100')
    await user.click(screen.getByRole('button', { name: 'Fit photo' }))
    expect(photo().getAttribute('viewBox')).toBe('0 0 400 200')
  })
})

/** The corners of a target 80 px wide. */
const square = (x: number) => [
  { x, y: 60 },
  { x: x + 80, y: 140 },
]

/** How much of the photo is in view, px. */
const shownWidth = () => Number(photo().getAttribute('viewBox')?.split(' ')[2])

const View = ({ found }: { found: boolean }) => (
  <PhotoView
    {...{ label: 'Photo', src: 'photo.jpg', size, marks, placeLabel: 'Place', ...spies }}
    fitTo={found ? square(160) : undefined}
    whole={found ? { points: square(80), label: 'Whole target' } : undefined}
  />
)

describe('the view at the start', () => {
  it('goes to the marks once they are found, and the button beside the zoom to the whole target', async () => {
    const { rerender } = render(<View found={false} />)
    expect(shownWidth()).toBe(400)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Fit photo' }).disabled).toBe(true)
    rerender(<View found />)
    expect(photo().getAttribute('viewBox')).toBe('112 56 176 88')
    const whole = screen.getByRole<HTMLButtonElement>('button', { name: 'Whole target' })
    await userEvent.click(whole)
    expect(photo().getAttribute('viewBox')).toBe('32 56 176 88')
    expect(whole.disabled).toBe(true)
  })

  it('stays where the user moved it', async () => {
    const { rerender } = render(<View found={false} />)
    await userEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    rerender(<View found />)
    expect(shownWidth()).toBe(200)
  })
})

it('draws a mark to check as a ring alone, which hides no hole beside it', () => {
  render(<Held />)
  expect(screen.getByRole('button', { name: 'Mark 2, to check' }).textContent).toBe('')
})

const focused = () => document.activeElement?.getAttribute('aria-label')

describe('two marks that overlap, and the edge of the view', () => {
  const close: PhotoMark[] = [
    { id: 'under', x: 100, y: 100, r: 9, look: 'sure', label: 'Under' },
    { id: 'top', x: 108, y: 100, r: 9, look: 'sure', label: 'Top' },
  ]

  it('gives the keys to the mark a tap selects, whichever the browser focused', () => {
    render(<Held of={close} />)
    const svg = photo()
    fireEvent.pointerDown(svg, at(103, 100))
    // the press lands on the mark drawn on top
    screen.getByRole('button', { name: 'Top' }).focus()
    fireEvent.pointerUp(svg, at(103, 100))
    expect(focused()).toBe('Under')
    drag(svg, [103, 100], [103, 100])
    expect(focused()).toBe('Photo')
  })

  it('keeps the focus there when the mouse press after a touch comes', () => {
    render(<Held of={close} />)
    const svg = photo()
    drag(svg, [103, 100], [103, 100])
    // not cancelled, it would move the focus to the mark on top
    expect(fireEvent.mouseDown(screen.getByRole('button', { name: 'Top' }))).toBe(false)
    expect(focused()).toBe('Under')
    drag(svg, [200, 50], [200, 50])
    expect(focused()).toBe('Photo')
  })
})

describe('held keys and the shortcuts of the browser on the photo', () => {
  it('ignores them for the mark and for the photo', () => {
    render(<Held start="a" />)
    const mark = screen.getByRole('button', { name: 'Mark 1, found' })
    for (const on of [mark, photo()]) {
      fireEvent.keyDown(on, { key: 'Delete', repeat: true })
      fireEvent.keyDown(on, { key: 'Backspace', metaKey: true })
      fireEvent.keyDown(on, { key: 'Delete', ctrlKey: true })
      expect(fireEvent.keyDown(on, { key: 'ArrowLeft', ctrlKey: true })).toBe(true)
    }
    // the page before, where no mark has the focus
    expect(fireEvent.keyDown(photo(), { key: 'ArrowLeft', altKey: true })).toBe(true)
    expect(spies.onDelete).not.toHaveBeenCalled()
    expect(spies.onMove).not.toHaveBeenCalled()
  })
})

/** A finger on the photo, px. */
const finger = (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel', x: number, y: number, id = 1) => {
  const init = { ...at(x, y, id), pointerType: 'touch' }
  if (type === 'pointerUp') lift(photo(), init)
  else fireEvent[type](photo(), init)
}
const loupe = () => document.querySelector('[data-loupe]')
/** Until the loupe comes. */
const rest = () => {
  act(() => {
    vi.advanceTimersByTime(300)
  })
}
/** The point in the middle of the loupe. */
const crossed = () => {
  const [, x = '', y = ''] = /scale\(4\) translate\((\S+) (\S+)\)/.exec(loupe()?.innerHTML ?? '') ?? []
  return { x: -Number(x), y: -Number(y) }
}
const tap = (x: number, y: number) => {
  finger('pointerDown', x, y)
  finger('pointerUp', x, y)
}
const nothingDone = () => {
  for (const spy of [spies.onPlace, spies.onMove, spies.onDelete]) expect(spy).not.toHaveBeenCalled()
}

describe('a finger on the PhotoView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('that rests gets the loupe, which follows also a drift of 4 px, and the mark lands at its cross', () => {
    render(<Held />)
    finger('pointerDown', 200, 50)
    expect(loupe()).toBeNull()
    rest()
    expect(crossed()).toEqual({ x: 200, y: 50 })
    finger('pointerMove', 203, 52)
    expect(crossed()).toEqual({ x: 203, y: 52 })
    // the lift itself may be a little beside
    finger('pointerUp', 204, 53)
    expect(loupe()).toBeNull()
    expect(spies.onPlace.mock.calls).toEqual([[{ x: 203, y: 52 }]])
  })

  it('that rests on a mark selects it, and one that slides there from elsewhere places one', () => {
    render(<Held />)
    finger('pointerDown', 104, 100)
    rest()
    // a drift off the mark is no slide
    finger('pointerMove', 107, 100)
    finger('pointerUp', 107, 100)
    expect(spies.onSelect).toHaveBeenLastCalledWith('a')
    nothingDone()
    // inside the hole of the other
    finger('pointerDown', 200, 50)
    rest()
    finger('pointerMove', 298, 100)
    finger('pointerUp', 298, 100)
    expect(spies.onPlace.mock.calls).toEqual([[{ x: 298, y: 100 }]])
    expect(spies.onSelect).toHaveBeenLastCalledWith(undefined)
  })

  it('that rests beside a mark places one there, as near as a hole that touches it', () => {
    render(<Held />)
    for (const [i, x] of [106, 110, 116, 121].entries()) {
      finger('pointerDown', x, 100)
      rest()
      expect(crossed()).toEqual({ x, y: 100 })
      finger('pointerUp', x, 100)
      expect(spies.onPlace.mock.calls[i]).toEqual([{ x, y: 100 }])
    }
    expect(spies.onSelect).not.toHaveBeenCalled()
  })

  it('that leaves the photo sets nothing, and one that moves at once gets no loupe', () => {
    render(<Held />)
    finger('pointerDown', 200, 50)
    rest()
    finger('pointerMove', 200, 230)
    expect(loupe()).toBeNull()
    finger('pointerUp', 200, 230)
    finger('pointerDown', 200, 50)
    finger('pointerMove', 200, 80)
    rest()
    expect(loupe()).toBeNull()
    finger('pointerUp', 200, 80)
    nothingDone()
  })
})

describe('a finger on the selected mark of the PhotoView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('that drags it sees it enlarged from the start; a mouse does not', () => {
    render(<Held start="a" />)
    // the finger is 6 px beside the mark
    finger('pointerDown', 106, 100)
    expect(crossed()).toEqual({ x: 100, y: 100 })
    finger('pointerMove', 136, 110)
    expect(crossed()).toEqual({ x: 130, y: 110 })
    finger('pointerUp', 136, 110)
    expect(spies.onMove.mock.calls).toEqual([['a', { x: 130, y: 110 }]])
    fireEvent.pointerDown(photo(), at(106, 100))
    fireEvent.pointerMove(photo(), at(136, 110))
    expect(loupe()).toBeNull()
  })

  it.each([
    ['slipped 8 px as it tapped', 8, 150, 0],
    ['slipped 8 px as it tapped slowly', 8, 400, 0],
    ['moved 20 px at once', 20, 150, 1],
  ])('that %s, moves it so often: %s px in %s ms: %s', (_, px, ms, times) => {
    render(<Held start="a" />)
    const down = createEvent.pointerDown(photo(), { ...at(100, 100), pointerType: 'touch' })
    Object.defineProperty(down, 'timeStamp', { value: clock })
    fireEvent(photo(), down)
    finger('pointerMove', 100 + px, 100)
    lift(photo(), { ...at(100 + px, 100), pointerType: 'touch' }, ms)
    expect(spies.onMove).toHaveBeenCalledTimes(times)
    expect(spies.onPlace).not.toHaveBeenCalled()
  })

  it('that went out and came back moves it by the little that is left', () => {
    render(<Held start="a" />)
    finger('pointerDown', 100, 100)
    finger('pointerMove', 108, 100)
    expect(crossed()).toEqual({ x: 100, y: 100 })
    finger('pointerMove', 120, 100)
    finger('pointerMove', 103, 100)
    finger('pointerUp', 103, 100)
    expect(spies.onMove.mock.calls).toEqual([['a', { x: 103, y: 100 }]])
  })

  // while a tap moves the selected mark it goes through the others
  it.each([false, true])(
    'that comes down on another mark within its reach moves neither, tap moves: %s',
    (tapMoves) => {
      const near: PhotoMark = { id: 'c', x: 112, y: 100, r: 5, look: 'sure', label: 'Mark 3, found', through: tapMoves }
      render(<Held start="a" of={[...marks, near]} tapMoves={tapMoves} />)
      finger('pointerDown', 111, 100)
      finger('pointerMove', 141, 100)
      finger('pointerUp', 141, 100)
      expect(spies.onMove).not.toHaveBeenCalled()
    },
  )
})

describe('a finger over a mark of the PhotoView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('that taps near a mark selects it and tells where, the nearest of several; a mouse there places one', () => {
    const near: PhotoMark = { id: 'c', x: 114, y: 100, r: 5, look: 'hand', label: 'Mark 3, by you' }
    render(<Held of={[...marks, near]} />)
    tap(300, 112)
    tap(108, 103)
    // on it
    tap(98, 100)
    expect(spies.onSelect.mock.calls).toEqual([['b', { x: 300, y: 112 }], ['c', { x: 108, y: 103 }], ['a']])
    tap(200, 50)
    nothingDone()
    tap(300, 114)
    drag(photo(), [300, 112], [300, 112])
    expect(spies.onPlace.mock.calls).toEqual([[{ x: 300, y: 114 }], [{ x: 300, y: 112 }]])
  })

  it('that slid sets a mark also where it came down, on a mark', () => {
    render(<Held />)
    finger('pointerDown', 102, 100)
    rest()
    finger('pointerMove', 112, 100)
    finger('pointerMove', 103, 100)
    finger('pointerUp', 103, 100)
    expect(spies.onPlace.mock.calls).toEqual([[{ x: 103, y: 100 }]])
    expect(spies.onSelect).not.toHaveBeenCalled()
  })

  it.each([false, true])('goes through the point of aim, rested: %s', (rests) => {
    const aim: PhotoMark = { id: 'aim', x: 200, y: 100, r: 7, look: 'aim', label: 'Point of aim', through: true }
    render(<Held of={[...marks, aim]} />)
    finger('pointerDown', 200, 100)
    if (rests) rest()
    finger('pointerUp', 200, 100)
    expect(spies.onPlace.mock.calls).toEqual([[{ x: 200, y: 100 }]])
    expect(spies.onSelect).not.toHaveBeenCalled()
  })

  it.each([200, 206])('lets go of the point of aim that the keys selected, tapped at %s px', (x) => {
    const aim: PhotoMark = { id: 'aim', x: 200, y: 100, r: 7, look: 'aim', label: 'Point of aim', through: true }
    render(<Held of={[...marks, aim]} />)
    fireEvent.keyDown(screen.getByRole('button', { name: 'Point of aim' }), { key: 'Enter' })
    expect(spies.onSelect).toHaveBeenLastCalledWith('aim')
    finger('pointerDown', x, 100)
    finger('pointerUp', x, 100)
    expect(spies.onSelect).toHaveBeenLastCalledWith(undefined)
    nothingDone()
    // the next one goes through it again
    finger('pointerDown', x, 100)
    finger('pointerUp', x, 100)
    expect(spies.onPlace.mock.calls).toEqual([[{ x, y: 100 }]])
  })
})

describe('a finger beside the selected mark of the PhotoView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('that comes back to where it took a mark from beside sets none there: it drags the mark, from every side', () => {
    render(<Held />)
    tap(112, 100)
    expect(spies.onSelect).toHaveBeenLastCalledWith('a', { x: 112, y: 100 })
    for (const [x, y] of [
      [112, 100],
      [104, 100],
      [88, 100],
      [100, 115],
      [100, 85],
    ] as const) {
      finger('pointerDown', x, y)
      rest()
      finger('pointerMove', x + 20, y)
      finger('pointerUp', x + 20, y)
    }
    expect(spies.onMove.mock.calls).toEqual(Array.from({ length: 5 }, () => ['a', { x: 120, y: 100 }]))
    // resting there lets go of it, and sets nothing
    finger('pointerDown', 112, 100)
    rest()
    finger('pointerUp', 112, 100)
    expect(spies.onSelect).toHaveBeenLastCalledWith(undefined)
    expect(spies.onPlace).not.toHaveBeenCalled()
  })
})

describe('a finger held on the PhotoView', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it.each([undefined, 'a'])(
    'is dropped, selected: %s, by a second finger beside, a turn and a cancelled touch',
    (start) => {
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
      render(<Held {...(start && { start })} />)
      const ends = [
        () => fireEvent.pointerDown(document.body, { pointerId: 2, isPrimary: false, pointerType: 'touch' }),
        () => act(() => resized?.()),
        () => finger('pointerCancel', 150, 80),
      ]
      for (const end of ends) {
        finger('pointerDown', 104, 100)
        rest()
        finger('pointerMove', 150, 80)
        expect(loupe()).not.toBeNull()
        end()
        expect(loupe()).toBeNull()
        finger('pointerMove', 160, 80)
        finger('pointerUp', 160, 80)
      }
      nothingDone()
    },
  )

  it('gets no click after it rested or dragged, but after a tap', () => {
    render(<Held />)
    const clickless = () => {
      const touch = new Event('touchend', { bubbles: true, cancelable: true })
      act(() => {
        photo().dispatchEvent(touch)
      })
      return touch.defaultPrevented
    }
    fireEvent.touchStart(photo())
    finger('pointerDown', 200, 50)
    finger('pointerUp', 200, 50)
    expect(clickless()).toBe(false)
    finger('pointerDown', 200, 50)
    rest()
    finger('pointerUp', 200, 50)
    expect(clickless()).toBe(true)
  })

  it('has the loupe in the part of the photo that no bar covers', () => {
    render(<Held />)
    const svg = photo()
    vi.spyOn(document, 'elementFromPoint').mockImplementation((_, y) => (y > 60 && y < 160 ? svg : document.body))
    finger('pointerDown', 200, 70)
    rest()
    const glass = loupe()?.querySelector('circle')
    const [cy = 0, r = 0] = ['cy', 'r'].map((name) => Number(glass?.getAttribute(name)))
    expect(r).toBeGreaterThan(25)
    expect(cy - r).toBeGreaterThanOrEqual(60)
    expect(cy + r).toBeLessThanOrEqual(160)
  })
})

describe('the button that places a mark', () => {
  it('shows only while keys are used, and never places two marks on one spot', async () => {
    const user = userEvent.setup()
    render(<Held of={[...marks, { id: 'c', x: 201, y: 100, r: 5, look: 'hand', label: 'Mark 3' }]} />)
    const button = screen.getByRole('button', { name: 'Add mark' })
    expect(button.style.opacity).toBe('0')
    act(() => photo().parentElement?.querySelector('svg')?.focus())
    await user.keyboard('{Tab}')
    expect(button.style.opacity).toBe('')
    act(() => button.focus())
    await user.keyboard('{Enter}')
    expect(spies.onPlace).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mark 3' }))
    // it goes only as the finger lifts: the photo may grow by its room, which drops a gesture
    fireEvent.pointerDown(photo(), at(200, 20))
    expect(button.style.opacity).toBe('')
    fireEvent.pointerUp(photo(), at(200, 20))
    expect(button.style.opacity).toBe('0')
  })

  it('places a mark on the point of aim', async () => {
    const user = userEvent.setup()
    render(<Held of={[{ id: 'aim', x: 200, y: 100, r: 7, look: 'aim', label: 'Point of aim' }]} />)
    act(() => screen.getByRole('button', { name: 'Add mark' }).focus())
    await user.keyboard('{Enter}')
    expect(spies.onPlace).toHaveBeenCalledWith({ x: 200, y: 100 })
  })

  const placed: PhotoMark = { id: 'new', x: 200, y: 100, r: 5, look: 'aim', label: 'Placed' }
  it.each([
    ['before the others', marks, [placed, ...marks]],
    ['after the others', marks, [...marks, placed]],
    ['after others that were hidden', [], [...marks, placed]],
  ])('focuses the mark the button places: %s', async (_, shown, next) => {
    const user = userEvent.setup()
    function Placing(): ReactElement {
      const [now, setNow] = useState(shown)
      const view = { label: 'Photo', src: 'photo.jpg', size, marks: now, placeLabel: 'Place point' }
      return <PhotoView {...view} {...spies} onPlace={() => setNow(next)} />
    }
    render(<Placing />)
    act(() => screen.getByRole('button', { name: 'Place point' }).focus())
    await user.keyboard('{Enter}')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Placed' }))
  })
})

describe('the part of the photo in view', () => {
  it('stays on the photo, up to 16 times enlarged', () => {
    const whole = wholePhoto(size)
    expect(panned(whole, size, 50, -50)).toEqual(whole)
    expect(zoomed(whole, size, 0.5, { x: 0, y: 0 })).toEqual(whole)
    expect(zoomed(whole, size, 100, { x: 400, y: 200 })).toEqual({ x: 375, y: 187.5, w: 25 })
  })

  it('moves to a point outside it only', () => {
    const view = { x: 0, y: 0, w: 100 }
    expect(showing(view, size, { x: 50, y: 25 })).toBe(view)
    expect(showing(view, size, { x: 200, y: 100 })).toEqual({ x: 150, y: 75, w: 100 })
  })

  it('shows a photo whole in an area of another shape, in the middle, with the room for the buttons below it', () => {
    expect(framed(size, { width: 400, height: 400 })).toEqual({
      width: 400,
      height: 400,
      left: 0,
      top: 0,
      covered: 0.15,
    })
    // 60 px of the 160 are below the photo, so that a hole at its edge can be moved clear of the buttons
    expect(framed(size, { width: 400, height: 160 })).toEqual({
      width: 800,
      height: 320,
      left: 200,
      top: 0,
      covered: 0.375,
    })
    // not laid out yet
    expect(framed(size, { width: 0, height: 0 })).toEqual({ ...size, left: 0, top: 0, covered: 0 })
  })

  it('fits points with a twentieth of room on each side, and stays on the photo', () => {
    const bare = framed(size)
    // 80 px high needs 160 px of width
    expect(around(square(160), bare)).toEqual({ x: 112, y: 56, w: 176 })
    expect(around(square(0), bare)).toEqual({ x: 0, y: 56, w: 176 })
    // buttons over the lower half: the points come into the upper one
    expect(
      around(
        [
          { x: 180, y: 60 },
          { x: 220, y: 80 },
        ],
        { ...bare, covered: 0.5 },
      ),
    ).toEqual({ x: 156, y: 59, w: 88 })
  })

  it('takes the items in a box, whichever way it was dragged, with those on its edge', () => {
    const [from, to] = [
      { x: 310, y: 90 },
      { x: 100, y: 100 },
    ]
    expect(inBox(marks, { from, to })).toEqual([0, 1])
    expect(inBox(marks, { from: to, to: from })).toEqual([0, 1])
    expect(inBox(marks, { from, to: { x: 101, y: 100 } })).toEqual([1])
    expect(inBox(marks, { from, to: from })).toEqual([])
  })

  it('takes the nearest item within reach', () => {
    expect(nearest(marks, { x: 290, y: 100 }, 22)).toBe(1)
    expect(nearest(marks, { x: 200, y: 100 }, 22)).toBeUndefined()
  })
})

it('says how many marks lie on one place inside the view, also at its edges and with no free place', () => {
  const corners = [
    [6, 6],
    [394, 6],
    [6, 194],
    [394, 194],
  ].map(([x = 0, y = 0], i) => ({ id: `c${i}`, x, y, r: 5, look: 'sure' as const, label: `Mark ${i}`, times: 3 }))
  const all = Array.from({ length: 800 }, (_, i) => ({
    id: `m${i}`,
    x: (i % 40) * 10 + 5,
    y: Math.floor(i / 40) * 10 + 5,
    r: 8,
    look: 'sure' as const,
    label: 'Mark',
    times: i === 0 ? 2 : 1,
  }))
  for (const of of [corners, all]) {
    const { container, unmount } = render(<Held of={of} />)
    const signs = [...container.querySelectorAll('[data-times] rect')]
    expect(signs).toHaveLength(of === corners ? 4 : 1)
    for (const sign of signs) {
      const [x = 0, y = 0, w = 0, h = 0] = ['x', 'y', 'width', 'height'].map((n) => Number(sign.getAttribute(n)))
      expect([x >= 0, y >= 0, x + w <= size.width, y + h <= size.height]).toEqual([true, true, true, true])
    }
    unmount()
  }
})
