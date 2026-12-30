import { setTimeout } from 'node:timers/promises'
import { expect, it } from 'vitest'
import { dropNext, dropSecond } from '../src/second-tap.ts'

/** Whether a press and its click, made `after` ms after the first tap and handed over now, are dropped. */
function isDropped(first: number, after: number): boolean {
  const [, click] = ['pointerdown', 'click'].map((type) => {
    const e = new MouseEvent(type, { clientX: 5, clientY: 5, detail: 1, bubbles: true, cancelable: true })
    Object.defineProperty(e, 'timeStamp', { value: first + after })
    document.body.dispatchEvent(e)
    return e
  })
  return click?.defaultPrevented === true
}

it.each([
  ['dropSecond', dropSecond, 340, 360],
  ['dropNext', dropNext, 490, 510],
])('%s goes by when a tap was made, not by when a slow page hands it over', async (_, guard, second, meant) => {
  const first = performance.now()
  guard({ x: 5, y: 5, time: first })
  // longer than any of the limits, as a long drawing
  await setTimeout(1100)
  expect(isDropped(first, second)).toBe(true)
  expect(isDropped(first, meant)).toBe(false)
})
