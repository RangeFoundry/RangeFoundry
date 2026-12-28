import { type PointerEvent, type RefObject, useEffect } from 'react'

/** A finger as it came down. */
export interface Finger {
  /** Units of the drawing per screen px. */
  k: number
  /** How far the drawing can be seen above and below it, screen px: a bar of the page may cover the rest. */
  above: number
  below: number
}

type Press = PointerEvent<SVGSVGElement>
/** The drawing that the pointer is on. */
type Drawing = RefObject<SVGSVGElement | null>

/** What the page has to know of the pointer that is down. */
export interface Held {
  /** A finger rested, and the loupe is there. */
  held: boolean
  finger: Finger | undefined
}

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

/** Once the loupe is there, the finger moves it and not the page; nor does a finger that rests open the browser's menu, which would end the drag. */
export function useHeldPage(svg: Drawing, start: RefObject<Held | undefined>): void {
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
export function useNoClick(svg: Drawing, noTap: RefObject<boolean>): void {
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
export function useDropped(svg: Drawing, start: RefObject<Held | undefined>, drop: () => void): void {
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
