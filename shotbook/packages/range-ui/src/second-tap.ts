/** Keeps a double tap on the button that opens a window from answering what the window asks. */
import { type MouseEvent, type PointerEvent as Press, useEffect, useRef } from 'react'

/** Longer than the 300 ms a browser takes for a double tap, ms. */
const soon = 500
/** A little longer than a double tap: what is pressed after a window closed is often meant, ms. */
const doubleTap = 350
/**
 * How long a guard listens, ms: longer than a slow phone draws, as WebKit ends it before it hands over a tap that waited
 * for the drawing. Which tap is dropped goes by the time stamps alone.
 */
const listening = 10_000
/** The width of a finger tip, px. */
const beside = 48

export interface Tap {
  x: number
  y: number
  time: number
}

/** By place and time, as a browser may count each tap of a double tap as a first one. */
const isSecond = (
  e: Pick<globalThis.MouseEvent, 'clientX' | 'clientY' | 'timeStamp'>,
  first: Tap | undefined,
  within: number,
) =>
  first !== undefined &&
  e.timeStamp - first.time < within &&
  Math.hypot(e.clientX - first.x, e.clientY - first.y) < beside

/** Drops a click whole: stopped only, it would still tick a checkbox. */
export function dropClick(e: Pick<Event, 'preventDefault' | 'stopPropagation'>): void {
  e.preventDefault()
  e.stopPropagation()
}

/** Drops the second tap of the double tap whose `first` one took away what it was on: it would land on what comes up there. */
export function dropSecond(first: Tap | undefined): void {
  // a mouse counts its clicks, a finger not in every browser; WebKit calls the click of a finger one of a mouse
  let finger = true
  const press = (e: PointerEvent) => {
    finger = e.pointerType !== 'mouse'
  }
  const drop = (e: globalThis.MouseEvent) => {
    if (e.detail > 1 ? isSecond(e, first, soon) : e.detail > 0 && finger && isSecond(e, first, doubleTap)) dropClick(e)
  }
  const listen = { capture: true, signal: AbortSignal.timeout(listening) }
  addEventListener('pointerdown', press, listen)
  addEventListener('click', drop, listen)
}

/**
 * For a button that puts something else under the pointer, as a drawing that goes by its presses: drops the second tap
 * of a double tap on it, with its press.
 */
export function dropNext(first: Tap | undefined): void {
  if (!first) return
  let isAgain = false
  const drop = (e: globalThis.MouseEvent) => {
    if (e.type === 'pointerdown') isAgain = isSecond(e, first, soon)
    // the click of a press just in time comes later; a key or a screen reader clicks without a press
    if (isAgain && e.timeStamp - first.time < 2 * soon && (e.type !== 'click' || e.detail > 0)) dropClick(e)
  }
  const listen = { capture: true, signal: AbortSignal.timeout(listening) }
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'click'] as const) addEventListener(type, drop, listen)
}

/** The place and time of a click; none of one by keyboard or a screen reader, which has no place. */
export const tapOf = (
  e: Pick<globalThis.MouseEvent, 'detail' | 'clientX' | 'clientY' | 'timeStamp'>,
): Tap | undefined =>
  e.detail > 0 && (e.clientX !== 0 || e.clientY !== 0) ? { x: e.clientX, y: e.clientY, time: e.timeStamp } : undefined

/**
 * For `onClickCapture` of a window: drops a click that follows the click before the window opened at the same place, as
 * nobody has read it by then, and any click while a window that `slides` still comes in. A press by keyboard counts.
 * Once the window closes, the page under it does not take the second tap of the double tap that closed it either.
 */
export function useSecondTap(opened: boolean, slides = false): (e: MouseEvent) => void {
  const last = useRef<Tap>(undefined)
  const opener = useRef<Tap>(undefined)
  useEffect(() => {
    const note = (e: globalThis.MouseEvent) => {
      last.current = tapOf(e)
    }
    addEventListener('click', note, true)
    return () => removeEventListener('click', note, true)
  }, [])
  useEffect(() => {
    if (opened) opener.current = last.current
    return () => {
      if (!opened) return
      // closed by a key or by Back, the last click is the one that opened it
      dropSecond(last.current === opener.current ? undefined : last.current)
    }
  }, [opened])
  return (e) => {
    if (e.detail === 0) return
    // none in a test without a layout
    const moves = slides ? (e.currentTarget.querySelector('[role="dialog"]')?.getAnimations?.() ?? []) : []
    if (moves.length > 0 || isSecond(e, opener.current, soon)) dropClick(e)
  }
}

/** The last press on a button for {@link useOncePressed}. */
let lastOnce: Tap | undefined

/**
 * For an element around buttons marked `data-once`, which do something else once pressed: drops the second tap of a
 * double tap on them, also where the element is a new one by then, as the next of several photos. After a tap on anything else, or a text typed, the next one counts; a press by keyboard always.
 */
export function useOncePressed(): { onClickCapture: (e: MouseEvent) => void; onInput: () => void } {
  const first = useRef<number>(undefined)
  const onInput = () => {
    first.current = undefined
    lastOnce = undefined
  }
  const onClickCapture = (e: MouseEvent) => {
    const path = e.nativeEvent.composedPath()
    const onOne = [...e.currentTarget.querySelectorAll('[data-once]')].some((b) => path.includes(b))
    // the system may allow a mouse more time than `soon`
    const isAgain =
      first.current === undefined ? isSecond(e, lastOnce, soon) : e.detail === 2 || e.timeStamp - first.current < soon
    if (!onOne || e.detail === 0) onInput()
    else if (isAgain) dropClick(e)
    else {
      first.current = e.timeStamp
      lastOnce = tapOf(e)
    }
  }
  return { onClickCapture, onInput }
}

/**
 * On a drawing, the second tap of a double tap of a finger: within this time, ms, and this far, px, of the tap that
 * counted. Tighter than for a window, as a shot too many shows and can be undone, and one that is lost may not be seen.
 */
const onDrawing = { ms: 225, px: 16 }

/** Whether a tap at `now` is the second one of a double tap on a drawing after the tap `last` that counted. */
export const isDouble = (now: Tap, last: Tap | undefined, px: number = onDrawing.px): boolean =>
  last !== undefined && now.time - last.time < onDrawing.ms && Math.hypot(now.x - last.x, now.y - last.y) < px

/**
 * The taps on a drawing, each told to `onTap` once with what `pointed` finds under it: where the pointer lifted, as a
 * browser moves the click of a finger onto the nearest mark. The second one of a double tap or a double click is none.
 */
export function useTaps<E extends Element, U>(
  pointed: (e: MouseEvent<E>) => U | undefined,
  onTap: (under: U) => void,
): { down: () => void; up: (e: Press<E>) => void; click: (e: MouseEvent<E>) => void } {
  const lifted = useRef<Tap & { under: U | undefined; finger: boolean }>(undefined)
  const counted = useRef<Tap>(undefined)
  const down = () => {
    lifted.current = undefined
  }
  return {
    down,
    up: (e) => {
      const { clientX: x, clientY: y, timeStamp: time, pointerType } = e
      lifted.current = { x, y, time, under: pointed(e), finger: pointerType !== 'mouse' }
    },
    click: (e) => {
      const up = lifted.current
      const last = counted.current
      down()
      const isAgain = up?.finger ? isDouble(up, last) : e.detail > 1
      const under = up?.under ?? pointed(e)
      if (isAgain || !under) return
      counted.current = up
      onTap(under)
    },
  }
}
