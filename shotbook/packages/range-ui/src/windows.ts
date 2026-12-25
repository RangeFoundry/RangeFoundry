/** The open windows: sheets, questions, the camera and the calendar. Back closes the top one. */
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react'

interface OpenWindow {
  close: () => void
  setTop: (top: boolean) => void
}

/** The open windows, the top one last. */
const openWindows: OpenWindow[] = []
const watchers = new Set<() => void>()

/** Tells each window whether it is the top one: once a key press is over, so that the Escape that closed one does not close the next too. */
const tellTop = () =>
  setTimeout(() => {
    for (const w of openWindows) w.setTop(w === openWindows.at(-1))
    for (const tell of watchers) tell()
  })

/** Counts as an open window while `opened`: Back calls `onClose`, as its close button does. Whether it is the top one, which alone may close on Escape. */
export function useClosedByBack(opened: boolean, onClose: () => void): boolean {
  const [top, setTop] = useState(true)
  const close = useEffectEvent(onClose)
  useEffect(() => {
    const entry = { close: () => close(), setTop }
    if (opened) openWindows.push(entry)
    tellTop()
    return () => {
      if (opened) openWindows.splice(openWindows.indexOf(entry), 1)
      tellTop()
    }
  }, [opened])
  return top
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
  const top = openWindows.at(-1)
  top?.close()
  return top !== undefined
}

/** Closes every window, the top one first: the user goes to another screen. */
export function closeAllWindows(): void {
  for (const { close } of openWindows.toReversed()) close()
}
