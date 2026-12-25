import type { Point, Shot } from '@rangefoundry/session-model'
import { type MouseEvent, type PointerEvent, type RefObject, useCallback, useEffect, useRef, useState } from 'react'
import { still } from './photo-window.ts'

/** A drag on the target, m: of `shot` in Move, of a box in Delete, or of a finger that looks for the place of a point. */
export interface Drag {
  mode: 'move' | 'delete' | 'place'
  shot: Shot | undefined
  from: Point
  to: Point
  /** Only for a finger, which covers what it points at. */
  finger: Finger | undefined
}

/** A finger as it came down. */
export interface Finger {
  /** Units of the drawing per screen px. */
  k: number
  /** How far the drawing can be seen above and below it, screen px: a bar of the page may cover the rest. */
  above: number
  below: number
}

/** What is under a pointer. */
interface Under {
  at: Point
  shot: Shot | undefined
  /** mm per screen px. */
  k: number
}

type Press = PointerEvent<SVGSVGElement>
type Tap = MouseEvent<SVGSVGElement>

export interface DragProps {
  svg: RefObject<SVGSVGElement | null>
  mode: Drag['mode'] | undefined
  pointed: (e: Tap) => Under | undefined
  /** `slid`: the pointer moved, and did not only rest. */
  onEnd: (drag: Drag, slid: boolean) => void
}

export interface Dragging {
  drag: Drag | undefined
  /** The click that follows a drag is no tap. */
  noTap: RefObject<boolean>
  handlers: {
    onPointerDown: (e: Press) => void
    onPointerMove: (e: Press) => void
    onPointerUp: (e: Press) => void
    onPointerCancel: () => void
  }
}

/** What the page has to know of the pointer that is down. */
export interface Held {
  /** A finger rested, and the loupe is there. */
  held: boolean
  finger: Finger | undefined
}

/** The pointer that is down. */
interface Begun extends Held {
  id: number
  x: number
  y: number
  moved: boolean
  drag: Drag
}

/** Whether it drags: a pointer that only came down may still tap. */
const drags = ({ moved, held }: Begun) => moved || held

/** How long a finger rests before the loupe comes, ms: longer than a tap. */
export const holdTime = 300

/** How far `svg` is on top from the point `x`, `y` in the direction `way`, screen px. */
function seenFrom(svg: SVGSVGElement, x: number, y: number, way: 1 | -1): number {
  const step = 4
  let far = 0
  while (svg.contains(svg.ownerDocument.elementFromPoint(x, y + way * (far + step)))) far += step
  return far
}

export const fingerAt = ({ currentTarget: svg, clientX: x, clientY: y }: Press, k: number): Finger => ({
  k,
  above: seenFrom(svg, x, y, -1),
  below: seenFrom(svg, x, y, 1),
})

/** What a pointer that comes down in `mode` begins, if anything: a mouse needs no loupe to place a point. */
function begin(e: Press, under: Under | undefined, mode: DragProps['mode']): Begun | undefined {
  const isFinger = e.pointerType === 'touch'
  if (e.button !== 0 || !under || !mode || (mode === 'place' && !isFinger)) return undefined
  const { at, shot, k } = under
  const drag = {
    mode,
    shot: mode === 'move' ? shot : undefined,
    from: at,
    to: at,
    finger: isFinger ? fingerAt(e, k) : undefined,
  }
  return { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, held: false, finger: drag.finger, drag }
}

/** Once the loupe is there, the finger moves it and not the page; nor does a finger that rests open the browser's menu, which would end the drag. */
export function useHeldPage(svg: DragProps['svg'], start: RefObject<Held | undefined>): void {
  useEffect(() => {
    const keep = (e: TouchEvent) => start.current?.held && e.cancelable && e.preventDefault()
    const noMenu = (e: Event) => start.current?.finger !== undefined && e.preventDefault()
    const events = new AbortController()
    svg.current?.addEventListener('touchmove', keep, { passive: false, signal: events.signal })
    svg.current?.addEventListener('contextmenu', noMenu, { signal: events.signal })
    return () => events.abort()
  }, [svg, start])
}

/** A touch that was no tap gets no click: what opened when it lifted, such as an editor, may lie under the finger by then. */
export function useNoClick(svg: DragProps['svg'], noTap: RefObject<boolean>): void {
  useEffect(() => {
    const events = new AbortController()
    const { signal } = events
    const noClick = (e: Event) => noTap.current && e.cancelable && e.preventDefault()
    // on the mark itself: a shot that the lift deletes is off the page before its touch ends
    const follow = (e: Event) => e.target?.addEventListener('touchend', noClick, { passive: false, signal })
    svg.current?.addEventListener('touchstart', follow, { passive: true, signal })
    return () => events.abort()
  }, [svg, noTap])
}

/** A second finger anywhere on the page, or another size of `svg`, as when the phone turns, ends what the first one began. */
export function useDropped(svg: DragProps['svg'], start: RefObject<Held | undefined>, drop: () => void): void {
  useEffect(() => {
    const dropBegun = () => start.current && drop()
    const events = new AbortController()
    const size = new ResizeObserver(dropBegun)
    if (svg.current) {
      size.observe(svg.current)
      const page = svg.current.ownerDocument
      page.addEventListener('pointerdown', (e) => !e.isPrimary && dropBegun(), { capture: true, signal: events.signal })
    }
    return () => {
      events.abort()
      size.disconnect()
    }
  }, [svg, start, drop])
}

/** Drags with one finger or the mouse in Move and Delete, each told to `onEnd`, and in `place` those of a finger that rested first: until then its move scrolls the page. A second finger, another size of the target or another mode drops the drag. */
export function useDrag({ svg, mode, pointed, onEnd }: DragProps): Dragging {
  const start = useRef<Begun>(undefined)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const noTap = useRef(false)
  const [drag, setDrag] = useState<Drag>()
  useHeldPage(svg, start)
  useNoClick(svg, noTap)
  const end = useCallback((isTap: boolean) => {
    clearTimeout(timer.current)
    noTap.current = !isTap
    start.current = undefined
    setDrag(undefined)
  }, [])
  const drop = useCallback(() => end(false), [end])
  useDropped(svg, start, drop)
  const down = (e: Press) => {
    if (!e.isPrimary) return end(false)
    end(true)
    const begun = begin(e, pointed(e), mode)
    if (!begun) return
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = begun
    if (mode !== 'place') return
    timer.current = setTimeout(() => {
      begun.held = true
      setDrag(begun.drag)
    }, holdTime)
  }
  const move = (e: Press) => {
    const s = start.current
    const to = pointed(e)?.at
    if (s?.id !== e.pointerId || !to) return
    s.moved ||= Math.hypot(e.clientX - s.x, e.clientY - s.y) > still
    if (s.moved && s.drag.mode === 'place' && !s.held) return end(true)
    s.drag = { ...s.drag, to }
    if (drags(s)) setDrag(s.drag)
  }
  const up = (e: Press) => {
    const s = start.current
    if (s?.id !== e.pointerId) return
    end(!drags(s))
    if (s.drag.mode === mode && drags(s)) onEnd(s.drag, s.moved)
  }
  const lost = () => end(start.current === undefined)
  return {
    drag: drag?.mode === mode ? drag : undefined,
    noTap,
    handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: lost },
  }
}
