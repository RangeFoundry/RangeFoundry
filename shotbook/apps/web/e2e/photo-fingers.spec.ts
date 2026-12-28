/** The photo under a finger: the loupe while a mark is set or dragged. */
import { expect, type Locator, type Page, test } from '@playwright/test'
import { fixture, openOldFile, start } from './app.ts'
import { type At, clicksOf, fingersOf, middleOf } from './fingers.ts'
import { marks, onScreen, openPhoto, photo, pick, screen, searched } from './photo-screen.ts'
import { drawnHoles, facePhoto, onPhoto } from './photos.ts'

const loupe = (page: Page) => page.locator('[data-loupe]')
const cross = (page: Page) => loupe(page).getAttribute('viewBox')
/** So far a finger goes before the mark under it follows, px. */
const slip = 13
/** Free of marks, mm on the target. */
const free = (page: Page) => onScreen(page, onPhoto({ x: 40, y: 5 }))
/** So far, px, from the middle of `mark` a finger is beside it, and near enough for a tap to take it. */
const besideOf = async (mark: Locator) => ((await mark.locator('circle').first().boundingBox())?.width ?? 0) / 2 + 6
const undo = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Undo', exact: true })

test.beforeEach(async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await start(page)
  await openOldFile(page, fixture)
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expect(marks(page)).toHaveCount(drawnHoles.length)
})

const distance = (a: At, b: At) => Math.hypot(a.x - b.x, a.y - b.y)

test('a finger that rests on the photo gets the loupe, and the mark lands at its cross, also after a small drift', async ({
  page,
}, info) => {
  const touch = await fingersOf(page)
  const from = await free(page)
  for (const [i, by] of [
    { x: 4, y: -3 },
    { x: -60, y: 90 },
  ].entries()) {
    const to = { x: from.x + by.x, y: from.y + by.y }
    await touch('touchStart', [from])
    await expect(loupe(page)).toBeVisible()
    const before = await cross(page)
    await touch('touchMove', [to])
    await expect.poll(() => cross(page)).not.toBe(before)
    await page.screenshot({ path: info.outputPath(`loupe-${i}.png`) })
    await touch('touchEnd', [])
    await expect(loupe(page)).toHaveCount(0)
    await expect(marks(page)).toHaveCount(drawnHoles.length + 1 + i)
    // the room for the photo changes with the marks: where the point is now
    expect(distance(await middleOf(marks(page).last()), to)).toBeLessThan(1)
  }
})

test('a mark dragged by a finger is seen in the loupe where it lands', async ({ page }, info) => {
  const touch = await fingersOf(page)
  const mark = marks(page).first()
  const first = await middleOf(mark)
  const pull = async (grip: At) => {
    await touch('touchStart', [grip])
    for (const by of [10, 20, 30]) await touch('touchMove', [{ x: grip.x - by, y: grip.y + by }])
  }
  // one that is not selected stays where it is
  await pull(first)
  await touch('touchEnd', [])
  await expect(undo(page)).toHaveCount(0)
  await photo(page).scrollIntoViewIfNeeded()
  const at = await middleOf(mark)
  await touch('touchStart', [at])
  await touch('touchEnd', [])
  await expect(mark).toHaveAttribute('aria-pressed', 'true')
  const from = await middleOf(mark)
  // beside its middle, as a finger comes down
  const grip = { x: from.x + 7, y: from.y + 4 }
  await pull(grip)
  await expect(loupe(page)).toBeVisible()
  await page.screenshot({ path: info.outputPath('drag.png') })
  await touch('touchEnd', [])
  await expect(loupe(page)).toHaveCount(0)
  const by = 30 - slip * Math.SQRT1_2
  expect(distance(await middleOf(mark), { x: from.x - by, y: from.y + by })).toBeLessThan(1)
})

test('a drag that starts at once moves the enlarged photo, with no loupe and no mark', async ({ page }) => {
  const touch = await fingersOf(page)
  await page.getByRole('button', { name: 'Zoom in' }).click()
  const view = () => photo(page).getAttribute('viewBox')
  const before = await view()
  const box = await photo(page).boundingBox()
  if (!box) throw new Error('no photo')
  const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await touch('touchStart', [from])
  for (const by of [15, 30, 45]) await touch('touchMove', [{ x: from.x + by, y: from.y }])
  await page.waitForTimeout(400)
  await expect(loupe(page)).toHaveCount(0)
  await touch('touchEnd', [])
  expect(await view()).not.toBe(before)
  await expect(undo(page)).toHaveCount(0)
})

test('a second finger, a turn of the phone and a cancelled touch drop it, and no click follows', async ({ page }) => {
  const touch = await fingersOf(page)
  const clicks = await clicksOf(page)
  const ends = {
    'a second finger on the photo': (at: At) => touch('touchStart', [at, { x: at.x, y: at.y + 60 }]),
    'a second finger beside': (at: At) => touch('touchStart', [at, { x: 200, y: 20 }]),
    'a turn': () => page.setViewportSize({ width: 844, height: 390 }),
    'a cancelled touch': () => touch('touchCancel', []),
  }
  for (const [name, end] of Object.entries(ends)) {
    await page.setViewportSize({ width: 390, height: 844 })
    // may need a button to be in view
    const from = await free(page)
    const before = clicks()
    const to = { x: from.x + 8, y: from.y }
    await touch('touchStart', [from])
    await expect(loupe(page)).toBeVisible()
    await touch('touchMove', [to])
    await end(to)
    await expect(loupe(page), name).toHaveCount(0)
    if (name !== 'a cancelled touch') await touch('touchEnd', [])
    await page.waitForTimeout(300)
    expect(clicks(), name).toBe(before)
    await expect(undo(page), name).toHaveCount(0)
  }
  // one that rested and lifted sends none either
  await page.setViewportSize({ width: 390, height: 844 })
  const last = await free(page)
  const before = clicks()
  await touch('touchStart', [last])
  await expect(loupe(page)).toBeVisible()
  await touch('touchEnd', [])
  await page.waitForTimeout(300)
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
  expect(clicks()).toBe(before)
})

test('the page stays under a finger that rested on the whole photo', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  const out = page.getByRole('button', { name: 'Zoom out' })
  while (await out.isEnabled()) await out.click()
  const touch = await fingersOf(page)
  const scrolled = () => page.evaluate(() => scrollY)
  await photo(page).scrollIntoViewIfNeeded()
  // on the photo itself: the room below it is free for the buttons
  const box = await photo(page).locator('image').first().boundingBox()
  if (!box) throw new Error('no photo')
  const from = { x: box.x + box.width - 12, y: box.y + box.height - 8 }
  const top = await scrolled()
  await touch('touchStart', [from])
  await expect(loupe(page)).toBeVisible()
  for (const up of [10, 20, 30, 40, 50]) await touch('touchMove', [{ x: from.x - 30, y: from.y - up }])
  await expect(loupe(page)).toBeVisible()
  await touch('touchEnd', [])
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
  expect(await scrolled()).toBe(top)
  // one that moves at once scrolls it
  await touch('touchStart', [from])
  for (const up of [20, 40, 60, 80]) await touch('touchMove', [{ x: from.x, y: from.y - up }])
  await touch('touchEnd', [])
  await expect.poll(scrolled).toBeGreaterThan(top)
})

test('a finger that rests on a hole beside a marked one marks it too', async ({ page }) => {
  const touch = await fingersOf(page)
  const mark = await middleOf(marks(page).first())
  const beside = { x: mark.x + (await besideOf(marks(page).first())), y: mark.y }
  await touch('touchStart', [beside])
  await expect(loupe(page)).toBeVisible()
  await touch('touchEnd', [])
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
  expect(distance(await middleOf(marks(page).last()), beside)).toBeLessThan(1)
})

test('a finger that slides into a marked hole marks one that overlaps it; one that rests there selects', async ({
  page,
}) => {
  const touch = await fingersOf(page)
  const mark = await middleOf(marks(page).first())
  const inside = { x: mark.x + 4, y: mark.y }
  await touch('touchStart', [await free(page)])
  await expect(loupe(page)).toBeVisible()
  await touch('touchMove', [inside])
  await touch('touchEnd', [])
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
  expect(distance(await middleOf(marks(page).last()), inside)).toBeLessThan(1)
  await touch('touchStart', [await middleOf(marks(page).first())])
  await expect(loupe(page)).toBeVisible()
  await touch('touchEnd', [])
  await expect(marks(page).first()).toHaveAttribute('aria-pressed', 'true')
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
})

test('a tap near a mark selects it, and one more sets a mark where the finger was; on free paper one tap does', async ({
  page,
}) => {
  const touch = await fingersOf(page)
  const tap = async (at: At) => {
    await touch('touchStart', [at])
    await touch('touchEnd', [])
  }
  // where the marks are small
  await page.getByRole('button', { name: 'Whole target' }).click()
  const mark = await middleOf(marks(page).first())
  const beside = { x: mark.x + 12, y: mark.y }
  await tap(beside)
  await expect(marks(page).first()).toHaveAttribute('aria-pressed', 'true')
  await expect(marks(page)).toHaveCount(drawnHoles.length)
  await screen(page).getByRole('button', { name: 'New hole here' }).click()
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
  expect(distance(await middleOf(marks(page).last()), beside)).toBeLessThan(1)
  // the same tap again, and a slow drag from there: it moves the selected mark, and sets none
  const from = { x: mark.x - 12, y: mark.y }
  await tap(from)
  await expect(marks(page).first()).toHaveAttribute('aria-pressed', 'true')
  await touch('touchStart', [from])
  await expect(loupe(page)).toBeVisible()
  await page.waitForTimeout(500)
  for (const by of [4, 9, 16]) await touch('touchMove', [{ x: from.x - by, y: from.y }])
  await touch('touchEnd', [])
  await expect(marks(page)).toHaveCount(drawnHoles.length + 1)
  expect(distance(await middleOf(marks(page).first()), { x: mark.x - 16 + slip, y: mark.y })).toBeLessThan(1)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await tap(await free(page))
  await expect(marks(page)).toHaveCount(drawnHoles.length + 2)
})
