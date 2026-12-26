/** The imprint, from the values of the build: invented ones in the app that can share, none in the other. */
import { expect, test } from '@playwright/test'
import { imprintScope } from '@rangefoundry/shotbook-texts/imprint'
import { imprint, shareUrl } from '../playwright.config.ts'
import { goTo, renameOwner, sideways, start } from './app.ts'
import { expectAxe } from './photo-screen.ts'

test.describe('a build with an imprint', () => {
  test.use({ baseURL: shareUrl })

  test('shows it from the settings, loaded only then, offline and at 320 px', async ({ page, context }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    const loaded: string[] = []
    page.on('request', (r) => loaded.push(r.url()))
    await start(page)
    await goTo(page, 'Settings')
    expect(loaded.filter((url) => url.includes('/imprint-'))).toEqual([])
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.reload()
    await context.setOffline(true)
    await page.getByRole('link', { name: 'Imprint / Impressum' }).first().click()
    await expect(page.getByRole('heading', { name: 'Imprint', level: 1 })).toBeVisible()
    expect(loaded.filter((url) => url.includes('/imprint-'))).not.toEqual([])
    const main = page.getByRole('main')
    for (const value of [
      imprint.VITE_IMPRINT_NAME,
      imprint.VITE_IMPRINT_ADDRESS,
      imprint.VITE_IMPRINT_BUSINESS_ID,
      `Responsible for the content: ${imprint.VITE_IMPRINT_NAME}, address as above.`,
      imprintScope.en,
    ])
      await expect(main.getByText(value, { exact: true })).toBeVisible()
    await expect(main.getByRole('link', { name: imprint.VITE_IMPRINT_PHONE })).toHaveAttribute(
      'href',
      'tel:+493023125000',
    )
    await expect(main.getByRole('link', { name: imprint.VITE_IMPRINT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${imprint.VITE_IMPRINT_EMAIL}`,
    )
    await expectAxe(page, 'imprint')
    await main.getByRole('link', { name: 'Settings' }).click()
    // the privacy note
    await main.getByRole('link', { name: imprint.VITE_IMPRINT_NAME }).click()
    await expect(page.getByRole('heading', { name: 'Imprint', level: 1 })).toBeVisible()
    await context.setOffline(false)
  })
})

test.describe('a very long name', () => {
  test.use({ baseURL: shareUrl, serviceWorkers: 'block' })

  test('breaks rather than widen the page at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 })
    await renameOwner(page, 'x'.repeat(258))
    await start(page)
    await goTo(page, 'Settings')
    await expect(page.getByText(/ is responsible for the photos you share/)).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await page.getByRole('link', { name: 'Imprint / Impressum' }).first().click()
    await expect(page.getByText(/^Responsible for the content: x+, address as above\.$/)).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  })
})

test('a build without one has no page and no link', async ({ page }) => {
  await start(page)
  await page.goto('./#/imprint')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.locator('a[href*="imprint"]')).toHaveCount(0)
})
