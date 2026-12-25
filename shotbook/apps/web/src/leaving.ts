/** The question before a screen with unsaved input is left. */
import { type BlockerFn, useRouter } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

const unasked = { ignoreBlocker: true }

/** A wait this long, ms, looks as if the tap did nothing. */
const noticed = 500

/**
 * While `active`, stops each way out of the screen for which `asks` is true, and the tab from closing unasked. `leave`
 * is there while the question waits and goes on where the user wanted; `stay` drops it. Not the router's own resolver:
 * there the router waits for the answer, and takes Back at the question for a second step. While there is `work`, a way
 * out waits for it and then goes on without a question; `waits` tells so once that takes a moment, and `stay` drops it too.
 */
export function useLeaving(
  active: boolean,
  asks: () => boolean,
  work: () => Promise<void> | undefined = () => undefined,
): { leave: (() => void) | undefined; waits: boolean; stay: () => void } {
  const { history } = useRouter()
  const [leave, setLeave] = useState<() => void>()
  /** The last way out that waits for the work: a second tap goes nowhere twice. */
  const waiting = useRef<() => void>(undefined)
  const [waits, setWaits] = useState(false)
  const stops = useEffectEvent(({ currentLocation, nextLocation, action }: Parameters<BlockerFn>[0]) => {
    if (!asks()) return false
    const { href, state } = nextLocation
    // oxlint-disable-next-line no-underscore-dangle -- the router's own name
    const steps = state.__TSR_index - currentLocation.state.__TSR_index
    const goOn = () => {
      setLeave(undefined)
      if (action === 'PUSH') history.push(href, state, unasked)
      else if (action === 'REPLACE') history.replace(href, state, unasked)
      else history.go(steps, unasked)
    }
    const underWay = work()
    if (underWay) {
      waiting.current = goOn
      const slow = setTimeout(() => setWaits(waiting.current === goOn), noticed)
      const finish = () => {
        clearTimeout(slow)
        setWaits(false)
        if (waiting.current === goOn) goOn()
      }
      void underWay.then(finish)
    } else setLeave(() => goOn)
    return true
  })
  useEffect(() => (active ? history.block({ blockerFn: (to) => stops(to) }) : undefined), [active, history])
  // what was asked about is gone, as a photo that did not open
  const goNow = useEffectEvent(() => leave?.())
  useEffect(() => {
    if (!active) goNow()
  }, [active])
  const stay = () => {
    waiting.current = undefined
    setWaits(false)
    setLeave(undefined)
  }
  return { leave, waits, stay }
}
