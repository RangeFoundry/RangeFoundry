/** A weapon of the user's own, made where it is chosen. */
import { expect, type Page, test } from '@playwright/test'
import { closeSetup, goToGroup, openSetup, start, startSession, storedText } from './app.ts'

const field = (page: Page) => page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Weapon/ })

async function openForm(page: Page): Promise<void> {
  await field(page).click()
  await page.getByRole('button', { name: 'New weapon' }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused()
}

test('a weapon made in the setup gives the focus back, goes with its Undo and comes back with Redo', async ({
  page,
}) => {
  const stored = async () => {
    const { version, weapons } = JSON.parse(await storedText(page))
    return { version, weapons: weapons?.map((w: { name: string }) => w.name) }
  }
  await start(page)
  await startSession(page)
  await goToGroup(page)
  await expect.poll(stored).toEqual({ version: 5 })
  await openSetup(page)
  await openForm(page)
  await page.keyboard.press('Escape')
  await expect(field(page)).toBeFocused()

  await openForm(page)
  await page.keyboard.type('My rifle')
  await page.keyboard.press('Enter')
  await expect(field(page)).toContainText('My rifle')
  await expect(field(page)).toBeFocused()
  await expect.poll(stored).toEqual({ version: 6, weapons: ['My rifle'] })
  await closeSetup(page)

  await page.getByRole('button', { name: /^Undo/ }).first().click()
  await expect.poll(stored).toEqual({ version: 5 })
  await page.getByRole('button', { name: /^Redo/ }).first().click()
  await expect.poll(stored).toEqual({ version: 6, weapons: ['My rifle'] })
})
