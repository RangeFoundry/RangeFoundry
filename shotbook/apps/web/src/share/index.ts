/** Sharing photos, on only in a build with an upload address (README.md). */

import { createSharing, sharedStore } from '@rangefoundry/photo-sharing'
import { addEnglish } from '@rangefoundry/shotbook-texts'
import { enSharing } from '@rangefoundry/shotbook-texts/sharing-texts'
import { botToken } from './bot-check.ts'

addEnglish(enSharing)

const { VITE_INTAKE_URL: url, VITE_BOT_CHECK_KEY: key, VITE_SHARING_OFF: off } = import.meta.env

/** The photos shared from this device: an earlier build may have shared some even when this one has no upload address. */
export const sharing = createSharing({
  url: key ? url || undefined : undefined,
  off: Boolean(off),
  store: sharedStore(),
  token: () => botToken(key ?? ''),
  online: () => navigator.onLine,
})

/** Whether photos can be shared: not without an upload address, nor in a build that only lets users delete. */
export const offersSharing: boolean = sharing.offers

/** Asks again for deletes the server has not done: now, when the connection is back and when the app is shown again. */
export function keepDeleting(): void {
  if (!sharing.connected) return
  const retry = () => {
    if (navigator.onLine && document.visibilityState === 'visible')
      sharing.retryDeletes().catch((e: unknown) => console.error(e))
  }
  retry()
  window.addEventListener('online', retry)
  document.addEventListener('visibilitychange', retry)
}
