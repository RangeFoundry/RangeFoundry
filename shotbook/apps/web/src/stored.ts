/** Small values this browser keeps between visits, such as the settings. With site data blocked each access throws: then nothing is read and nothing is kept, and the app works all the same. */

/** The value kept under `key`; null without one, or when the browser refuses. */
export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Keeps `value` under `key`, or deletes it when undefined. */
export function writeStored(key: string, value: string | undefined): void {
  try {
    if (value === undefined) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch (e) {
    // the choice holds until the page closes
    console.error(e)
  }
}

/** Whether the browser keeps no data for this page: the user blocked site data. */
export function storageBlocked(): boolean {
  try {
    localStorage.getItem('')
    return false
  } catch {
    return true
  }
}
