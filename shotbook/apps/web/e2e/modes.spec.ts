/** Add, Move and Delete on the target and on the marks of a photo: by tap, by drag, by key, with Undo and Redo. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { chooseTool, fixture, newPhoto, openOldFile, openShotForm, start, tool } from './app.ts'
import { onScreen, placesOf, searching } from './photo-screen.ts'
import { coinPhoto, drawnHoles, facePhoto, onPhoto } from './photos.ts'

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600
const rows = (page: Page) => page.getByRole('button', { name: /^Edit shot \d+$/ })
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
}

async function openTarget(page: Page): Promise<void> {
  await openGroup(page)
  await chooseTool(page, 'Add')
  // the face loads on its own and changes the scale
  await expect(page.getByRole('button', { name: 'Whole target' })).toBeVisible()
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

for (const colorScheme of ['light', 'dark'] as const)
  test(`the target deletes by tap and by box, each one step for Undo and Redo (${colorScheme})`, async ({
    page,
  }, info) => {
    await page.emulateMedia({ colorScheme })
    await openTarget(page)
    await chooseTool(page, 'Delete')
    await expect(target(page)).toHaveAccessibleName(/^Target: tap a shot to delete it/)
    const third = page.getByRole('button', { name: /^Shot 3: 2\.00 mm right, 3\.00 mm low/ })
    await tap(page, await middle(third))
    await expect(rows(page)).toHaveCount(4)
    await expect(third).toHaveCount(0)
    await expect(page.getByText('Shot 3 deleted.')).toBeInViewport()
    await press(page, 'Undo')
    await expect(third).toBeVisible()

    const top = await page.evaluate(() => scrollY)
    await drag(
      page,
      await within(target(page), { x: 0.05, y: 0.05 }),
      await within(target(page), { x: 0.95, y: 0.95 }),
      async () => {
        await expect(page.locator('[data-delete-box]')).toBeVisible()
        await page.screenshot({ path: info.outputPath('box.png') })
      },
    )
    await expect(rows(page)).toHaveCount(0)
    expect(await page.evaluate(() => scrollY)).toBe(top)
    await expect(page.getByText('5 shots deleted.')).toBeVisible()
    await expectAxe(page, 'delete')
    await press(page, 'Undo')
    await expect(rows(page)).toHaveCount(5)
    await press(page, 'Redo')
    await expect(rows(page)).toHaveCount(0)
    await press(page, 'Undo')
    await expect(rows(page)).toHaveCount(5)
  })

test('a drag hides no part of the shot under a focus ring, and a key shows which shot is selected', async ({
  page,
}) => {
  await openTarget(page)
  await chooseTool(page, 'Move')
  const shot = page.locator('[data-shot="1"]')
  const outline = () => shot.evaluate((e) => getComputedStyle(e).outlineStyle)
  const ring = page.locator('[data-key-focus]')
  // the second drag begins with the focus on the shot
  for (const by of [30, -30]) {
    const from = await middle(shot)
    await drag(page, from, { x: from.x + by, y: from.y + by }, async () => {
      expect(await outline()).toBe('none')
      await expect(ring).toHaveCount(0)
    })
    await expect(shot).toBeFocused()
    expect(await outline()).toBe('none')
    await expect(ring).toHaveCount(0)
  }
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-shot="2"] [data-key-focus]')).toBeVisible()
  const from = await middle(shot)
  await drag(page, from, { x: from.x + 30, y: from.y + 30 }, () => expect(ring).toHaveCount(0))
  await expect(shot).toBeFocused()
  await expect(ring).toHaveCount(0)
})

test('the target moves a shot by drag and adds one by tap', async ({ page }, info) => {
  await openTarget(page)
  await chooseTool(page, 'Move')
  const third = page.getByRole('button', { name: /^Shot 3: / })
  const before = await third.getAttribute('aria-label')
  // clear of the bar at the bottom, also where the drag ends
  await target(page).evaluate((e) => {
    e.scrollIntoView({ block: 'center' })
  })
  const from = await middle(third)
  const to = { x: from.x - 60, y: from.y - 80 }
  const top = await page.evaluate(() => scrollY)
  await drag(page, from, to)
  await expect(third).not.toHaveAttribute('aria-label', before ?? '')
  await expect(third).toBeFocused()
  await page.screenshot({ path: info.outputPath('move.png') })
  const now = await middle(third)
  expect(Math.hypot(now.x - to.x, now.y - to.y)).toBeLessThan(2)
  expect(await page.evaluate(() => scrollY)).toBe(top)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(rows(page)).toHaveCount(5)
  await press(page, 'Undo')
  await expect(third).toHaveAttribute('aria-label', before ?? '')

  await chooseTool(page, 'Add')
  // Chromium drops a tap that comes sooner after a quick drag, as if it stopped a scroll
  await page.waitForTimeout(600)
  await tap(page, await within(target(page), { x: 0.2, y: 0.2 }))
  await expect(rows(page)).toHaveCount(6)
  await press(page, 'Undo')
  await expect(rows(page)).toHaveCount(5)
})

test('a shot deleted in its sheet comes back with Undo and goes again with Redo', async ({ page }) => {
  await openTarget(page)
  await chooseTool(page, 'Move')
  await tap(page, await middle(page.getByRole('button', { name: /^Shot 3: / })))
  await page.getByRole('dialog', { name: 'Shot 3' }).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(rows(page)).toHaveCount(4)
  await press(page, 'Undo')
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

test('keys switch the mode on the target, delete the selected shot and undo; the tooltips name them', async ({
  page,
}) => {
  test.skip(isPhone(page), 'a phone has no keyboard')
  await openTarget(page)
  await tool(page, 'Delete').hover()
  await expect(page.getByRole('tooltip')).toHaveText('Delete (D on the target)')
  await tool(page, 'Set aim').hover()
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo', exact: true }).hover()
  await expect(page.getByRole('tooltip')).toHaveText('Undo (Ctrl+Z)')
  const on = page.locator('.mode-switch [aria-pressed="true"]')
  const whole = page.getByRole('button', { name: 'Whole target' })
  // elsewhere a letter may be a spoken word
  await whole.focus()
  await page.keyboard.press('d')
  await page.getByRole('button', { name: /^Shot 1: / }).focus()
  await expect(on).toHaveAccessibleName('Add')
  await page.keyboard.press('d')
  await expect(tool(page, 'Delete')).toHaveAttribute('aria-pressed', 'true')
  await whole.focus()
  await page.keyboard.press('Escape')
  await expect(on).toHaveCount(0)
  await page.getByRole('button', { name: /^Shot 1: / }).focus()
  await page.keyboard.press('m')
  const third = page.getByRole('button', { name: /^Shot 3: / })
  const from = await middle(third)
  await drag(page, from, { x: from.x + 40, y: from.y + 40 })
  await page.keyboard.press('Delete')
  await expect(rows(page)).toHaveCount(4)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(rows(page)).toHaveCount(5)
  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(rows(page)).toHaveCount(4)
  await page.keyboard.press('a')
  await expect(tool(page, 'Add')).toHaveAttribute('aria-pressed', 'true')
  // typed text is no shortcut
  const sheet = await openShotForm(page)
  await page.keyboard.press('d')
  await sheet.getByRole('textbox', { name: 'X (mm)' }).clear()
  await page.keyboard.press('Escape')
  await expect(tool(page, 'Add')).toHaveAttribute('aria-pressed', 'true')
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
