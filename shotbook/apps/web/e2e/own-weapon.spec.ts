/** A weapon of the user's own, made where it is chosen. */
import { expect, type Page, test } from '@playwright/test'
import { closeSetup, goToGroup, openSetup, readQuestion, start, startSession, storedText } from './app.ts'
import { expectAxe } from './one-session.ts'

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

test('a gun of the list asks for its barrel and cartridge, is copied, and replaces nothing unasked', async ({
  page,
}) => {
  await start(page)
  await startSession(page)
  await goToGroup(page)
  await openSetup(page)
  await field(page).click()
  const list = page.getByRole('dialog', { name: 'Weapon', exact: true })
  await expect(list.getByRole('listitem').first()).toBeVisible()
  await expect(list.getByRole('button', { name: 'New weapon' })).toBeInViewport()
  await list.getByRole('searchbox').fill('KING-cobra colt')
  await list.getByRole('searchbox').press('Enter')

  const form = page.getByRole('dialog', { name: 'New weapon' })
  const barrels = form.getByRole('group', { name: /Colt King Cobra.*Which barrel length/ })
  await expect(barrels.getByRole('button').first()).toBeFocused()
  await readQuestion(page)
  await expectAxe(page)
  await barrels.getByRole('button', { name: '108 mm · 4.25″' }).click()
  const cartridges = form.getByRole('group', { name: /Which cartridge/ })
  await expect(cartridges.getByRole('button').first()).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  const name = form.getByRole('textbox', { name: 'Name' })
  const barrel = form.getByRole('textbox', { name: 'Barrel length' })
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Colt King Cobra')
  await expect(barrel).toHaveValue('108')
  await expect(form.getByRole('button', { name: /^Cartridge/ })).toContainText('357 Magnum')

  // one with a single barrel and cartridge asks nothing but for what the user typed, also where the list said the same
  await name.fill('My revolver')
  await barrel.fill('')
  await barrel.fill('108')
  await readQuestion(page)
  await form.getByRole('button', { name: 'Choose from the list' }).click()
  await readQuestion(page)
  await list.getByRole('searchbox').fill('walther ssp')
  await list.getByRole('listitem').getByRole('button').first().click()
  await readQuestion(page)
  await page.getByRole('button', { name: 'Keep mine' }).click()
  await expect(name).toHaveValue('My revolver')
  await expect(barrel).toHaveValue('108')
  await form.getByRole('button', { name: 'Save weapon' }).click()
  await expect(field(page)).toContainText('My revolver')
  await expect
    .poll(async () => JSON.parse(await storedText(page)).weapons)
    .toEqual([
      { id: expect.any(String), name: 'My revolver', cartridgeId: '22-long-rifle', barrelLength: 0.108, click: 0.0002 },
    ])
})
