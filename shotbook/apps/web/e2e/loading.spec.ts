/** The sign on the photo while it is opened and searched. */
import { expect, type Page, test } from '@playwright/test'
import { doubleText, fixture, openOldFile, start } from './app.ts'
import { discard, expectAxe, marks, openPhoto, photo, pick, screen, searched, tap } from './photo-screen.ts'
import { facePhoto, lightCentrePhoto } from './photos.ts'

const veil = (page: Page) => page.locator('.photo-veil')

test.use({ serviceWorkers: 'block' })

test('a veil on the photo says what runs, lets taps through and goes with the search', async ({
  page,
  context,
}, info) => {
  test.setTimeout(60_000)
  const { promise: wait, resolve: give } = Promise.withResolvers<undefined>()
  // the download stands still until it may go on
  await context.route('**/*.wasm', async (route) => {
    await wait
    await route.continue()
  })
  await start(page)
  await openOldFile(page, fixture)
  await openPhoto(page)
  await pick(page, await lightCentrePhoto())
  await expect(veil(page)).toHaveText(/^Downloading the hole model: \d+ of about 16 MB$/)
  await expect(veil(page)).toHaveCSS('opacity', '1')
  await page.screenshot({ path: info.outputPath('download.png') })
  await expectAxe(page, 'searching')
  // once for a screen reader: beside the photo
  await expect(page.locator('[aria-live="polite"]').getByText('Searching the target and the holes…')).toBeVisible()
  await expect(veil(page)).toHaveAttribute('aria-hidden', 'true')
  // in the middle of the photo, where the veil has its words
  const box = await photo(page).boundingBox()
  if (!box) throw new Error('no photo')
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  expect(
    await page.evaluate((p) => document.elementFromPoint(p[0], p[1])?.closest('.photo-veil'), [x, y] as const),
  ).toBeNull()
  await tap(page, { x: 0.5, y: 0.5 })
  await expect(marks(page)).toHaveCount(1)
  // it says when that takes long, in both places
  await expect(page.getByText('This can take a while on a slow device.')).toHaveCount(2, { timeout: 12_000 })
  if (info.project.name === 'phone') {
    // all of it stays on the photo, also with large text
    await doubleText(page)
    await page.setViewportSize({ width: 320, height: 568 })
    await expect
      .poll(() =>
        veil(page).evaluate((e) => {
          const [frame, sign] = [e.getBoundingClientRect(), e.firstElementChild?.getBoundingClientRect()]
          return sign && frame.left <= sign.left && frame.right >= sign.right && frame.bottom >= sign.bottom
        }),
      )
      .toBe(true)
    await page.screenshot({ path: info.outputPath('large-text.png') })
  }
  give(undefined)
  await searched(page)
  await expect(veil(page)).toHaveCount(0)
})

test('the photo can be left while it is searched, and with reduced motion nothing turns', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await context.route('**/*.wasm', () => undefined)
  await start(page)
  await openOldFile(page, fixture)
  await openPhoto(page)
  await pick(page, await lightCentrePhoto())
  await expect(veil(page)).toBeVisible()
  const spins = () =>
    veil(page)
      .locator('.mantine-Loader-root')
      .evaluate((el) => getComputedStyle(el, '::after').animationName)
  expect(await spins()).toBe('none')
  await expect(screen(page)).toBeVisible()
  await discard(page)
})

test('on a first visit that loses its connection a chosen photo leads to its group, not to an error', async ({
  page,
  context,
}) => {
  await start(page)
  await page.waitForLoadState('networkidle')
  await context.setOffline(true)
  await pick(page, await facePhoto())
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(page.getByText(/^Photo could not be loaded\. Check the connection/)).toBeVisible()
})
