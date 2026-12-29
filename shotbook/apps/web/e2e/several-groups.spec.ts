/** Several groups on one photo of a blank sheet: a ladder of loads from the photo to the saved session, and back at once. */
import { expect, type Locator, type Page, test } from '@playwright/test'
import { readQuestion, start } from './app.ts'
import { expectAxe, pick, tap } from './photo-screen.ts'
import { patches, patchPhoto } from './photos.ts'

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
  await next(page, 'Save 5 groups').click()

  const groups = page.getByRole('link', { name: /4[12]\.\d\sgr/ })
  await expect(groups).toHaveCount(5)
  await page.reload()
  await expect(groups).toHaveCount(5)
  await expect(groups.nth(1)).toHaveText(/41\.8\sgr/)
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
