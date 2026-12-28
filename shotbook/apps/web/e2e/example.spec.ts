/** The example target of the empty first screen: the way of a photo, and nothing of it stays. */
import { expect, type Page, test } from '@playwright/test'
import { start, storedText } from './app.ts'
import { expectAxe, marks, pick, searched } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

const tryIt = (page: Page) => page.getByRole('button', { name: 'Try it with an example target' })

async function openExample(page: Page): Promise<void> {
  await start(page)
  await tryIt(page).click()
  await searched(page)
  await expect(marks(page)).toHaveCount(10)
}

test('the example goes the way of a photo to its score, and nothing of it is kept', async ({ page }) => {
  await openExample(page)
  await expect(page.getByRole('main')).toContainText('This target and its holes are drawn.')
  await expectAxe(page, 'example-photo')
  await page.getByRole('button', { name: 'Show the values' }).click()
  await expect(page.getByRole('region', { name: 'Pinned statistics' })).toContainText(/82\s86\.\d in tenths/)
  await expectAxe(page, 'example-values')
  const done = page.getByRole('main').getByRole('button', { name: 'Done' })
  await expect(done).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('Added 10 shots')).toHaveCount(0)
  await done.click()
  await expect(tryIt(page)).toBeVisible()
  expect(await storedText(page)).toBe('{}')
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('shotbook.file')))).toEqual([])
})

test('a photo of the user comes after the example, in a session without anything of it', async ({ page }) => {
  await openExample(page)
  await page.getByRole('button', { name: 'Show the values' }).click()
  await pick(page, await facePhoto())
  await searched(page)
  await expect(page.getByRole('main')).not.toContainText('This target and its holes are drawn.')
  await expect(page.getByRole('main')).not.toContainText('.22 Long Rifle')
})
