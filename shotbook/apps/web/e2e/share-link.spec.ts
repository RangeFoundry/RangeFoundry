/** A discipline of the user's own from the share button of one device to the Library of another, by its link alone. */
import { deflateRawSync } from 'node:zlib'
import { expect, type Page, test } from '@playwright/test'
import { goTo, readQuestion, sideways, start } from './app.ts'
import { expectAxe } from './photo-screen.ts'

const title = (page: Page, name: string) => page.getByRole('heading', { name, level: 1, exact: true })
const add = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Add', exact: true })

test('a discipline of one device is opened, added once, taken back and pasted on another', async ({
  page,
  browser,
  baseURL,
}, info) => {
  await start(page)
  // what the share sheet of a phone gets
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', {
      value: (data: ShareData) => {
        document.body.dataset['shared'] = JSON.stringify(data)
        return Promise.resolve()
      },
    })
  })
  await page.goto('./#/library/design?from=dsb-25m-grosskaliber-38')
  await page.getByRole('textbox', { name: 'Name' }).first().fill('Club evening')
  await page.getByRole('button', { name: 'Save discipline' }).click()
  await expect(title(page, 'Club evening')).toBeVisible()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  await expect(page.locator('body')).toHaveAttribute('data-shared', /Club evening/)
  const { url } = JSON.parse((await page.locator('body').getAttribute('data-shared')) ?? '')

  // a cold first visit
  const { viewport, deviceScaleFactor, hasTouch, isMobile } = info.project.use
  const context = await browser.newContext({
    ...(baseURL && { baseURL }),
    ...(viewport && { viewport }),
    ...(deviceScaleFactor && { deviceScaleFactor }),
    ...(hasTouch && { hasTouch }),
    ...(isMobile && { isMobile }),
  })
  const other = await context.newPage()
  await other.goto(url)
  await expect(title(other, 'Club evening')).toBeVisible()
  await expect(other.getByText('40 shots, at most 400 points')).toBeVisible()
  await expectAxe(other, 'link')
  expect(await sideways(other)).toBeLessThanOrEqual(0)
  // nothing is stored before the tap
  await goTo(other, 'Library')
  await other.goto('./#/library?kind=disciplines&q=club evening')
  await expect(other.getByRole('link', { name: 'Club evening' })).toHaveCount(0)

  await other.goto(url)
  await add(other).click()
  await expect(other.getByText('Added from the link.')).toBeVisible()
  await expect(other.getByRole('link', { name: 'Edit discipline' })).toBeVisible()
  await readQuestion(other)
  await other.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(other.getByRole('link', { name: 'Edit discipline' })).toHaveCount(0)

  // pasted as a messenger may give it
  await other.goto('./#/library?kind=disciplines')
  const paste = other.getByRole('link', { name: 'Add from a link' })
  if (await paste.isVisible()) await paste.click()
  else {
    await other.getByRole('button', { name: 'Actions: Library' }).click()
    await other.getByRole('dialog').getByRole('button', { name: 'Add from a link' }).click()
  }
  const field = other.getByRole('textbox', { name: 'Link' })
  await field.fill(`${url.slice(0, -8)}`)
  await other.getByRole('button', { name: 'Show', exact: true }).click()
  await expect(other.getByRole('alert')).toContainText('damaged or not complete')
  await field.fill(`Look at this:\n${url.slice(0, 90)}\n${url.slice(90)} See you!`)
  await other.getByRole('button', { name: 'Show', exact: true }).click()
  await add(other).click()
  await expect(other.getByText('Added from the link.')).toBeVisible()

  // the same link again
  await other.goto(url)
  await expect(other.getByText('You already have it on this device:')).toBeVisible()
  await expect(add(other)).toHaveCount(0)
  await other.getByRole('main').getByRole('link', { name: 'Club evening' }).click()
  await expect(other.getByRole('link', { name: 'Edit discipline' })).toBeVisible()
  await context.close()
})

/** The address of a link that holds `text`. */
const forged = (text: string) => `./#/library/link?code=7.${deflateRawSync(text).toString('base64url')}`

test('nothing is added before the catalogue is there to check the link', async ({ page }) => {
  const text = JSON.stringify({
    faces: [
      {
        id: 'issf-25m-precision-50m-pistol',
        name: 'Ghost',
        rings: [{ value: 10, diameter: 0.05 }],
        blackDiameter: 0.2,
      },
    ],
  })
  const data = /\/assets\/(target-faces|disciplines|federations)-[^/]*\.js$/
  await page.route(data, (route) => route.abort())
  await page.goto(forged(text.replace('issf-', 'club-')))
  await expect(title(page, 'Ghost')).toBeVisible()
  const notice = page.getByRole('alert').filter({ hasText: 'The catalogue could not be loaded.' })
  await expect(notice).toBeVisible()
  await expect(page.getByText('Not loaded', { exact: true })).toBeVisible()
  await expect(add(page)).toHaveCount(0)
  await page.unroute(data)
  await notice.getByRole('button', { name: 'Reload the app' }).click()
  await expect(add(page)).toBeVisible()
  // and with it, one that takes the place of a target of the catalogue is refused
  await page.goto(forged(text))
  await expect(page.getByRole('alert')).toContainText('damaged or not complete')
  await expect(add(page)).toHaveCount(0)
})
