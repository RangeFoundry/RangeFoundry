/** The licences of everything in the app: the file the build writes, and the screen that shows it. */
import { expect, test } from '@playwright/test'
import { doubleText, goTo, sideways, start } from './app.ts'
import { expectAxe } from './photo-screen.ts'

test('the build names what it holds, and Settings shows it, loaded only then, offline and at 320 px', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 700 })
  const loaded: string[] = []
  page.on('request', (r) => loaded.push(r.url()))
  await start(page)
  await goTo(page, 'Settings')
  await expect(page.getByRole('main')).toContainText('License: AGPL-3.0-or-later.')
  await expect(page.getByRole('link', { name: 'Source code' })).toHaveAttribute(
    'href',
    'https://github.com/RangeFoundry/RangeFoundry/tree/main/shotbook',
  )
  expect(loaded.filter((url) => url.includes('licenses'))).toEqual([])
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await context.setOffline(true)
  await page.getByRole('link', { name: 'All licenses', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'All licenses', level: 1 })).toBeVisible()
  for (const name of ['This app', 'Parts by others'])
    await expect(page.getByRole('heading', { name, level: 2, exact: true })).toBeVisible()
  const text = page.getByRole('main')
  await expect(text).toContainText(
    'not affiliated with or endorsed by the C.I.P., SAAMI, the makers of cartridges, ammunition, bullets, powders and weapons or the federations',
  )
  for (const name of [
    '- Shotbook by RangeFoundry: AGPL-3.0-or-later',
    /- react \([\d.]+\): MIT/,
    /- @mantine\/core \([\d.]+\): MIT/,
    '- qss, in @tanstack/router-core',
    '- esbuild, in vite',
    /- Inter \(4\.1.*\): OFL-1.1/,
    '- Référentiel Général des Armes: Licence Ouverte 1.0',
    "Ministère de l'intérieur (France), last updated 20 November 2026",
    'Le « Producteur » garantit au « Réutilisateur » le droit personnel',
    'SIL OPEN FONT LICENSE Version 1.1',
  ])
    await expect(text).toContainText(name)
  await expectAxe(page, 'licenses')
  await page.getByRole('main').getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await context.setOffline(false)
})

test('at 320 px and 200 % text the links are 44 px high, and nothing is cut off', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await start(page)
  await goTo(page, 'Settings')
  const main = page.getByRole('main')
  const height = async (name: string) => (await main.getByRole('link', { name, exact: true }).boundingBox())?.height
  expect(await height('All licenses')).toBeGreaterThanOrEqual(44)
  await doubleText(page)
  expect(await height('All licenses')).toBeGreaterThanOrEqual(44)
  // the link only: the switches above it are wider than the window in text this large
  const link = await main.getByRole('link', { name: 'All licenses' }).boundingBox()
  expect((link?.x ?? 0) + (link?.width ?? 999)).toBeLessThanOrEqual(320)
  await main.getByRole('link', { name: 'All licenses' }).click()
  await expect(page.getByRole('heading', { name: 'Parts by others' })).toBeVisible()
  expect(await height('Settings')).toBeGreaterThanOrEqual(44)
  expect(await sideways(page)).toBeLessThanOrEqual(0)
  const cut = await main
    .locator('h1, h2, p, pre, a')
    .evaluateAll((all) =>
      all.filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0).map((e) => e.textContent.slice(0, 60)),
    )
  expect(cut).toEqual([])
})

test.describe('without the service worker', () => {
  test.use({ serviceWorkers: 'block' })

  test('says when the licences do not load', async ({ page }) => {
    await page.route('**/licenses.txt', (route) => route.abort())
    await page.goto('./#/licenses')
    await expect(page.getByRole('alert')).toContainText('The licenses could not be loaded.')
  })
})
