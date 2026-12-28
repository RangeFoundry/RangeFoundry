/** Ammunition of the user's own: made where it is chosen, changed once it was shot, and passed on without its load. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import {
  closeSetup,
  goToGroup,
  openFile,
  openSetup,
  readQuestion,
  sessionAction,
  start,
  startSession,
  storedText,
} from './app.ts'

const field = (page: Page) => page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Ammunition/ })

test('ammunition is named as it was searched for, goes with its Undo and comes back with Redo', async ({ page }) => {
  const stored = async () => {
    const { version, ammunition } = JSON.parse(await storedText(page))
    return { version, ammunition: ammunition?.map((a: { name: string }) => a.name) }
  }
  await start(page)
  await startSession(page)
  await goToGroup(page)
  await expect.poll(stored).toEqual({ version: 5 })
  await openSetup(page)
  await field(page).click()
  await page.getByRole('searchbox').fill('Club match')
  await page.getByRole('button', { name: 'New ammunition' }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Club match')
  await page.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(field(page)).toContainText('Club match')
  await expect(field(page)).toBeFocused()
  await expect.poll(stored).toEqual({ version: 8, ammunition: ['Club match'] })
  await closeSetup(page)

  await page.getByRole('button', { name: /^Undo/ }).first().click()
  await expect.poll(stored).toEqual({ version: 5 })
  await page.getByRole('button', { name: /^Redo/ }).first().click()
  await expect.poll(stored).toEqual({ version: 8, ammunition: ['Club match'] })
})

test('a load that was shot asks what its change is, is compared by it, and stays out of the file of a session', async ({
  page,
}, info) => {
  const load = { powder: 'Fast', charge: 42 * 6.479891e-5 }
  const own = { id: 'm', name: 'Test load', kind: 'load', cartridgeId: '308-win', bullet: 'Round nose', load, lot: '7' }
  const setup = { weaponId: 'w', cartridgeId: '308-win', faceId: 'issf-300m-rifle', distance: 300, ammunitionId: 'm' }
  const group = { id: 'g', name: 'First', aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0 }], ...setup }
  const other = { ...group, id: 'h', name: 'Second' }
  const file = {
    format: 'shotbook',
    version: 8,
    weapons: [{ id: 'w', name: 'Match rifle' }],
    ammunition: [own],
    sessions: [{ id: 's', date: '2026-11-14', place: 'Range', groups: [group, other] }],
  }
  const path = info.outputPath('load.shotbook.json')
  writeFileSync(path, JSON.stringify(file))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('Test load')

  await page.goto('./#/library/ammunition/m')
  await page.getByRole('button', { name: 'Edit ammunition' }).click()
  const charge = page.getByRole('textbox', { name: 'Powder charge' })
  await expect(charge).toHaveValue('42')
  // the stored charge is shown in the other unit, a number just typed is one of that unit
  const unit = page.getByRole('combobox', { name: /Powder charge/ })
  await unit.selectOption('g')
  await expect(charge).toHaveValue('2.7216')
  await unit.selectOption('gr')
  await expect(charge).toHaveValue('42')
  await unit.selectOption('g')
  await charge.fill('42.3')
  await unit.selectOption('gr')
  await expect(charge).toHaveValue('42.3')
  await page.getByRole('button', { name: 'Save ammunition' }).click()
  const question = page.getByRole('dialog', { name: 'Typo or new ammunition?' })
  await readQuestion(page)
  await question.getByRole('button', { name: 'As new ammunition' }).click()
  await expect(page.getByText('42.3 gr')).toBeVisible()
  await expect.poll(async () => JSON.parse(await storedText(page)).ammunition.length).toBe(2)
  const [old, made] = JSON.parse(await storedText(page)).ammunition
  expect(old).toEqual(own)
  expect(made.load.charge).toBeCloseTo(42.3 * 6.479891e-5, 12)

  // the second group was shot with the new one
  await goToGroupOf(page, 'h')
  await openSetup(page)
  await field(page).click()
  await page.getByRole('listitem').filter({ hasText: '42.3 gr' }).getByRole('button').click()
  await closeSetup(page)
  await page.goto(`./#/compare?pick=${encodeURIComponent('["s/g","s/h"]')}`)
  await expect(page.getByRole('main')).toContainText(
    'Of what you entered, only the powder charge differs: 42.0 / 42.3 gr',
  )

  await page.goto('./#/sessions/s')
  const save = async (ticks: boolean) => {
    await sessionAction(page, '14 November 2026', 'Save as file')
    const dialog = page.getByRole('dialog', { name: 'Save as file' })
    await readQuestion(page)
    if (ticks) await dialog.getByRole('checkbox').check()
    const download = page.waitForEvent('download')
    await dialog.getByRole('button', { name: 'Save as file' }).click()
    return readFileSync(await (await download).path(), 'utf8')
  }
  const without = await save(false)
  expect(without).toContain('Test load')
  expect(without).not.toMatch(/Fast|charge|"lot"/)
  expect(await save(true)).toContain('Fast')
})

test('a changed charge outlives a look at the length, and stays off paper', async ({ page }, info) => {
  const charge = 42.3 * 6.479891e-5
  const own = { id: 'm', name: 'Test load', kind: 'load' }
  const group = { id: 'g', name: 'First', aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0 }], ammunitionId: 'm' }
  const groups = [{ ...group, loadChange: { charge } }]
  const file = {
    format: 'shotbook',
    version: 8,
    ammunition: [own],
    sessions: [{ id: 's', date: '2026-11-14', groups }],
  }
  const path = info.outputPath('change.shotbook.json')
  writeFileSync(path, JSON.stringify(file))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('Test load')
  await goToGroupOf(page, 'g')
  await openSetup(page)
  const row = page.getByRole('button', { name: /^Load in this group/ })
  const sheet = page.getByRole('dialog', { name: 'Load in this group' })
  const length = sheet.getByRole('textbox', { name: 'Overall length' })
  const what = sheet.getByRole('combobox', { name: 'What was different' })
  for (const close of ['Close', 'Set']) {
    await row.click()
    await what.selectOption('Overall length')
    await expect(length).toHaveValue('')
    await readQuestion(page)
    await sheet.getByRole('button', { name: close }).click()
    await expect(sheet).toHaveCount(0)
    await expect(row).toContainText('42.3 gr')
  }
  await closeSetup(page)
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await expect(page.locator('.print-sheet')).toContainText('Test load')
  await expect(page.locator('.print-sheet')).not.toContainText('42.3')
  await page.evaluate(() => dispatchEvent(new Event('afterprint')))

  await openSetup(page)
  await row.click()
  await sheet.getByRole('textbox', { name: 'Powder charge' }).fill('')
  await readQuestion(page)
  await sheet.getByRole('button', { name: 'Set' }).click()
  await expect(row).toContainText('As in the ammunition')
  await expect.poll(() => storedText(page)).not.toContain('loadChange')
})

async function goToGroupOf(page: Page, id: string): Promise<void> {
  await page.goto(`./#/sessions/s/groups/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}
