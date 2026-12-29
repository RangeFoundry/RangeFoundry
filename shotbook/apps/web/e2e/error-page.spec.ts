import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { fixture, goTo, openOldFile, start, storedText } from './app.ts'

// its worker would answer with the files as they were
test.use({ serviceWorkers: 'block' })

/** Puts `code` in place of the file of the Compare screen; without it the file does not load. */
const breakCompare = (page: Page, code?: string) =>
  page.route('**/assets/compare-*.js', async (route) => {
    const response = await route.fetch()
    // the other file of that name, which the start of the app needs, only says where the screen is
    if (!(await response.text()).includes(' as component}')) return route.fulfill({ response })
    if (code === undefined) return route.abort()
    // not `response`: the browser would keep the code for a year
    return route.fulfill({ contentType: 'text/javascript', body: code })
  })

/** Opens the app with the sessions of the fixture, stored on the device. */
async function startWithSessions(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
  // the button names the opened file, also while the first save to the device is under way
  await expect.poll(() => storedText(page)).toContain('sessions')
}

const openCompare = async (page: Page) => {
  await page
    .getByRole('navigation', { name: 'Places' })
    .filter({ visible: true })
    .getByRole('link', { name: 'Statistics' })
    .click()
  await page.getByRole('main').getByRole('link', { name: 'Compare', exact: true }).click()
}

/** Saves with the only button for it; the number of sessions in the file. */
async function sessionsSaved(page: Page): Promise<number> {
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save to a file' }).click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/^shotbook-.*\.shotbook\.json$/)
  return JSON.parse(readFileSync(await file.path(), 'utf8')).sessions.length
}

test('a screen that throws says so, keeps the way to the others and saves the sessions', async ({ page }) => {
  await breakCompare(page, "export const component = () => { throw new Error('broken on purpose') }")
  await startWithSessions(page)
  await openCompare(page)
  const title = page.getByRole('heading', { name: 'This screen does not work', level: 1 })
  await expect(title).toBeFocused()
  await expect(page.getByText('Your sessions are still on this device.')).toBeVisible()
  const details = page.getByRole('group').filter({ hasText: 'broken on purpose' })
  await expect(details).not.toHaveAttribute('open')
  await page.getByText('Technical details').click()
  await expect(details).toHaveAttribute('open')
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  expect(await sessionsSaved(page)).toBe(2)

  await goTo(page, 'Sessions')
  await expect(title).toBeHidden()
  await openCompare(page)
  await expect(title).toBeVisible()
  await page.unroute('**/assets/compare-*.js')
  await page.getByRole('button', { name: 'Reload the app' }).click()
  await expect(page.getByRole('heading', { name: 'Compare', level: 1 })).toBeVisible()
})

test('a screen whose file does not load says so, also when the part that reads and writes files is missing', async ({
  page,
}) => {
  await startWithSessions(page)
  await breakCompare(page)
  await openCompare(page)
  // the router loads the app once again by itself
  await expect(page.getByRole('heading', { name: 'This screen does not work', level: 1 })).toBeVisible()
  expect(await sessionsSaved(page)).toBe(2)

  await page.route('**/assets/file-*.js', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('heading', { name: 'This screen does not work', level: 1 })).toBeVisible()
  expect(await sessionsSaved(page)).toBe(2)
})

/** Chooses German, and puts a file without texts in place of its texts. */
async function breakTexts(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.setItem('shotbook.language', 'de'))
  await page.route('**/assets/text-de-*.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const de = null' }),
  )
}

test('with broken texts the app offers the sessions, also while the part that reads files does not come', async ({
  page,
}) => {
  await startWithSessions(page)
  await breakTexts(page)
  let asked = false
  // never answered
  await page.route('**/assets/file-*.js', () => {
    asked = true
  })
  await page.reload()
  await expect(page.getByText('Your sessions are still on this device.')).toBeVisible()
  expect(asked).toBe(true)
  expect(await sessionsSaved(page)).toBe(2)
})

test('with broken texts the app says so in English and saves the sessions', async ({ page }) => {
  await startWithSessions(page)
  await breakTexts(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Shotbook does not work right now' })).toBeVisible()
  await expect(page.getByText('Your sessions are still on this device.')).toBeVisible()
  expect((await new AxeBuilder({ page }).include('#root').analyze()).violations).toEqual([])
  expect(await sessionsSaved(page)).toBe(2)
  await page.unroute('**/assets/text-de-*.js')
  await page.getByRole('button', { name: 'Reload the app' }).click()
  await expect(page.getByRole('heading', { name: 'Sitzungen', level: 1 })).toBeVisible()
})

test('a file of the first screen that does not load leaves a word and a way to reload', async ({ page }) => {
  await page.route('**/assets/app-*.js', (route) => route.abort())
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Shotbook does not work right now' })).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  await page.unroute('**/assets/app-*.js')
  await page.getByRole('button', { name: 'Reload the app' }).click()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
})
