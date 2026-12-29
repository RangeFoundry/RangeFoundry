/** A saved target under a finger and by keys: a pinch, the loupe while its holes are changed, and the one tab stop. The gestures there are those of the open photo (photo-fingers.spec.ts). */
import { expect, type Page, test } from '@playwright/test'
import { changeHoles, fixture, openOldFile, start, whole } from './app.ts'
import { type At, fingersOf } from './fingers.ts'

const rows = (page: Page) => page.getByRole('button', { name: /^Edit shot \d+$/, includeHidden: true })
const target = (page: Page) => page.getByRole('group', { name: /^Target: / })
const shots = (page: Page) => target(page).getByRole('button', { name: /^Shot \d/ })
const loupe = (page: Page) => page.locator('[data-loupe]')
const viewBox = (page: Page) => target(page).getAttribute('viewBox')
async function openTarget(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(rows(page)).toHaveCount(5)
  await expect(whole(page)).toBeVisible()
  await target(page).scrollIntoViewIfNeeded()
  // the group was opened by a tap where a shot is now: a tap at once would be the second of a double tap
  await page.waitForTimeout(400)
}

/** A point of the target at a share of its width and height, on the screen. */
async function on(page: Page, x: number, y: number): Promise<At> {
  const box = await target(page).boundingBox()
  if (!box) throw new Error('no target')
  return { x: box.x + box.width * x, y: box.y + box.height * y }
}

test('a finger that rests while the holes are changed gets the loupe and places a shot', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await openTarget(page)
  await changeHoles(page)
  const touch = await fingersOf(page)
  const from = await on(page, 0.2, 0.7)
  const to = await on(page, 0.7, 0.3)
  await touch('touchStart', [from])
  await expect(loupe(page)).toBeVisible()
  const scrolled = await page.evaluate(() => scrollY)
  for (const share of [0.25, 0.5, 0.75, 1])
    await touch('touchMove', [{ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }])
  await page.screenshot({ path: info.outputPath('loupe.png') })
  await touch('touchEnd', [])
  await expect(loupe(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(6)
  expect(await page.evaluate(() => scrollY)).toBe(scrolled)
  const placed = await shots(page).last().boundingBox()
  expect(Math.abs((placed?.x ?? 0) + (placed?.width ?? 0) / 2 - to.x)).toBeLessThan(2)
  expect(Math.abs((placed?.y ?? 0) + (placed?.height ?? 0) / 2 - to.y)).toBeLessThan(2)
})

test('two fingers enlarge the target and pick no shot; a button goes to the whole and back', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'two fingers')
  await openTarget(page)
  const touch = await fingersOf(page)
  const all = await viewBox(page)
  const scrolled = await page.evaluate(() => scrollY)
  const pair = async (apart: number, y: number): Promise<[At, At]> => [
    await on(page, 0.5 - apart, y),
    await on(page, 0.5 + apart, y),
  ]
  const fingers = await pair(0.1, 0.5)
  await touch('touchStart', [fingers[0]])
  await touch('touchStart', fingers)
  for (const apart of [0.15, 0.2, 0.25, 0.3]) await touch('touchMove', await pair(apart, 0.5 + (apart - 0.1) / 2))
  await page.screenshot({ path: info.outputPath('pinch.png') })
  await touch('touchEnd', [])
  expect(await viewBox(page)).not.toBe(all)
  expect(await page.evaluate(() => [scrollY, visualViewport?.scale])).toEqual([scrolled, 1])
  await expect(page.locator('[data-picked]')).toHaveCount(0)
  await whole(page).click()
  await expect(whole(page)).toHaveAttribute('aria-pressed', 'true')
  // once more, and the shots show again
  await whole(page).click()
  expect(await viewBox(page)).toBe(all)
})

test('Tab stops once at the shots; the arrows go along them, and with Alt move one or the point of aim while the holes are changed', async ({
  page,
}) => {
  await openTarget(page)
  await shots(page).first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(shots(page).nth(1)).toBeFocused()
  await page.keyboard.press('End')
  await expect(shots(page).last()).toBeFocused()
  const name = (await shots(page).last().getAttribute('aria-label')) ?? ''
  await page.keyboard.press('Alt+ArrowRight')
  await expect(shots(page).last()).toHaveAccessibleName(name)
  await page.keyboard.press('Tab')
  await expect(target(page).locator(':focus')).toHaveCount(0)
  await page.keyboard.press('Shift+Tab')
  await expect(shots(page).last()).toBeFocused()

  await changeHoles(page)
  const aim = target(page).getByRole('button', { name: /^Point of aim: / })
  for (const mark of [shots(page).last(), aim]) {
    const was = (await mark.getAttribute('aria-label')) ?? ''
    await mark.focus()
    for (let i = 0; i < 3; i++) await page.keyboard.press('Alt+ArrowRight')
    await page.keyboard.press('Alt+Shift+ArrowUp')
    await expect(mark).not.toHaveAccessibleName(was)
    // one run of presses is one step
    await page.keyboard.press('ControlOrMeta+z')
    await expect(mark).toHaveAccessibleName(was)
  }
})
