import { defaultOverlays, type OverlayKey, overlayKeys } from '@rangefoundry/range-ui'
import { useState } from 'react'
import { readStored, writeStored } from './stored.ts'

export interface Shown<K extends string> {
  show: readonly K[]
  onToggle: (key: K) => void
}

export type Overlays = Shown<OverlayKey>

/** Which of `keys` to show, remembered on the device under `name`; `start` until the user chooses. */
export function useShown<K extends string>(name: string, keys: readonly K[], start: readonly K[]): Shown<K> {
  const [show, setShow] = useState<readonly K[]>(() => {
    const kept = readStored(name)?.split(' ')
    return kept ? keys.filter((k) => kept.includes(k)) : start
  })
  return {
    show,
    onToggle: (k) => {
      const next = show.includes(k) ? show.filter((o) => o !== k) : [...show, k]
      setShow(next)
      writeStored(name, next.join(' '))
    },
  }
}

/** What of the values of a group is drawn on its target. */
export const useOverlays = (): Overlays => useShown('shotbook.target-overlays', overlayKeys, defaultOverlays)
