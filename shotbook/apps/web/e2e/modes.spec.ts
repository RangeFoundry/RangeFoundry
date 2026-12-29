/** The holes of a saved target and the marks of a photo: set, moved and deleted by tap, by drag and by key, with Undo and Redo. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, test } from '@playwright/test'
import {
  changeHoles,
  doubleTap,
  fixture,
  newPhoto,
  openOldFile,
  readQuestion,
  start,
  startSession,
  whole,
} from './app.ts'
import { onScreen, placesOf, searching } from './photo-screen.ts'
import { coinPhoto, drawnHoles, facePhoto, onPhoto } from './photos.ts'

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600
const rows = (page: Page) => page.getByRole('button', { name: /^Edit shot \d+$/, includeHidden: true })
const target = (page: Page) => page.getByRole('group', { name: /^Target: / })
const photo = (page: Page) => page.getByRole('group', { name: /^Photo:/ })
const marks = (page: Page) => page.getByRole('button', { name: /^Mark \d+, / })
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()
async function openGroup(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(rows(page)).toHaveCount(5)
  await expect(whole(page)).toBeVisible()
}

async function openTarget(page: Page): Promise<void> {
  await openGroup(page)
  await changeHoles(page)
  // the face loads on its own and changes the scale
  await target(page).scrollIntoViewIfNeeded()
  // the group was opened by a tap where a shot is now: a tap at once would be the second of a double tap
  await page.waitForTimeout(400)
}

async function openPhoto(page: Page, file = facePhoto()): Promise<number> {
  await openGroup(page)
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await file)
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
  await photo(page).scrollIntoViewIfNeeded()
  return marks(page).count()
}

interface At {
  x: number
  y: number
}

/** The middle of `mark` on the screen. */
async function middle(mark: Locator): Promise<At> {
  const box = await mark.boundingBox()
  if (!box) throw new Error('no box')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** A point of `area` at a share of its width and height, on the screen. */
async function within(area: Locator, at: At): Promise<At> {
  const box = await area.boundingBox()
  if (!box) throw new Error('no box')
  return { x: box.x + box.width * at.x, y: box.y + box.height * at.y }
}

const away = ({ x, y }: At): At => ({ x: x + 50, y: y + 30 })

async function tap(page: Page, at: At): Promise<void> {
  await (isPhone(page) ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y))
}

/** Drags with a finger on the phone, which the browser may take for a scroll, and with the mouse on the desktop. */
async function drag(page: Page, from: At, to: At, during?: () => Promise<void>): Promise<void> {
  const steps = [1, 2, 3, 4, 5].map((i) => ({
    x: from.x + ((to.x - from.x) * i) / 5,
    y: from.y + ((to.y - from.y) * i) / 5,
  }))
  if (isPhone(page)) {
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: At[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points })
    await touch('touchStart', [from])
    for (const p of steps) await touch('touchMove', [p])
    await during?.()
    await touch('touchEnd', [])
    return
  }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (const p of steps) await page.mouse.move(p.x, p.y)
  await during?.()
  await page.mouse.up()
}

async function expectAxe(page: Page, name: string): Promise<void> {
  // the switch slides for 200 ms
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual(
    [],
  )
}

const picked = (page: Page) => target(page).locator('.photo-mark[aria-pressed="true"]')

for (const colorScheme of ['light', 'dark'] as const)
  test(`a hole of a saved target is set, moved and deleted, each one step for Undo, until Done (${colorScheme})`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ colorScheme })
    await openTarget(page)
    const third = page.getByRole('button', { name: /^Shot 3: / })
    const before = (await third.getAttribute('aria-label')) ?? ''
    await expectAxe(page, 'change holes')
    await tap(page, await middle(third))
    await expect(picked(page)).toHaveCount(1)
    await expectAxe(page, 'a hole picked out')
    await page.screenshot({ path: info.outputPath('hole.png') })
    const from = await middle(third)
    const to = { x: from.x - 40, y: from.y - 50 }
    await drag(page, from, to)
    await expect(third).not.toHaveAccessibleName(before)
    const moved = (await third.getAttribute('aria-label')) ?? ''
    const now = await middle(third)
    // what a finger may slip as it taps is none of the way
    const slip = isPhone(page) ? 13 : 0
    expect(Math.abs(Math.hypot(now.x - to.x, now.y - to.y) - slip)).toBeLessThan(2)
    await press(page, 'Delete hole')
    await expect(rows(page)).toHaveCount(4)
    await expect(page.getByText('Hole 3 deleted.')).toBeVisible()
    await press(page, isPhone(page) ? 'Undo delete' : 'Undo')
    // the arrows come where it was, and wait out a double tap
    await readQuestion(page)
    await expect(rows(page)).toHaveCount(5)
    await press(page, 'Undo')
    await expect(third).toHaveAccessibleName(before)
    for (const n of [4, 5]) {
      await press(page, n === 4 ? 'Redo' : 'Undo')
      await expect(third).toHaveAccessibleName(n === 4 ? moved : before)
    }

    await page.waitForTimeout(600)
    await tap(page, await within(target(page), { x: 0.2, y: 0.2 }))
    await expect(rows(page)).toHaveCount(6)
    await press(page, 'Undo')
    await expect(rows(page)).toHaveCount(5)
    await press(page, 'Done')
    await expect(page.getByRole('button', { name: 'Change holes', exact: true })).toBeFocused()
    await tap(page, await within(target(page), { x: 0.2, y: 0.2 }))
    await expect(rows(page)).toHaveCount(5)
  })

test('a double tap on Change holes or Done does nothing more, wherever the button stands', async ({ page }) => {
  await openGroup(page)
  const change = page.getByRole('button', { name: 'Change holes', exact: true })
  // the first time loads the code of the editor
  await changeHoles(page)
  await press(page, 'Done')
  for (const top of [120, 220, 300, 420, 600]) {
    await readQuestion(page)
    await change.evaluate((e, y) => window.scrollBy(0, e.getBoundingClientRect().top - y), top)
    await doubleTap(change)
    await readQuestion(page)
    await expect(page.getByRole('group', { name: 'Change holes' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(rows(page)).toHaveCount(5)
    await doubleTap(page.getByRole('button', { name: 'Done', exact: true }))
    await readQuestion(page)
    await expect(change).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('Undo of the only shot, deleted while the target is only looked at, does not leave its holes open to change', async ({
  page,
}) => {
  await start(page)
  await startSession(page)
  const holes = page.getByRole('group', { name: 'Change holes' })
  await expect(holes).toBeVisible()
  await readQuestion(page)
  await target(page).scrollIntoViewIfNeeded()
  await tap(page, await within(target(page), { x: 0.4, y: 0.4 }))
  await expect(rows(page)).toHaveCount(1)
  await expect(holes).toBeVisible()
  await press(page, 'Done')
  await readQuestion(page)
  await press(page, 'Delete shot 1')
  await expect(holes).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Undo', exact: true }).first().click()
  await expect(rows(page)).toHaveCount(1)
  await expect(holes).toHaveCount(0)
})

test('the point of aim is set on a saved target, and the sheet of a shot opens from its hole', async ({ page }) => {
  await openTarget(page)
  await press(page, 'Set aim point')
  const aim = target(page).getByRole('button', { name: /^Point of aim: / })
  const before = await aim.getAttribute('aria-label')
  await tap(page, await within(target(page), { x: 0.3, y: 0.3 }))
  await expect(aim).not.toHaveAccessibleName(before ?? '')
  await expect(page.getByRole('button', { name: 'Set aim point' })).toHaveAttribute('aria-pressed', 'false')
  await expect(rows(page)).toHaveCount(5)
  await press(page, 'Undo')
  await expect(aim).toHaveAccessibleName(before ?? '')
  await page.waitForTimeout(400)
  await tap(page, await middle(page.getByRole('button', { name: /^Shot 3: / })))
  await page.getByRole('group', { name: 'Change holes' }).getByRole('button', { name: 'Edit hole 3' }).click()
  await page.getByRole('dialog', { name: 'Shot 3' }).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(rows(page)).toHaveCount(4)
  await press(page, isPhone(page) ? 'Undo delete' : 'Undo')
  await readQuestion(page)
  await expect(rows(page)).toHaveCount(5)
  await press(page, 'Redo')
  await expect(rows(page)).toHaveCount(4)
})

test('marks of a photo are selected, dragged, deleted and added without a mode, and a tap beside lets go', async ({
  page,
}) => {
  const found = await openPhoto(page)
  const undo = page.getByRole('main').getByRole('button', { name: 'Undo', exact: true })
  const [first] = [marks(page).first()]
  const place = () => onScreen(page, onPhoto(drawnHoles[0]))
  // a drag from a mark that is not selected moves the photo, or the page
  await drag(page, await place(), away(await place()))
  // it comes with the first step on a photo
  await expect(undo).toHaveCount(0)
  // a tap at once would be the second of a double tap
  await page.waitForTimeout(400)
  await tap(page, await place())
  const selected = page.locator('.photo-mark[aria-pressed="true"]')
  await expect(selected).toHaveCount(1)
  const from = await middle(selected)
  await drag(page, from, away(from))
  await expect(undo).toBeEnabled()
  await press(page, 'Undo')
  await expect(selected).toHaveCount(0)
  await page.waitForTimeout(400)
  await tap(page, await place())
  await expect(selected).toHaveCount(1)
  // beside every mark: it lets go, and sets none
  await page.waitForTimeout(400)
  await tap(page, await onScreen(page, onPhoto({ x: 40, y: 5 })))
  await expect(selected).toHaveCount(0)
  await expect(marks(page)).toHaveCount(found)
  await page.waitForTimeout(400)
  await tap(page, await onScreen(page, onPhoto({ x: 40, y: 5 })))
  await expect(marks(page)).toHaveCount(found + 1)
  await first.focus()
  await page.keyboard.press('Delete')
  await expect(marks(page)).toHaveCount(found)
  for (const count of [found + 1, found]) {
    await press(page, 'Undo')
    await expect(marks(page)).toHaveCount(count)
  }
})

test('keys delete a hole of a saved target, undo it, let go of it and end the change', async ({ page }) => {
  test.skip(isPhone(page), 'a phone has no keyboard')
  await openTarget(page)
  await page.getByRole('button', { name: /^Shot 1: / }).focus()
  await page.keyboard.press('Enter')
  await expect(picked(page)).toHaveCount(1)
  await page.keyboard.press('Delete')
  await expect(rows(page)).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(rows(page)).toHaveCount(5)
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(rows(page)).toHaveCount(4)
  await page.getByRole('button', { name: /^Shot 2: / }).focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(picked(page)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Change holes', exact: true })).toBeFocused()
})

test('keys delete the selected mark of a photo, let go of it and undo', async ({ page }) => {
  test.skip(isPhone(page), 'a phone has no keyboard')
  const count = await openPhoto(page)
  await tap(page, await onScreen(page, onPhoto(drawnHoles[0])))
  await page.keyboard.press('Backspace')
  await expect(marks(page)).toHaveCount(count - 1)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(marks(page)).toHaveCount(count)
  // Escape lets go of it, and there is nothing to delete
  await tap(page, await onScreen(page, onPhoto(drawnHoles[1])))
  await page.keyboard.press('Escape')
  await expect(page.locator('.photo-mark[aria-pressed="true"]')).toHaveCount(0)
})

test('on a photo without a face Undo takes back another point of aim, and only that', async ({ page }) => {
  const count = await openPhoto(page, coinPhoto())
  await tap(page, await onScreen(page, { x: 0.9, y: 0.6 }))
  await expect(marks(page)).toHaveCount(count + 1)
  await press(page, 'Set aim point')
  await photo(page).scrollIntoViewIfNeeded()
  await tap(page, await onScreen(page, { x: 0.7, y: 0.5 }))
  const aim = page.getByRole('button', { name: 'Point of aim' })
  const place = async () => JSON.stringify(await placesOf(aim))
  const placed = await place()
  await press(page, 'Set aim point')
  await photo(page).scrollIntoViewIfNeeded()
  await tap(page, await onScreen(page, { x: 0.6, y: 0.4 }))
  await expect.poll(place).not.toBe(placed)
  await press(page, 'Undo')
  await expect.poll(place).toBe(placed)
  await expect(marks(page)).toHaveCount(count + 1)
  await press(page, 'Undo')
  await expect(aim).toHaveCount(0)
  await expect(marks(page)).toHaveCount(count + 1)
})

test('after the last Undo by button Redo works by key, and each step is said', async ({ page }) => {
  test.skip(isPhone(page), 'a phone has no keyboard')
  const count = await openPhoto(page)
  await tap(page, await onScreen(page, { x: 0.5, y: 0.5 }))
  await expect(marks(page)).toHaveCount(count + 1)
  await press(page, 'Undo')
  await expect(marks(page)).toHaveCount(count)
  await expect(page.getByRole('status').filter({ hasText: 'Undone.' })).toBeAttached()
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(marks(page)).toHaveCount(count + 1)
  await expect(page.getByRole('status').filter({ hasText: 'Redone.' })).toBeAttached()
})

test('arrow presses on a shot are one Undo', async ({ page }) => {
  test.skip(isPhone(page), 'a phone has no keyboard')
  await openTarget(page)
  const third = page.getByRole('button', { name: /^Shot 3: / })
  const before = (await third.getAttribute('aria-label')) ?? ''
  await third.focus()
  for (let i = 0; i < 5; i++) await page.keyboard.press('Alt+ArrowLeft')
  await expect(third).not.toHaveAttribute('aria-label', before)
  await press(page, 'Undo')
  await expect(third).toHaveAttribute('aria-label', before)
})

test('of two marks that overlap, Delete takes the one a tap selected, also by touch', async ({ page }) => {
  const count = await openPhoto(page)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Zoom in' }).click()
  await photo(page).scrollIntoViewIfNeeded()
  const at = await onScreen(page, { x: 0.5, y: 0.5 })
  await page.waitForTimeout(400)
  await tap(page, at)
  // not the second tap of a double tap
  await page.waitForTimeout(400)
  // beside the first, so that the two overlap
  const circle = await marks(page).nth(count).locator('circle').first().boundingBox()
  const apart = 0.7 * (circle?.width ?? 0)
  await tap(page, { x: at.x + apart, y: at.y })
  await expect(marks(page)).toHaveCount(count + 2)
  const [under, top] = [marks(page).nth(count), marks(page).nth(count + 1)]
  // nearer to the first, but on the second, which is drawn over it
  const point = { x: at.x + 0.45 * apart, y: at.y }
  const hit = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-mark]')?.getAttribute('data-mark'),
    point,
  )
  expect(hit).toBe(await top.getAttribute('data-mark'))
  const id = await under.getAttribute('data-mark')
  await tap(page, point)
  await expect(under).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Delete')
  await expect(marks(page)).toHaveCount(count + 1)
  await expect(page.locator(`[data-mark="${id}"]`)).toHaveCount(0)
})
