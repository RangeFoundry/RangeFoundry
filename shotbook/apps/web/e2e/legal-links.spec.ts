/** The links to the imprint and the privacy policy, in the build that has them. */
import { expect, type Page, test } from '@playwright/test'
import { shareUrl } from '../playwright.config.ts'
import { fixture, goTo, openOldFile, start } from './app.ts'
import { openPhoto, photo, pick } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

test.use({ baseURL: shareUrl, serviceWorkers: 'block' })

const addresses = [
  'sessions',
  'sessions/s1',
  'sessions/s1/groups/g1',
  'compare',
  'library',
  'library/faces/issf-50m-rifle',
  'library/disciplines/issf-50m-rifle-prone',
  'library/federations/issf',
  'library/cartridges/308-win',
  'guide',
  'guide/photo',
  'settings',
  'licenses',
  'shared',
  'imprint',
  'privacy',
  'no-such-screen',
]

/** The last links of the page, which nothing covers once it is scrolled to its end. */
async function expectLinks(page: Page, where: string): Promise<void> {
  for (const name of ['Imprint / Impressum', 'Privacy / Datenschutz']) {
    const link = page.getByRole('link', { name }).last()
    // what loads late makes the page longer
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await expect(link, where).toBeInViewport({ ratio: 1, timeout: 500 })
    }).toPass()
    expect((await link.boundingBox())?.height, where).toBeGreaterThanOrEqual(44)
    await link.click({ trial: true })
  }
}

test('every screen has both links, an open photo stays, and so do they when the app breaks', async ({ page }) => {
  test.slow()
  await start(page)
  await expectLinks(page, 'no session')
  await openOldFile(page, fixture)
  for (const address of addresses) {
    await page.goto(`./#/${address}`)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expectLinks(page, address)
  }

  await goTo(page, 'Sessions')
  await openPhoto(page)
  const { promise: held, resolve: release } = Promise.withResolvers<undefined>()
  await page.route('**/assets/PhotoEntry-*.js', async (route) => {
    await held
    await route.continue()
  })
  const openImprint = async () => {
    const tab = page.waitForEvent('popup')
    await page.getByRole('link', { name: 'Imprint / Impressum' }).click()
    await expect((await tab).getByRole('heading', { name: 'Imprint', level: 1 })).toBeVisible()
  }
  await pick(page, await facePhoto())
  // the code of the photo screen is still on its way
  await expect(page.getByLabel('Loading')).toBeVisible()
  await openImprint()
  release(undefined)
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await expectLinks(page, 'photo')
  await openImprint()
  await expect(photo(page)).toBeVisible()

  const broken = await page.context().newPage()
  await broken.addInitScript(() => localStorage.setItem('shotbook.language', 'de'))
  await broken.route('**/assets/text-de-*.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const de = null' }),
  )
  await broken.goto('./')
  await expect(broken.getByRole('heading', { name: 'Shotbook does not work right now' })).toBeVisible()
  await expectLinks(broken, 'broken')
})
