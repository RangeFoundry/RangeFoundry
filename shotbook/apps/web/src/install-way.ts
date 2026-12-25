/** Installing the app: what this browser offers, and whether the app runs installed. */
import { useSyncExternalStore } from 'react'

/** Chromium's offer to install the app, not in the DOM types of TypeScript. */
interface InstallOffer extends Event {
  prompt: () => Promise<unknown>
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: InstallOffer
  }
  interface Navigator {
    /** Safari on an iPhone or iPad only: the app was opened from the Home Screen. */
    standalone?: boolean
  }
}

let offer: InstallOffer | undefined
const listeners = new Set<() => void>()
const setOffer = (next: InstallOffer | undefined) => {
  offer = next
  for (const listener of listeners) listener()
}

// at load, before a screen asks: the browser makes the offer once
window.addEventListener('beforeinstallprompt', (e) => {
  // no banner of the browser's own
  e.preventDefault()
  setOffer(e)
})
window.addEventListener('appinstalled', () => setOffer(undefined))

/** The app runs from the Home Screen of an iPhone or iPad, whose storage is apart from the browser's. */
export const isHomeScreenApp = (): boolean => navigator.standalone === true

/** The app runs in a window of its own, from the Home Screen or the app list. */
export const isInstalled = (): boolean => window.matchMedia('(display-mode: standalone)').matches || isHomeScreenApp()

/** Safari on an iPhone or iPad, which calls itself a Mac; not another browser or an app's web view, whose menus differ. */
const isIosSafari = (): boolean =>
  (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)) &&
  /Version\/[\d.]+ (?:Mobile\/\w+ )?Safari\/[\d.]+$/.test(navigator.userAgent)

/** How to install the app here: the browser's own dialog, or by hand from the Share menu; undefined when installed or not possible. */
export type InstallWay = 'dialog' | 'share-menu'

export function useInstallWay(): InstallWay | undefined {
  const offered = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => offer !== undefined,
  )
  if (isInstalled()) return undefined
  if (offered) return 'dialog'
  return isIosSafari() ? 'share-menu' : undefined
}

/** Opens the browser's install dialog; an offer works once. */
export async function install(): Promise<void> {
  const current = offer
  setOffer(undefined)
  await current?.prompt()
}
