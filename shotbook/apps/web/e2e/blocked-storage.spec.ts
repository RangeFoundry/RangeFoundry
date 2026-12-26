import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { addGroup, fillPlace, goTo, start, startSession, typeShots } from './app.ts'
import { addMarked, pick, searched } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

/** The browser refuses its database as with blocked site data; with `all` its other storage too. */
async function block(page: Page, all: boolean): Promise<void> {
  await page.addInitScript((everything) => {
    const denied = new DOMException('denied', 'SecurityError')
    IDBFactory.prototype.open = () => {
      throw denied
    }
    if (!everything) return
    for (const name of ['localStorage', 'sessionStorage', 'caches'])
      Object.defineProperty(window, name, {
        get: () => {
          throw denied
        },
      })
  }, all)
}

const alert = (page: Page) => page.getByRole('alert')
const banner = (page: Page) => page.getByRole('banner')

for (const [what, all] of [
  ['all site data', true],
  ['only the database', false],
] as const)
  test(`with ${what} blocked the app starts, says so before a session is typed, and saves to a file`, async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await block(page, all)
    await start(page)

    // on the empty screen already
    await expect(alert(page)).toContainText('Your changes are not saved on this device')
    await expect(alert(page)).toContainText(
      'This browser keeps no data for this page (a private window or blocked site data). Save your sessions to a file.',
    )
    await expect(alert(page)).toBeInViewport({ ratio: 1 })
    await expect(banner(page)).toContainText('Not saved')
    // a reload would not help
    await expect(page.getByRole('button', { name: 'Reload' })).toHaveCount(0)

    await startSession(page)
    await fillPlace(page, 'Blocked')
    await addGroup(page)
    await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
    await expect(alert(page)).toContainText('Your changes are not saved on this device')

    const download = page.waitForEvent('download')
    await banner(page).getByRole('button', { name: 'Save to a file' }).click()
    expect(JSON.parse(readFileSync(await (await download).path(), 'utf8')).sessions[0].place).toBe('Blocked')
    // a file may hold this state, and the next change is in none again
    await expect(banner(page)).toContainText('Download started')
    await typeShots(page, ['3', '0'])
    await expect(banner(page)).toContainText('Not saved')
    expect(errors).toEqual([])
  })

test('with the database blocked a saved photo says that it was not kept, and nothing of a delete', async ({ page }) => {
  await block(page, false)
  await start(page)
  await pick(page, await facePhoto())
  await searched(page)
  await addMarked(page)
  await expect(page.getByText(/^The photo was not kept/)).toBeVisible()
  await expect(page.getByText(/did not delete/)).toHaveCount(0)
})

test('with all site data blocked a setting still works until the page closes', async ({ page }) => {
  await block(page, true)
  await start(page)
  await goTo(page, 'Settings')
  await page.getByRole('combobox', { name: 'Language' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible()
  await expect(alert(page)).toBeVisible()
})
