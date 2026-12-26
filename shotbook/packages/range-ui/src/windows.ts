/** The open windows: sheets, questions, the camera and the calendar. The one opened last lies over the others, and Back closes it. */
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'

interface OpenWindow {
  /** Without it Back passes the window by. */
  close: (() => void) | undefined
  setTop: (top: boolean) => void
  zIndex: number
  setZIndex: (zIndex: number) => void
}

/** Mantine's for a window. All at the same one lie as they were put in the page, which is not as they were opened. */
const lowest = 200

/** The open windows, the top one last. */
const openWindows: OpenWindow[] = []
const watchers = new Set<() => void>()

/** Tells each window where it lies and whether it is the top one: once a key press is over, so that the Escape that closed one does not close the next too. */
const tellTop = () =>
  setTimeout(() => {
    for (const w of openWindows) {
      w.setTop(w === openWindows.at(-1))
      w.setZIndex(w.zIndex)
    }
    for (const tell of watchers) tell()
  })

/** Counts as an open window while `opened`: Back calls `onClose`, as its close button does; not where it `waits` for an answer, which leaves Back to what is under it. Gives the `zIndex` to draw it at, and whether it is the `top` one, which alone may close on Escape. */
export function useWindow(opened: boolean, onClose: () => void, waits = false): { top: boolean; zIndex: number } {
  const [top, setTop] = useState(true)
  const [zIndex, setZIndex] = useState(lowest)
  const close = useEffectEvent(onClose)
  useEffect(() => {
    const over = (openWindows.at(-1)?.zIndex ?? lowest) + 1
    const entry = { close: waits ? undefined : () => close(), setTop, zIndex: over, setZIndex }
    if (opened) openWindows.push(entry)
    tellTop()
    return () => {
      if (opened) openWindows.splice(openWindows.indexOf(entry), 1)
      tellTop()
    }
  }, [opened, waits])
  return { top, zIndex }
}

function watch(tell: () => void): () => void {
  watchers.add(tell)
  return () => watchers.delete(tell)
}

/** `value` as it was when a window opened, until all are closed: a layout that follows the size of the screen would take the open one away. */
export function useSteady<T>(value: T): T {
  const isOpen = useSyncExternalStore(watch, () => openWindows.length > 0)
  const [steady, setSteady] = useState(value)
  if (!isOpen && steady !== value) setSteady(value)
  return isOpen ? steady : value
}

/** Closes the top window; false when none is open. The app calls it on Back, and then stays on the screen. */
export function closeTopWindow(): boolean {
  const top = openWindows.findLast((w) => w.close)
  top?.close?.()
  return top !== undefined
}

/** Closes every window, the top one first: the user goes to another screen. */
export function closeAllWindows(): void {
  for (const { close } of openWindows.toReversed()) close?.()
}
