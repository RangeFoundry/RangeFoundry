/** Fingers on the screen of a phone, in Chromium. */
import type { Locator, Page } from '@playwright/test'

export interface At {
  x: number
  y: number
}

type Touch = 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel'

/** Fingers on the screen, as the browser gets them: it may take them for a scroll. */
export async function fingersOf(page: Page): Promise<(type: Touch, points: At[]) => Promise<unknown>> {
  const client = await page.context().newCDPSession(page)
  return (type, points) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) })
}

export async function middleOf(item: Locator): Promise<At> {
  const box = await item.boundingBox()
  if (!box) throw new Error('not on the page')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Counts the clicks that the browser sends anywhere on the page. */
export async function clicksOf(page: Page) {
  let clicks = 0
  page.on('console', (m) => {
    if (m.text() === 'clicked') clicks += 1
  })
  await page.evaluate(() => document.addEventListener('click', () => console.log('clicked'), { capture: true }))
  return () => clicks
}
