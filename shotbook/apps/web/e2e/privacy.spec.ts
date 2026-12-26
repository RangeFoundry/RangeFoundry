/** The privacy policy, and what it promises of the app. */
import { expect, test } from '@playwright/test'
import { imprint, intakeUrl, shareUrl } from '../playwright.config.ts'
import { goTo, sideways, start } from './app.ts'
import { expectAxe, pick, searched } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

test('the app sets no cookie and asks no other server, also with a photo', async ({ page, context, baseURL }) => {
  test.slow()
  const asked = new Set<string>()
  context.on('request', (r) => asked.add(new URL(r.url()).origin))
  await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  for (const place of ['Compare', 'Library', 'Settings', 'Sessions'] as const) await goTo(page, place)
  for (const path of ['guide/photo', 'licenses', 'library/faces/issf-50m-rifle']) {
    await page.goto(`./#/${path}`)
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
  }
  await goTo(page, 'Sessions')
  await pick(page, await facePhoto())
  await searched(page)
  // a picture made on the device has an address without a server
  expect([...asked].filter((origin) => origin !== 'null')).toEqual([new URL(baseURL ?? '').origin])
  expect(await context.cookies()).toEqual([])
})

test.describe('a build with an imprint', () => {
  test.use({ baseURL: shareUrl, serviceWorkers: 'block', viewport: { width: 320, height: 700 } })

  test('shows it from the empty first screen and from Settings, with the part on shared photos', async ({ page }) => {
    await start(page)
    const link = page.getByRole('main').getByRole('link', { name: 'Privacy', exact: true })
    await link.click()
    await expect(page).toHaveURL(/#\/privacy$/)
    await expect(page.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeVisible()
    const main = page.getByRole('main')
    await expect(main.getByText(imprint.VITE_IMPRINT_ADDRESS)).toContainText(imprint.VITE_IMPRINT_NAME)
    await expect(main.getByRole('link', { name: imprint.VITE_IMPRINT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${imprint.VITE_IMPRINT_EMAIL}`,
    )
    await expect(main.getByRole('heading', { name: 'Right to object' })).toBeVisible()
    await expect(main.getByRole('heading', { name: 'Shared photos' })).toBeVisible()
    await expect(main.getByText('Only a photo you choose to share leaves this device.')).toBeVisible()
    await expect(main.getByText(/^As of \w+ \d+, \d{4}\. The German version is binding\.$/)).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    await expectAxe(page, 'privacy')
    // on paper the fixed bars would hide lines of the text
    await page.emulateMedia({ media: 'print' })
    for (const bar of ['header', 'navbar', 'footer'])
      await expect(page.locator(`.mantine-AppShell-${bar}`)).toBeHidden()
    await page.emulateMedia({ media: null })
    await main.getByRole('link', { name: 'Settings' }).click()
    await link.click()
    await expect(page.getByRole('heading', { name: 'Privacy policy', level: 1 })).toBeVisible()
  })

  test('without sharing it says nothing of it', async ({ page }) => {
    await page.route('**/assets/*.js', async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replaceAll(intakeUrl, '') })
    })
    await page.goto('./#/privacy')
    await expect(page.getByRole('heading', { name: 'Right to object' })).toBeVisible()
    await expect(page.getByRole('main').getByText(/shared? (this |a )?photo|photos? you share/i)).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Shared photos' })).toHaveCount(0)
  })
})

test('a build without an imprint has no page and no link', async ({ page }) => {
  await start(page)
  await expect(page.locator('a[href*="privacy"]')).toHaveCount(0)
  await page.goto('./#/privacy')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.locator('a[href*="privacy"]')).toHaveCount(0)
})
