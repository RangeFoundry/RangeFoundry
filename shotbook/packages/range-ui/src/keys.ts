/** Keyboard shortcuts that stay out of the way of typing. */
import { getHotkeyHandler, type HotkeyItem } from '@mantine/hooks'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

/** Where keys are typed. A switch keeps the focus after a click, so its radio buttons leave the keys to the screen. */
const typing = 'textarea, select, input:not([type="radio"]):not([type="checkbox"]), [role="dialog"]'

/** Ctrl, Cmd or Alt is held: the browser's own shortcut, such as Alt+Left for Back. */
export const isBrowserKey = (e: Pick<KeyboardEvent, 'altKey' | 'ctrlKey' | 'metaKey'>): boolean =>
  e.altKey || e.ctrlKey || e.metaKey

/** The place in a row that a key takes the focus to from that at `i`; undefined for another key. */
export function goneTo(key: string, i: number): number | undefined {
  if (key === 'Home') return 0
  if (key === 'End') return Number.POSITIVE_INFINITY
  if (!key.startsWith('Arrow')) return undefined
  return key === 'ArrowRight' || key === 'ArrowDown' ? i + 1 : i - 1
}

/** A key handler for `items`, which stays out of text fields and open sheets, but for the one it was set in. */
export const onKeys =
  (items: HotkeyItem[]) =>
  (e: KeyboardEvent | ReactKeyboardEvent<HTMLElement>): void => {
    // the window, a target too, has no `closest`
    const at = e.target as Partial<Element> | null
    const field = at?.closest?.(typing)
    const own = e.currentTarget instanceof Node && field?.contains(e.currentTarget)
    if (e.defaultPrevented || (field && !own)) return
    getHotkeyHandler(items)(e)
  }
