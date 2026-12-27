/** Parts of a screen that load after it. */
import { useEffect, useState } from 'react'

/** What a part is until it is there, and when it does not load. */
export type Late<T> = T | 'failed' | undefined

/** A hook with the part `load` gives once it is `wanted`. A later screen has it at its first render. */
export function latePart<T extends object>(load: () => Promise<T>): (wanted: boolean) => Late<T> {
  let loaded: T | undefined
  return function useLatePart(wanted) {
    const [part, setPart] = useState<Late<T>>(loaded)
    useEffect(() => {
      let live = wanted
      const show = (now: Late<T>) => {
        if (live) setPart(now)
      }
      if (wanted)
        load().then(
          (p) => {
            loaded = p
            return show(p)
          },
          (e: unknown) => {
            console.error(e)
            show('failed')
          },
        )
      return () => {
        live = false
        // one that failed is tried again when it is wanted again
        setPart(loaded)
      }
    }, [wanted])
    return part
  }
}
