import { defaultOverlays, type OverlayKey, overlayKeys } from '@rangefoundry/range-ui'
import { useState } from 'react'
import { readStored, writeStored } from './stored.ts'

export interface Shown<K extends string> {
  show: readonly K[]
  onToggle: (key: K) => void
}

export type Overlays = Shown<OverlayKey>

/** Which of `keys` to show, remembered on the device under `name`; `start` until the user chooses. Of `one` only one at a time is on. */
export function useShown<K extends string>(
  name: string,
  keys: readonly K[],
  start: readonly K[],
  one: readonly K[] = [],
): Shown<K> {
  const [show, setShow] = useState<readonly K[]>(() => {
    const kept = readStored(name)?.split(' ')
    const all = kept ? keys.filter((k) => kept.includes(k)) : start
    // a device can have kept two of `one`: the later one shows
    const last = all.findLast((k) => one.includes(k))
    return all.filter((k) => k === last || !one.includes(k))
  })
  return {
    show,
    onToggle: (k) => {
      const others = show.filter((o) => o !== k && !(one.includes(o) && one.includes(k)))
      const next = show.includes(k) ? show.filter((o) => o !== k) : [...others, k]
      setShow(next)
      writeStored(name, next.join(' '))
    },
  }
}

/** What of the values of a group is drawn on its target. Beside a shot stands its number or what it scored: without a score, its number. */
export function useOverlays(scored: boolean): Overlays {
  const { show, onToggle } = useShown('shotbook.target-overlays', overlayKeys, defaultOverlays, ['numbers', 'values'])
  if (scored || !show.includes('values')) return { show, onToggle }
  return {
    show: show.map((k) => (k === 'values' ? 'numbers' : k)),
    onToggle: (k) => onToggle(k === 'numbers' ? 'values' : k),
  }
}
