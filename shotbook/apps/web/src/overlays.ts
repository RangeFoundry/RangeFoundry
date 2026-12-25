import { defaultOverlays, type OverlayKey, overlayKeys } from '@rangefoundry/range-ui'
import { useState } from 'react'
import { readStored, writeStored } from './stored.ts'

const key = 'shotbook.target-overlays'

export interface Overlays {
  show: readonly OverlayKey[]
  onToggle: (key: OverlayKey) => void
}

/** What of the values of a group is drawn on its target, remembered on the device. */
export function useOverlays(): Overlays {
  const [show, setShow] = useState<readonly OverlayKey[]>(() => {
    const kept = readStored(key)?.split(' ')
    return kept ? overlayKeys.filter((k) => kept.includes(k)) : defaultOverlays
  })
  return {
    show,
    onToggle: (k) => {
      const next = show.includes(k) ? show.filter((o) => o !== k) : [...show, k]
      setShow(next)
      writeStored(key, next.join(' '))
    },
  }
}
