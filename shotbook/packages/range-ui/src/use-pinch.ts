import { type RefObject, useEffect, useRef } from 'react'

/** A point on the screen, client px. */
interface Spot {
  x: number
  y: number
}

/** Two fingers since they came down: `by` how much further apart they are, `from` their middle then, `to` their middle now. */
export interface Pinch {
  by: number
  from: Spot
  to: Spot
}

interface Latest {
  /** Two fingers are down. */
  onStart: () => void
  onPinch: (pinch: Pinch) => void
}

interface State {
  touches: Map<number, Spot>
  start: { middle: Spot; apart: number } | undefined
}

/** The middle and the distance of the first two touches. */
function pairOf(touches: State['touches']): NonNullable<State['start']> | undefined {
  const [a, b] = [...touches.values()]
  return a && b && { middle: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, apart: Math.hypot(a.x - b.x, a.y - b.y) || 1 }
}

function pinchDown(st: State, latest: Latest, e: PointerEvent): void {
  if (e.pointerType !== 'touch') return
  // a primary touch starts a new gesture: touches that ended unseen are dropped
  if (e.isPrimary) {
    st.touches.clear()
    st.start = undefined
  }
  st.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  const pair = pairOf(st.touches)
  if (!pair || st.start) return
  latest.onStart()
  st.start = pair
}

function pinchMove(st: State, latest: Latest, e: PointerEvent): void {
  if (!st.touches.has(e.pointerId)) return
  st.touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
  const pair = pairOf(st.touches)
  if (!st.start || !pair) return
  latest.onPinch({ by: pair.apart / st.start.apart, from: st.start.middle, to: pair.middle })
}

function pinchUp(st: State, e: PointerEvent): void {
  st.touches.delete(e.pointerId)
  // without one of its fingers the pinch is over: another finger starts the next
  st.start = undefined
}

/** Two fingers would scroll the page where one may. */
const keepPage = (e: TouchEvent) => e.touches.length > 1 && e.cancelable && e.preventDefault()

function listen(el: SVGSVGElement, latest: RefObject<Latest>, signal: AbortSignal): void {
  const st: State = { touches: new Map(), start: undefined }
  const options = { capture: true, signal }
  el.addEventListener('pointerdown', (e) => pinchDown(st, latest.current, e), options)
  el.addEventListener('pointermove', (e) => pinchMove(st, latest.current, e), options)
  el.addEventListener('pointerup', (e) => pinchUp(st, e), options)
  el.addEventListener('pointercancel', (e) => pinchUp(st, e), options)
  el.addEventListener('touchmove', keepPage, { passive: false, signal })
}

/** Pinches on `svg` while `on`. One finger is left to the page; `useDrag` drops its own when a second one comes. */
export function usePinch(svg: RefObject<SVGSVGElement | null>, on: boolean, handlers: Latest): void {
  const latest = useRef(handlers)
  useEffect(() => {
    latest.current = handlers
  })
  useEffect(() => {
    const events = new AbortController()
    if (svg.current && on) listen(svg.current, latest, events.signal)
    return () => events.abort()
  }, [svg, on])
}
