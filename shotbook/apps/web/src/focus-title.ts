/** Moves the focus to where the user goes on. */
import type { SetupKey } from '@rangefoundry/session-model'

/** Puts the focus on the title of the screen, when what had it is gone. */
export const focusTitle = (): void => document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })

/** Puts the focus on the value `key` of the setup, or on the one row a phone has for all of them. */
export function focusSetup(key: SetupKey, options?: FocusOptions): void {
  const row = document.getElementById('setup-row') ?? document.getElementById(`setup-${key}`)
  row?.focus(options)
}

/** Opens the setup of the group on a phone; beside the photo it is open, and gets the focus. */
export function openSetup(): void {
  const row = document.getElementById('setup-row')
  if (row) row.click()
  else focusSetup('faceId')
}
