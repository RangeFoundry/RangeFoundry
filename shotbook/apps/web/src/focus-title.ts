/** Moves the focus to where the user goes on. */
import type { SetupKey } from '@rangefoundry/session-model'

/** Puts the focus on the title of the screen, when what had it is gone; while the holes are changed alone, that of the page is hidden. */
export const focusTitle = (): void =>
  (document.querySelector<HTMLElement>('[data-alone] h1') ?? document.querySelector<HTMLElement>('main h1'))?.focus({
    preventScroll: true,
  })

/** Puts the focus on the value `key` of the setup, or on the one row a phone has for all of them. */
export function focusSetup(key: SetupKey, options?: FocusOptions): void {
  const row = document.getElementById('setup-row') ?? document.getElementById(`setup-${key}`)
  row?.focus(options)
}
