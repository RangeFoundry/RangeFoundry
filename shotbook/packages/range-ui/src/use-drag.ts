import { type RefObject, useEffect } from 'react'

/** The drawing that the pointer is on. */
type Drawing = RefObject<SVGSVGElement | null>

/** What the page has to know of the pointer that is down. */
export interface Held {
  /** A finger rested, and the loupe is there. */
  held: boolean
  /** It is a finger, and not a mouse. */
  isFinger: boolean
  /** What the pointer took as it came down: its drag moves that. */
  grab?: object | undefined
}

/** How long a finger rests before the loupe comes, ms: longer than a tap. */
export const holdTime = 300

/** Once the loupe is there, or with something taken, the finger moves that and not the page; nor does a finger that rests open the browser's menu, which would end the drag. */
export function useHeldPage(svg: Drawing, start: RefObject<Held | undefined>): void {
  useEffect(() => {
    const keep = (e: TouchEvent) => (start.current?.held || start.current?.grab) && e.cancelable && e.preventDefault()
    const noMenu = (e: Event) => start.current?.isFinger && e.preventDefault()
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
