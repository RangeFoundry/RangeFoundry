/** Several groups on one photo of a blank sheet: a ladder of loads from the photo to the saved session, and back at once. */

import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { fixture, goTo, openOldFile, readQuestion, reloadOnceStored, start } from './app.ts'
import { fingersOf, middleOf } from './fingers.ts'
import { expectAxe, oneGroup, pick, placesOf, tap } from './photo-screen.ts'
import { darkened, patches, patchPhoto } from './photos.ts'

/** The one button of the bar, whatever the step asks. */
const next = (page: Page, name: string | RegExp) => page.getByRole('button', { name })

/** Says that all marks still to check are holes of the point nearest to them, as they are on this sheet, until `then` is there. */
async function allAreHoles(page: Page, then: Locator): Promise<void> {
  const yes = page.getByRole('button', { name: /^(Yes, a hole|All \d+ are holes|Done)$/ })
  await expect(yes.or(then)).toBeVisible()
  while (await yes.isVisible()) {
    // a press at once would be the second of a double tap
    await readQuestion(page)
    await yes.click()
    await expect(yes.or(then)).toBeVisible()
  }
}

test('five groups with their loads come from one photo, a hole of one can go to another, and all stay after a reload', async ({
  page,
}) => {
  test.slow()
  await start(page)
  await pick(page, await patchPhoto())
  const question = page.getByRole('group', { name: 'What is on this sheet?' })
  await expect(question).toBeVisible({ timeout: 30_000 })
  await expectAxe(page, 'what is on the sheet')
  await question.getByRole('button', { name: /^Load ladder/ }).click()

  await expect(next(page, 'Use 0 points')).toBeDisabled()
  // the photo has grown to the room of the question by then
  await readQuestion(page)
  for (const { x, y } of patches) await tap(page, { x: x / 1500, y: y / 1800 })
  await expect(page.getByRole('button', { name: /^Point of aim \d/ })).toHaveCount(5)
  await expectAxe(page, 'points of aim')
  await next(page, 'Use 5 points').click()

  const numbers = page.getByRole('group', { name: 'Points of aim' })
  await expect(numbers.getByRole('button')).toHaveCount(5)
  await expect(numbers.getByRole('button').first()).toHaveText(/5\sholes/)
  // one hole goes to another number, and back
  const mark = page.getByRole('button', { name: /^Mark \d+, (?!to check)/ }).first()
  await mark.focus()
  await page.keyboard.press('Enter')
  const belongs = page.getByRole('group', { name: 'Which point of aim does this hole belong to?' })
  const own = belongs.locator('[aria-pressed="true"]')
  const was = (await own.locator('b').textContent()) ?? ''
  const other = was === '3' ? '2' : '3'
  await expectAxe(page, 'one hole')
  await belongs.getByRole('button', { name: new RegExp(`^Point of aim ${other}`) }).click()
  await expect(numbers.getByRole('button', { name: new RegExp(`^Point of aim ${other}`) })).toHaveText(/6\sholes/)
  await mark.focus()
  await page.keyboard.press('Enter')
  await belongs.getByRole('button', { name: new RegExp(`^Point of aim ${was}`) }).click()
  await readQuestion(page)
  await next(page, 'Holes are right').click()
  const first = page.getByRole('textbox', { name: /^First load/ })
  await allAreHoles(page, first)

  await first.fill('41.5')
  await page.getByRole('textbox', { name: /^Step/ }).fill('0.3')
  await expect(page.getByRole('textbox', { name: /no\. 5$/ })).toHaveValue('42.7')
  await expectAxe(page, 'loads')
  await reloadOnceStored(page, () => next(page, 'Save 5 groups').click())

  await goTo(page, 'Settings')
  await expect(page.getByText(/^5 photos of your groups are kept/)).toBeVisible()
  await goTo(page, 'Sessions')
  await page.getByRole('main').getByRole('link').first().click()
  await expect(page.getByRole('heading', { name: /^Groups by load/ })).toBeVisible()
  const groups = page.getByRole('row').getByRole('link', { name: /^4[12]\.\d\sgr$/ })
  await expect(groups).toHaveCount(5)
  await expect(groups.nth(1)).toHaveText(/41\.8\sgr/)
  await expect(page.getByText(/^With one and the same load, the largest of 5 groups of 5 is at least/)).toBeVisible()
  await expectAxe(page, 'result of the ladder')
  await groups.nth(1).click()
  await expect(page.getByRole('group', { name: /^Target:/ }).getByRole('button', { name: /^Shot \d+:/ })).toHaveCount(5)
  // its own part of the photo was kept
  await expect(page.getByRole('button', { name: 'Photo', exact: true })).toBeVisible()
})

test('one undo takes back all groups of a photo', async ({ page }) => {
  test.slow()
  await start(page)
  await pick(page, await patchPhoto())
  await page.getByRole('button', { name: /^Several groups/ }).click({ timeout: 30_000 })
  await readQuestion(page)
  for (const { x, y } of patches.slice(0, 2)) await tap(page, { x: x / 1500, y: y / 1800 })
  await next(page, 'Use 2 points').click()
  await readQuestion(page)
  await next(page, 'Holes are right').click()
  const save = next(page, /^Save 2\sgroups$/)
  await allAreHoles(page, save)
  await readQuestion(page)
  await save.click()
  const groups = page.getByRole('main').getByRole('link', { name: /^Group \d/ })
  await expect(groups).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo photo' }).click()
  await expect(groups).toHaveCount(0)
})

/** Opens a photo of the sheet as `kind`, up to its first step. */
async function openAs(page: Page, kind: RegExp, hasCoin = true): Promise<void> {
  await start(page)
  await pick(page, await patchPhoto(hasCoin))
  await page.getByRole('button', { name: kind }).click({ timeout: 30_000 })
  await readQuestion(page)
}

/** Sets the first `n` points of aim, and goes on to the holes. */
async function setPoints(page: Page, n: number): Promise<void> {
  for (const { x, y } of patches.slice(0, n)) await tap(page, { x: x / 1500, y: y / 1800 })
  await next(page, `Use ${n} points`).click()
  await readQuestion(page)
}

test('of three points suggested two are taken, one of them by key, and the third is saved nowhere', async ({
  page,
}) => {
  test.slow()
  await start(page)
  await pick(page, await patchPhoto(false, 3))
  await page.getByRole('button', { name: /^Several groups/ }).click({ timeout: 30_000 })
  await readQuestion(page)
  await tap(page, { x: 0.01, y: 0.7 })
  await tap(page, { x: 0.99, y: 0.7 })
  await page.getByRole('textbox', { name: /^Distance between/ }).fill('294')
  await next(page, 'Use this scale').click()
  const offers = page.getByRole('button', { name: /^Suggested point, / })
  await expect(offers).toHaveCount(3, { timeout: 30_000 })
  await readQuestion(page)
  await expectAxe(page, 'suggested points')
  await expect(next(page, 'Use 0 points')).toBeDisabled()
  // a little beside the middle: the point goes there all the same
  await tap(page, { x: (patches[1].x - 15) / 1500, y: (patches[1].y + 15) / 1800 })
  const [first] = await placesOf(page.getByRole('button', { name: 'Point of aim 1' }))
  expect(Math.hypot((first?.x ?? 0) - patches[1].x, (first?.y ?? 0) - patches[1].y)).toBeLessThan(15)
  await page.getByRole('button', { name: 'Suggested point, top left, 1 of 2' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Point of aim 2' })).toBeFocused()
  await expect(offers).toHaveCount(1)
  await expect(page.getByText(/^The dashed circles are suggestions\./)).toBeVisible()

  await next(page, 'Use 2 points').click()
  await expect(offers).toHaveCount(0)
  await readQuestion(page)
  await next(page, 'Holes are right').click()
  const save = next(page, /^Save 2\sgroups/)
  await allAreHoles(page, save)
  await readQuestion(page)
  await save.click()
  await expect(page.getByRole('main').getByRole('link', { name: /^Group \d/ })).toHaveCount(2)
})

test('a mistyped scale is seen beside the loads, and another one keeps the points, the holes and the loads', async ({
  page,
}) => {
  test.slow()
  await openAs(page, /^Load ladder/, false)
  await tap(page, { x: 0.01, y: 0.7 })
  await tap(page, { x: 0.99, y: 0.7 })
  const length = page.getByRole('textbox', { name: /^Distance between/ })
  await length.fill('29.4')
  await next(page, 'Use this scale').click()
  // no bullet makes such holes
  await expect(page.getByRole('alert').getByText(/about 0\.\d\smm wide/)).toBeVisible({ timeout: 30_000 })
  await expectAxe(page, 'tiny holes')
  await readQuestion(page)
  await page.getByRole('button', { name: 'The scale is right' }).click()
  await expect(next(page, 'Use 0 points')).toBeVisible()
  await expect(page.getByText(/Two points · 29\.40\smm/)).toBeVisible()
  await readQuestion(page)
  await setPoints(page, 2)
  const numbers = page.getByRole('group', { name: 'Points of aim' }).getByRole('button')
  const mark = page.getByRole('button', { name: /^Mark 1, / })
  await mark.focus()
  await page.keyboard.press('Delete')
  await expect(page.getByRole('button', { name: /^Mark \d+, / })).toHaveCount(24)
  await next(page, 'Holes are right').click()
  const first = page.getByRole('textbox', { name: /^First load/ })
  await allAreHoles(page, first)
  await first.fill('41.5')

  await page.getByRole('button', { name: 'Change: Scale' }).click()
  await expect(length).toHaveValue(/^29\.4/)
  await length.fill('294')
  await next(page, 'Use this scale').click()
  await expect(next(page, 'Holes are right')).toBeEnabled({ timeout: 30_000 })
  await expect(numbers).toHaveCount(2)
  // the deleted one does not come back
  await expect(page.getByRole('button', { name: /^Mark \d+, / })).toHaveCount(24)
  await readQuestion(page)
  await next(page, 'Holes are right').click()
  await allAreHoles(page, first)
  await expect(first).toHaveValue('41.5')
  await expect(page.getByText(/Two points · 294\.00\smm/)).toBeVisible()
})

test('a group with more or fewer holes than shots is asked about', async ({ page }) => {
  test.slow()
  await openAs(page, /^Several groups/)
  await setPoints(page, 2)
  await page.getByRole('group', { name: 'Shots per group' }).getByRole('button', { name: '3', exact: true }).click()
  await next(page, 'Holes are right').click()
  const asked = page.getByText(/^No\. \d: \d+\sholes?, not \d+\. Is that right\?$/)
  await allAreHoles(page, asked)
  await expect(asked).toHaveText(/^No\. 1: .* not 3\./)
  await expectAxe(page, 'number of holes')
  await next(page, 'Holes are right').click()
  await expect(asked).toHaveText(/^No\. 2: .* not 3\./)
  await readQuestion(page)
  await next(page, 'Holes are right').click()
  await expect(next(page, /^Save 2\sgroups/)).toBeVisible()
})

test('after "One group" the question what is on the sheet can be asked again', async ({ page }) => {
  await start(page)
  await pick(page, await patchPhoto())
  await oneGroup(page)
  await readQuestion(page)
  await page.getByRole('button', { name: 'What is on this sheet?' }).click()
  await expect(page.getByRole('button', { name: /^Load ladder/ })).toBeVisible()
})

test('a photo for a ladder, which skips the question, says what makes its holes hard to find', async ({
  page,
}, info) => {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  Object.assign(book.sessions[0], { test: 'ladder' })
  const file = info.outputPath('ladder.shotbook.json')
  writeFileSync(file, JSON.stringify(book))
  await start(page)
  await openOldFile(page, file)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await pick(page, await darkened(await patchPhoto()))
  await expect(page.getByRole('heading', { name: 'Load ladder' })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('The photo is dark. Use more light.')).toBeVisible()
})

test('a finger drags the number of a point up and down, and the page stays', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await openAs(page, /^Several groups/)
  await tap(page, { x: 0.5, y: 0.5 })
  const point = page.getByRole('button', { name: 'Point of aim 1' })
  const cross = point.locator('path').first()
  const touch = await fingersOf(page)
  for (const by of [
    { x: 0, y: -60 },
    { x: 0, y: 60 },
    { x: 40, y: 40 },
  ]) {
    await expect(point).toHaveAttribute('aria-pressed', 'false')
    const from = await middleOf(cross)
    const grip = await middleOf(point.locator('[data-sign] g'))
    await touch('touchStart', [grip])
    for (const part of [0.25, 0.5, 0.75, 1])
      await touch('touchMove', [{ x: grip.x + by.x * part, y: grip.y + by.y * part }])
    await touch('touchEnd', [])
    // it follows once the finger has gone further than one slips
    const share = 1 - 13 / Math.hypot(by.x, by.y)
    const to = await middleOf(cross)
    expect(Math.hypot(to.x - from.x - by.x * share, to.y - from.y - by.y * share)).toBeLessThan(2)
  }
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})
