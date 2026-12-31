/** What the tests of the photo screen share. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page } from '@playwright/test'
import { goToGroup, groupAction, newPhoto, openSetup, readQuestion, setupRow } from './app.ts'
import type { PhotoFile } from './photos.ts'

/** Shows the ways to a new photo for Group 1 of the first session, which has five shots on the 50 m rifle face and a .308 cartridge. */
export async function openPhoto(page: Page): Promise<void> {
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  await newPhoto(page)
}

export async function pick(page: Page, file: PhotoFile): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(file)
}

export const photo = (page: Page) => page.getByRole('group', { name: /^Photo:/ })
export const marks = (page: Page) => page.getByRole('button', { name: /^Mark \d+, / })
export const add = (page: Page) =>
  page.getByRole('button', { name: /^(Save|Replace with) \d+( shots?)?(, \d+\s(unchecked|missing))?$/ })
/** The button that takes what is said of the marks to check: of the two for a single one, the likely answer. */
export const answer = (page: Page) =>
  page
    .getByRole('button', {
      name: /^(Yes, a hole|All \d+ are holes|\d+ (is a hole|are holes), \d+ not|No, not a hole|None is a hole)$/,
    })
    .and(page.locator('[data-variant="filled"]'))

/** Answers on the marks to check as the panel has it, until none is left: those on the rings are holes, those off them are none. */
export async function answerAll(page: Page): Promise<void> {
  const unsure = page.getByRole('button', { name: /^Mark \d+, to check/ })
  for (let left = await unsure.count(); left > 0; left = await unsure.count()) {
    await answer(page).click()
    await expect.poll(() => unsure.count()).toBeLessThan(left)
    // a press at once would be the second of a double tap
    await page.waitForTimeout(600)
  }
}

/** Says that a sheet without a target face has one group on it. */
export const oneGroup = (page: Page): Promise<void> =>
  page.getByRole('button', { name: /^One group/ }).click({ timeout: 30_000 })

/** The open photo with what it is asked and what it goes by. */
export const screen = (page: Page) => page.getByRole('group', { name: 'Check the holes' })

/** The line under the photo on the scale and the size of the holes, only where no value is right without them. */
export const scaleRow = (page: Page) => page.locator('.fold-head').filter({ hasText: 'Scale and holes' })

const scaleSheet = (page: Page) => page.getByRole('dialog', { name: 'Scale and holes' })

/** Shows the scale and the size of the holes: under that line, or in the sheet that the menu opens. */
export async function openScale(page: Page): Promise<Locator> {
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  // it goes when a search starts or ends
  await expect(async () => {
    if ((await scaleRow(page).isVisible()) || (await scaleSheet(page).isVisible())) return
    await groupAction(page, 'Scale and holes')
    // during a search by hand it opens only once that has ended: pressed again just before, the menu would lie under it
    const menu = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Scale and holes' }) })
    const isWaiting = async () => (await menu.count()) > 0 || (await searching(page).isVisible())
    await expect
      .poll(async () => (await scaleSheet(page).isVisible()) || !(await isWaiting()), { timeout: 30_000 })
      .toBe(true)
    await readQuestion(page)
    // a search that has just started or ended closed it again
    expect(await scaleSheet(page).isVisible()).toBe(true)
  }).toPass({ timeout: 30_000 })
  if (await scaleSheet(page).isVisible()) return scaleSheet(page)
  // where the scale is missing or a guess it stands open, and is no button
  if ((await scaleRow(page).getAttribute('aria-expanded')) === 'false') await scaleRow(page).click()
  return page.locator('.mantine-Paper-root').filter({ has: scaleRow(page) })
}

export async function closeScale(page: Page): Promise<void> {
  if (!(await scaleSheet(page).isVisible())) return
  await page.keyboard.press('Escape')
  await expect(scaleSheet(page)).toHaveCount(0)
}

/** What the scale and the size of the holes come from, in full or in a word. */
export async function expectScale(page: Page, text: string | RegExp): Promise<void> {
  await expect(async () => {
    const said = (await openScale(page)).getByText(text).first()
    await expect(said).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 30_000 })
  await closeScale(page)
}

export async function setScaleByHand(page: Page): Promise<void> {
  await (await openScale(page)).getByRole('button', { name: 'Set scale by hand' }).click()
}

/** What says the values of an open photo, and what saving confirms. */
export const written = (page: Page) => page.locator('.photo-check-values')

/** The face the rings count by, under an open photo. */
export const faceRow = (page: Page) => written(page).locator('.photo-check-row').first()

/** The face in the setup of the group, in the one row that names the whole setup, or under an open photo. */
export const setupFace = (page: Page): Locator =>
  page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Target face/ })
    .or(setupRow(page))
    .or(written(page))

/** Opens the list of target faces from the setup of the group. */
export async function openFaces(page: Page): Promise<Locator> {
  await openSetup(page)
  // the sheet may have the button where the row was tapped
  await readQuestion(page)
  await page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Target face/ })
    .click()
  const list = page.getByRole('dialog', { name: 'Target face' })
  await expect(list).toBeVisible()
  await readQuestion(page)
  return list
}

/** Opens the question for the number of shots, beside the count of the marks; the first time it comes once no mark is left to check. */
export async function openShots(page: Page): Promise<Locator> {
  const way = screen(page).getByRole('button', {
    name: /^(One missing\?|\d+ of \d+ marked\.|\d+ marked(,| and) .+ too many[?.])$/,
  })
  if (!(await way.isVisible())) await answerAll(page)
  await way.click()
  const sheet = page.getByRole('dialog', { name: /^(One missing|How many shots)\?$/ })
  await expect(sheet).toBeVisible()
  await readQuestion(page)
  return sheet
}

/** Gives a number of shots of one's own. */
export async function giveShots(page: Page, n: number): Promise<void> {
  const sheet = await openShots(page)
  await sheet.getByRole('textbox', { name: 'Shots on this target' }).fill(String(n))
  await page.keyboard.press('Enter')
  await expect(sheet).toHaveCount(0)
}

export async function searchAgain(page: Page): Promise<void> {
  const row = await openScale(page)
  await row.getByRole('button', { name: 'Search again' }).click()
}

/** The question before the photo is left, with or without shots to save. */
export const leaving = (page: Page) =>
  page.getByRole('dialog', { name: /^(Save the shots|Discard this (photo|group))\?$/ })

/** Leaves the photo without its shots; for a group that has shots nothing is asked while no mark was corrected. */
export async function discard(page: Page): Promise<void> {
  // a press at once after another would be the second of a double tap
  await page.waitForTimeout(600)
  await screen(page)
    .getByRole('button', { name: /^(Cancel|Keep old( photo)?)$/ })
    .click()
  await readQuestion(page)
  if (await leaving(page).isVisible()) await leaving(page).getByRole('button', { name: 'Discard' }).click()
  await expect(photo(page)).toHaveCount(0)
}

/** Presses `button` where it is: a click scrolls the page first, and what saving confirms may be out of view then. */
export async function press(page: Page, button: Locator): Promise<void> {
  await expect(button).toBeEnabled()
  const box = await button.boundingBox()
  if (!box) throw new Error('the button has no box')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

/** Presses `button`, the one that saves unless given, with what saving confirms in view: else the first press only brings it there. */
export async function pressAdd(page: Page, button = add(page)): Promise<void> {
  await expect(button).toBeVisible()
  const values = page.locator('.photo-check-values')
  // nothing to confirm: the button may stand further down
  if (!(await values.isVisible())) return button.click()
  await values.evaluate((e) => e.scrollIntoView({ block: 'nearest' }))
  await press(page, button)
}

/** Presses `button`, the one that saves unless given, and says yes where the scale is a guess. */
export async function addMarked(page: Page, button = add(page)): Promise<void> {
  // a tap may have taken a mark: its tools stand where the values that saving confirms do
  const done = screen(page).getByRole('button', { name: 'Done', exact: true })
  await expect(button.or(done).first()).toBeVisible()
  if (await done.isVisible()) await done.click()
  // a press at once after another would be the second of a double tap
  await page.waitForTimeout(600)
  const checked = await photo(page).elementHandle()
  await pressAdd(page, button)
  const yes = page.getByRole('dialog').getByRole('button', { name: /^Yes, / })
  // the question comes at once, or the photo goes; the next of several may stand in its place at once
  const isGone = () => checked?.evaluate((e) => !e.isConnected)
  await expect.poll(async () => (await yes.isVisible()) || (await isGone()), { timeout: 30_000 }).toBe(true)
  if (!(await yes.isVisible())) return
  await readQuestion(page)
  await yes.click()
}

/** Saves the shots from the question on the way out: the values above the save button are not confirmed there. */
export async function saveOnLeaving(page: Page): Promise<void> {
  await screen(page).getByRole('button', { name: 'Cancel', exact: true }).click()
  await readQuestion(page)
  await leaving(page)
    .getByRole('button', { name: /^Save \d+/ })
    .click()
  await expect(photo(page)).toHaveCount(0)
}

/** The words of a running search beside the photo; the veil over it has them too. */
export const searching = (page: Page, words = 'Searching the target and the holes…') =>
  page.locator('[aria-live]').getByText(words)

export async function searched(page: Page): Promise<void> {
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
}

/** Where a share of the photo's width and height lies on the screen; shows the whole photo when it is out of view. */
export async function onScreen(page: Page, at: { x: number; y: number }): Promise<{ x: number; y: number }> {
  const find = () =>
    photo(page).evaluate((svg, share) => {
      const image = svg.querySelector('image')
      const matrix = image?.getScreenCTM()
      if (!image || !matrix) throw new Error('the photo is not drawn')
      const [w, h] = [Number(image.getAttribute('width')), Number(image.getAttribute('height'))]
      const { x, y } = new DOMPoint(share.x * w, share.y * h).matrixTransform(matrix)
      const box = svg.getBoundingClientRect()
      return { x, y, seen: x > box.left && x < box.right && y > box.top && y < box.bottom }
    }, at)
  await photo(page).scrollIntoViewIfNeeded()
  const place = await find()
  if (place.seen) return place
  await page.getByRole('button', { name: /^(Fit photo|Whole target)$/ }).click()
  await expect(async () => {
    if ((await find()).seen) return
    await page.getByRole('button', { name: 'Zoom out' }).click()
    expect((await find()).seen).toBe(true)
  }).toPass({ timeout: 10_000 })
  return find()
}

/** The name and the place of each mark, px from the corner of the photo, read at once: its frame changes with the room for it. */
export const placesOf = (these: Locator): Promise<{ label: string; x: number; y: number }[]> =>
  these.evaluateAll((els) => {
    const all = [els[0]?.closest('svg')?.querySelector('g:has(> image)'), ...els].map((e) => {
      const { e: x, f: y } = new DOMMatrix(e ? getComputedStyle(e).transform : undefined)
      return { label: e?.getAttribute('aria-label') ?? '', x, y }
    })
    const [corner = { x: 0, y: 0 }, ...marked] = all
    return marked.map(({ label, x, y }) => ({ label, x: Math.round(x - corner.x), y: Math.round(y - corner.y) }))
  })

/** Taps the photo at a share of its width and height. */
export async function tap(page: Page, at: { x: number; y: number }): Promise<void> {
  const { x, y } = await onScreen(page, at)
  const box = await photo(page).boundingBox()
  if (!box) throw new Error('the photo has no box')
  // waits for a sheet over it to be gone
  await photo(page).click({ position: { x: x - box.x, y: y - box.y } })
}

/** Deletes every mark, by keyboard. */
export async function deleteMarks(page: Page): Promise<void> {
  while ((await marks(page).count()) > 0) {
    await marks(page).first().focus()
    await page.keyboard.press('Delete')
  }
}

export async function expectAxe(page: Page, name: string): Promise<void> {
  // the name of a button under the pointer fades in
  await page.mouse.move(0, 0)
  await page.waitForTimeout(300)
  // a row half under the bar would count as too small
  await page.evaluate(() => scrollTo(0, 0))
  const still = await page.addStyleTag({
    content: ':is(.photo-check-bar, .sheet-foot) { position: static !important; }',
  })
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  await still.evaluate((e) => void e.parentNode?.removeChild(e))
  expect(scan.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual(
    [],
  )
  const low = await page
    .locator(':is(main, .photo-check) :is(button, input[type="text"], input:not([type])):visible')
    .evaluateAll((els) =>
      els
        // one in the strip takes taps on all of its cell
        .map((e) => {
          const around = Number.parseFloat(getComputedStyle(e, '::after').height) || 0
          return [e.textContent, Math.max(around, e.getBoundingClientRect().height)] as const
        })
        .filter(([, h]) => h < 44),
    )
  expect(low, `${name}: controls under 44 px`).toEqual([])
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)
}

/** Closes the one question for several photos, in any language, without an answer. */
export async function closeForAll(page: Page): Promise<void> {
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await readQuestion(page)
  await sheet.locator('.mantine-Button-root').last().click()
  await expect(sheet).toBeHidden()
}

/** Chooses several photos at once, and leaves the question for all of them open with `asked`. */
export async function choose(page: Page, files: PhotoFile[], asked = false): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  const dialog = await chooser
  expect(dialog.isMultiple()).toBe(true)
  await dialog.setFiles(files)
  if (!asked) await closeForAll(page)
}
