/** A weapon of the user's own, made where it is chosen. */
import { writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import {
  closeSetup,
  goToGroup,
  openFile,
  openSetup,
  openValues,
  readQuestion,
  start,
  startSession,
  storedText,
} from './app.ts'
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

  // one that is not found is entered under the name searched for
  await field(page).click()
  await page.getByRole('searchbox').fill('My rifle')
  await page.getByRole('button', { name: 'Create “My rifle”' }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('My rifle')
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
  await expect(form.getByRole('button', { name: /^Barrel/ })).toContainText(/108\smm/)
  await form.getByRole('button', { name: /^Barrel/ }).click()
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

test('a gun is asked for a cartridge its barrel leaves open, fills in inches, and can be taken back', async ({
  page,
}) => {
  await start(page)
  await page.goto('./#/settings')
  await page.getByRole('radio', { name: 'US', exact: true }).press('Space')
  await expect(page.getByRole('radio', { name: 'US', exact: true })).toBeChecked()
  await page.goto('./#/library?kind=weapons')
  await page.getByRole('button', { name: 'New weapon' }).click()
  const form = page.getByRole('dialog', { name: 'New weapon' })
  const name = form.getByRole('textbox', { name: 'Name' })
  const barrel = form.getByRole('textbox', { name: 'Barrel length' })
  const pick = async (query: string) => {
    await readQuestion(page)
    await form.getByRole('button', { name: 'Choose from the list' }).click()
    const list = page.getByRole('dialog', { name: 'Weapon', exact: true })
    await list.getByRole('searchbox').fill(query)
    await expect(list.getByRole('listitem').first()).toBeVisible()
    await list.getByRole('searchbox').press('Enter')
    await expect(list).toHaveCount(0)
  }
  await name.fill('Mine')
  await pick('colt king cobra')
  await expect(form.getByRole('group', { name: /Which barrel length/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Mine')
  await name.fill('')

  await pick('mountain eagle rifle')
  const answers = form.getByRole('group', { name: /Which barrel length/ }).getByRole('button')
  // nothing without a length
  await expect(answers).toHaveText([/24″\s·\s610\smm/, /26″\s·\s660\smm/, 'Not in the list'])
  await answers.first().press('Enter')
  await form
    .getByRole('group', { name: /Which cartridge/ })
    .getByRole('button', { name: '308 Win.' })
    .press('Enter')
  await expect(form.getByRole('button', { name: /^Cartridge/ })).toContainText('308 Win.')
  await form.getByRole('button', { name: /^Barrel/ }).click()
  await expect(barrel).toHaveValue('24')
  // the only one known is of another barrel, so it is not filled in unasked
  await pick('walther rs3')
  await form.getByRole('button', { name: /580\smm/ }).press('Enter')
  const cartridges = form.getByRole('group', { name: /Which cartridge/ }).getByRole('button')
  await expect(cartridges).toHaveText(['308 Win.', 'Not in the list'])
  await cartridges.last().press('Enter')
  await expect(name).toHaveValue('Walther RS3')
  await expect(form.getByRole('button', { name: /^Cartridge/ })).toContainText('Optional')
  await pick('colt king cobra')
  await form.getByRole('button', { name: /^4″ · 102 mm/ }).press('Enter')
  await expect(name).toHaveValue('Colt King Cobra')
  await expect(barrel).toHaveValue('4')
})

test('the Library lists the guns after the own weapons, by cartridge too, and copies one', async ({ page }) => {
  await start(page)
  await page.goto('./#/library?kind=weapons&cartridge=22-long-rifle')
  const main = page.getByRole('main')
  await main.getByRole('textbox', { name: /Weapons/ }).fill('ssp walther')
  await main.getByRole('link', { name: 'Walther SSP', exact: true }).click()
  await expect(main.getByRole('table', { name: 'Walther SSP' })).toContainText('MakerWalther')
  await expect(main.getByRole('table', { name: 'Walther SSP' })).toContainText(/153\smm/)
  await expectAxe(page)
  await main.getByRole('button', { name: 'Add as my weapon' }).click()
  await readQuestion(page)
  await page.getByRole('button', { name: 'Save weapon' }).click()
  await expect(main.getByRole('button', { name: 'Edit weapon' })).toBeVisible()
  await page.goto('./#/library?kind=weapons')
  await expect(page.getByRole('list', { name: 'Yours' }).getByRole('listitem')).toHaveText(/^Walther SSP/)
  await expect(page.getByRole('list', { name: 'Found Weapons' }).getByRole('listitem').first()).toBeVisible()
  await expectAxe(page)
})

const shotWith = (date: string, ...ids: string[]) => ({
  id: date,
  date,
  groups: ids.map((weaponId) => ({
    id: weaponId,
    name: '',
    aim: { x: 0, y: 0 },
    shots: Array.from({ length: weaponId === 'Bravo' ? 1 : 2 }, () => ({ x: 0, y: 0 })),
    weaponId,
  })),
})

test('the weapon shot last stands first, and those never used last, by name', async ({ page }, info) => {
  const path = info.outputPath('used.shotbook.json')
  const weapons = ['Alpha', 'Bravo', 'Zulu', 'Never B', 'Never A'].map((name) => ({ id: name, name }))
  const sessions = [shotWith('2026-12-13', 'Bravo', 'Zulu'), shotWith('2026-11-14', 'Alpha', 'Zulu')]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 6, weapons, sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('Never A')
  await page.goto('./#/library?kind=weapons')
  await expect(page.getByRole('list', { name: 'Yours' }).getByRole('listitem')).toHaveText([
    /^Zulu2\ssessions\s· 4\sshots\s· last 13\sDec\s2026$/,
    /^Bravo1\ssession\s· 1\sshot\s· last 13\sDec\s2026$/,
    /^Alpha1\ssession\s· 2\sshots\s· last 14\sNov\s2026$/,
    /^Never ANot used yet$/,
    /^Never BNot used yet$/,
  ])
})

test('a deleted weapon keeps the page of what was shot with it, and there is nothing to change on it', async ({
  page,
}, info) => {
  const path = info.outputPath('deleted.shotbook.json')
  const weapons = [{ id: 'gone', name: 'Old pistol', retired: true }]
  const velocities = { ...shotWith('2026-12-14', 'gone').groups[0], shots: [], velocities: [{ velocity: 300 }] }
  const sessions = [
    shotWith('2026-12-13', 'gone'),
    shotWith('2026-11-14', 'gone'),
    { id: 'v', date: '2026-12-14', groups: [velocities] },
  ]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 6, weapons, sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('Old pistol')
  await page.goto('./#/stats')
  await page.getByRole('list', { name: 'Weapons' }).getByRole('link', { name: 'Old pistol' }).click()
  const main = page.getByRole('main')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Old pistol')
  await expect(main).toContainText('Own weapon · Weapon deleted')
  // one with velocities alone is in neither
  await expect(main).toContainText(/Sessions2Shots4Last13\sDec\s2026/)
  await expect(main.getByRole('list', { name: 'Sessions' }).getByRole('listitem')).toHaveText([
    /^13 December 2026.*2\sshots$/,
    /^14 November 2026.*2\sshots$/,
  ])
  await expect(main.getByRole('table', { name: 'Old pistol' })).toContainText('Shots in all4')
  await expect(main.getByRole('button', { name: 'Edit weapon' })).toHaveCount(0)
  await expectAxe(page)
})

test('a weapon of the user with the id of a listed gun is picked as it is', async ({ page }, info) => {
  const path = info.outputPath('same-id.shotbook.json')
  const weapons = [{ id: 'walther-ssp', name: 'My old one' }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 6, weapons, sessions: [] }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('My old one')
  await startSession(page)
  await goToGroup(page)
  await openSetup(page)
  await field(page).click()
  const list = page.getByRole('dialog', { name: 'Weapon', exact: true })
  // both are there
  await list.getByRole('searchbox').fill('walther ssp')
  await expect(list.getByRole('listitem').first()).toContainText('Walther SSP')
  await list.getByRole('searchbox').fill('my old one')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await list.getByRole('searchbox').press('Enter')
  await expect(field(page)).toContainText('My old one')
  await expect(page.getByRole('dialog', { name: 'New weapon' })).toHaveCount(0)
})

test('a new click holds from today on, or from an answer to when, and only “Always” reaches the sessions before', async ({
  page,
}, info) => {
  await page.clock.setFixedTime('2026-12-27T18:00:00')
  // 20 mm to the left at 100 m: 2 clicks of 0.1 mrad, 4 of 0.05
  const shots = [-1, 0, 1, 0, 0, 0].map((x, i) => ({ x: -0.02 + x / 1e4, y: (i - 2.5) / 1e4 }))
  const sessionOn = (date: string) => ({
    id: date,
    date,
    groups: [{ id: 'g', name: '', aim: { x: 0, y: 0 }, distance: 100, cartridgeId: '308-win', weaponId: 'w', shots }],
  })
  const path = info.outputPath('click.shotbook.json')
  const weapons = [{ id: 'w', name: 'My rifle', click: 2e-4 }]
  const sessions = [sessionOn('2026-12-27'), sessionOn('2026-06-14')]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 10, weapons, sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('My rifle')

  const saysClicks = async (day: string, n: number) => {
    await page.goto(`./#/sessions/${day}/groups/g`)
    await expect(await openValues(page)).toContainText(`Move the hits: ${n} clicks right`)
  }
  const main = page.getByRole('main')
  const when = page.getByRole('dialog', { name: 'From when does this hold?' })
  const editClick = async (click: string) => {
    await page.goto('./#/library/weapons/w')
    await main.getByRole('button', { name: 'Edit weapon' }).click()
    const form = page.getByRole('dialog', { name: 'Edit weapon' })
    await form.getByRole('textbox', { name: '1 click', exact: true }).fill(click)
    await form.getByRole('button', { name: 'Save weapon' }).click()
    await expect(when).toBeVisible()
    await readQuestion(page)
  }
  const save = when.getByRole('button', { name: 'Save', exact: true })
  await editClick('0.1')
  await when.getByRole('button', { name: 'Always, I am only correcting it' }).click()
  await save.click()
  await expect(when).toHaveCount(0)
  await saysClicks('2026-06-14', 2)

  await editClick('0.05')
  await expect(when.getByRole('button', { name: 'From today' })).toHaveAttribute('aria-pressed', 'true')
  // it was shot today: the app cannot know which side of the change that is
  await expect(save).toBeDisabled()
  await expectAxe(page)
  await when.getByRole('button', { name: 'After the change' }).click()
  await save.click()
  const changes = main.getByRole('list', { name: 'Changes' }).getByRole('listitem')
  await expect(changes).toHaveText([/Another optic.*27\sDec\s2026.*0\.1[^→]*→\s0\.05/])
  await expectAxe(page)
  await saysClicks('2026-06-14', 2)
  await saysClicks('2026-12-27', 4)

  // the answer is changed, on the page that compares before and after
  await page.goto('./#/library/weapons/w')
  await changes.getByRole('link', { name: 'Another optic' }).click()
  await expect(main.getByRole('heading', { name: 'Another optic' })).toBeFocused()
  await expect(main).toContainText('1 before and 1 after can be compared.')
  await expectAxe(page)
  await main.getByRole('button', { name: 'Edit change' }).click()
  const sheet = page.getByRole('dialog', { name: 'Edit change' })
  await readQuestion(page)
  await expectAxe(page)
  await sheet.getByRole('button', { name: 'Before the change' }).click()
  await sheet.getByRole('button', { name: 'Save change' }).click()
  await expect(sheet).toHaveCount(0)
  await saysClicks('2026-12-27', 2)

  // deleted, what held before holds again; Undo brings it back
  await page.goto('./#/library/weapons/w')
  await changes.getByRole('link', { name: 'Another optic' }).click()
  await main.getByRole('button', { name: 'Edit change' }).click()
  await readQuestion(page)
  await sheet.getByRole('button', { name: 'Delete', exact: true }).click()
  const question = page.getByRole('dialog', { name: 'Delete this change?' })
  await expect(question).toContainText(/Then this holds again:.*0\.1/)
  await readQuestion(page)
  await question.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(main).toContainText('Enter it and you will later see before and after.')
  await expect(page).toHaveURL(/weapons\/w$/)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(changes).toHaveCount(1)
})

test('another optic never keeps the click of the old one unsaid, and a change that says nothing is not stored', async ({
  page,
}, info) => {
  await page.clock.setFixedTime('2026-12-27T18:00:00')
  const path = info.outputPath('optic.shotbook.json')
  const weapons = [{ id: 'w', name: 'My rifle', optic: 'My sight', click: 1e-4, triggerPull: 0.9 }]
  const shot = { id: 'g', name: '', aim: { x: 0, y: 0 }, weaponId: 'w', shots: [] }
  const sessions = [{ id: 's', date: '2026-06-14', groups: [shot] }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 10, weapons, sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('My rifle')
  const stored = async () => JSON.parse(await storedText(page)).weapons[0]

  await page.goto('./#/library/weapons/w')
  const main = page.getByRole('main')
  const add = main.getByRole('button', { name: 'Enter a change' })
  await add.click()
  const sheet = page.getByRole('dialog', { name: 'Enter a change' })
  const after = sheet.getByRole('group', { name: 'After' })
  const optic = after.getByRole('combobox', { name: 'Optic' })
  const click = after.getByRole('textbox', { name: '1 click', exact: true })
  await readQuestion(page)
  await sheet.getByRole('button', { name: 'Save change' }).click()
  await expect(sheet.getByRole('alert')).toContainText('Nothing was saved.')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(add).toBeFocused()
  expect(await stored()).toEqual(weapons[0])

  await add.click()
  await readQuestion(page)
  await optic.fill('A sight of no list')
  await expect(sheet).toContainText(/1 click: 0\.1\smrad \(stays\)/)
  await optic.fill('Vortex Viper PST')
  await page.getByRole('listbox').getByRole('option', { name: /MOA/ }).first().click()
  const question = page.getByRole('dialog', { name: /^Replace/ })
  await expect(question).toBeVisible()
  await expect(click).toHaveValue('0.1')
  await readQuestion(page)
  await question.getByRole('button', { name: 'Replace', exact: true }).click()
  await expect(click).not.toHaveValue('0.1')
  await expect(sheet).not.toContainText('(stays)')
  await sheet.getByRole('button', { name: 'Save change' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(add).toBeFocused()
  await expect.poll(async () => (await stored()).click).toBeGreaterThan(5e-5)
  expect((await stored()).click).not.toBe(1e-4)
  expect((await stored()).changes).toMatchObject([{ was: { optic: 'My sight', click: 1e-4 } }])

  // in the form of the weapon the question says it
  await main.getByRole('button', { name: 'Edit weapon' }).click()
  const form = page.getByRole('dialog', { name: 'Edit weapon' })
  await form.getByRole('combobox', { name: 'Optic' }).fill('A sight of no list')
  await form.getByRole('button', { name: 'Save weapon' }).click()
  await expect(page.getByRole('dialog', { name: 'From when does this hold?' })).toContainText(/1 click: .*\(stays\)/)
})

test('the way back to the session stays through the changes of its weapon, also after one is deleted', async ({
  page,
}, info) => {
  const path = info.outputPath('changes.shotbook.json')
  const changes = ['2026-11-01', '2026-12-01'].map((date) => ({
    id: date,
    date,
    parts: ['other'],
    note: date,
    was: {},
  }))
  const weapons = [{ id: 'w', name: 'My rifle', changes }]
  const shot = { id: 'g', name: '', aim: { x: 0, y: 0 }, weaponId: 'w', shots: [{ x: 0, y: 0 }] }
  const sessions = [{ id: 's', name: 'Winter match', date: '2026-06-14', groups: [shot, { ...shot, id: 'h' }] }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 10, weapons, sessions }))
  await start(page)
  await openFile(page, path)
  const main = page.getByRole('main')
  await main.getByRole('link', { name: /Winter match/ }).click()
  await main.getByRole('table', { name: 'Shot with' }).getByRole('link', { name: 'My rifle' }).click()
  const back = main.locator('.back-line').getByRole('link')
  const rows = main.getByRole('list', { name: 'Changes' }).getByRole('link')
  await expect(back).toHaveText('Winter match')
  const open = async () => {
    await rows.first().click()
    await expect(page).toHaveURL(/changes/)
    // on a wide screen the weapon stays beside it
    await expect(back).toHaveText(info.project.name === 'phone' ? 'My rifle' : 'Winter match')
  }
  await open()
  if (info.project.name === 'phone') {
    await back.click()
    await expect(back).toHaveText('Winter match')
    await open()
  }
  await main.getByRole('button', { name: 'Edit change' }).click()
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Edit change' })
  await sheet.getByRole('button', { name: 'Delete', exact: true }).click()
  await readQuestion(page)
  const question = page.getByRole('dialog', { name: 'Delete this change?' })
  await question.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page).not.toHaveURL(/changes/)
  await expect(rows).toHaveCount(1)
  await expect(back).toHaveText('Winter match')
})
