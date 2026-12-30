/** Ammunition of the user's own: made where it is chosen, changed once it was shot, and passed on without its load. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, test } from '@playwright/test'
import {
  closeDetails,
  closeSetup,
  goToGroup,
  openDetails,
  openFile,
  openSetup,
  readQuestion,
  sessionAction,
  start,
  startSession,
  storedText,
} from './app.ts'
import { expectAxe } from './one-session.ts'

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
  await page.getByRole('searchbox').fill('My club mix')
  // nothing found: the name is offered, once
  await expect(page.getByRole('button', { name: 'New ammunition' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Create “My club mix”' }).click()
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('My club mix')
  await page.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(field(page)).toContainText('My club mix')
  await expect(field(page)).toBeFocused()
  await expect.poll(stored).toEqual({ version: 8, ammunition: ['My club mix'] })
  await closeSetup(page)

  await page.getByRole('button', { name: /^Undo/ }).first().click()
  await expect.poll(stored).toEqual({ version: 5 })
  await page.getByRole('button', { name: /^Redo/ }).first().click()
  await expect.poll(stored).toEqual({ version: 8, ammunition: ['My club mix'] })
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
  const own = { id: 'm', name: 'Test load', kind: 'load', load: { charge: 43 * 6.479891e-5 } }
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
  // closing and the button take the value that is shown, also after a look at the other field
  await row.click()
  await what.selectOption('Overall length')
  await length.fill('72')
  await what.selectOption('Powder charge')
  await readQuestion(page)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(row).toContainText('42.3 gr')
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
  // nor is what reads as in the ammunition, in either unit; anything else is kept, however near
  for (const [unit, typed, shown] of [
    ['gr', '43.001', '43.001 gr'],
    ['gr', '43', 'As in the ammunition'],
    ['g', '2.787', '2.787 g'],
    ['g', '2.7864', 'As in the ammunition'],
  ] as const) {
    await row.click()
    await sheet.getByRole('combobox', { name: /unit/i }).selectOption(unit)
    await sheet.getByRole('textbox', { name: 'Powder charge' }).fill(typed)
    await readQuestion(page)
    await sheet.getByRole('button', { name: 'Set' }).click()
    await expect(sheet).toHaveCount(0)
    await expect(row).toContainText(shown)
  }
  await expect.poll(() => storedText(page)).not.toContain('loadChange')
})

test('factory ammunition of the list is referred to: the same one in two groups is one, and none of the own', async ({
  page,
}, info) => {
  const groups = ['g', 'h'].map((id) => ({
    id,
    name: id,
    aim: { x: 0, y: 0 },
    shots: [{ x: 0, y: 0 }],
    cartridgeId: '9-mm-luger',
  }))
  const path = info.outputPath('listed.shotbook.json')
  const sessions = [{ id: 's', date: '2026-11-14', place: 'Range', groups }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 8, sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('2026-11-14')
  const list = page.getByRole('dialog', { name: 'Ammunition', exact: true })
  for (const id of ['g', 'h']) {
    await goToGroupOf(page, id)
    await openSetup(page)
    await field(page).click()
    await list.getByRole('searchbox').fill('124 GECO hexa-gon 9mm')
    await expect(list.getByRole('listitem').first()).toContainText('GECO Hexagon')
    await list.getByRole('searchbox').press('Enter')
    // no form, and the same press does not open the list again
    await expect(page.getByRole('dialog', { name: 'New ammunition' })).toHaveCount(0)
    await expect(field(page)).toContainText('GECO Hexagon')
    await expect(field(page)).toBeFocused()
    await closeSetup(page)
  }
  const id = 'list:geco-hexagon-pistol-9-mm-luger-8035mg-jhp'
  const stored = async () => JSON.parse(await storedText(page))
  await expect.poll(async () => (await stored()).sessions[0].groups[1].ammunitionId).toBe(id)
  expect((await stored()).sessions[0].groups[0].ammunitionId).toBe(id)
  expect((await stored()).ammunition).toEqual([
    {
      id,
      name: 'GECO Hexagon',
      kind: 'factory',
      cartridgeId: '9-mm-luger',
      bullet: 'JHP',
      bulletWeight: expect.closeTo(124 * 6.479891e-5, 12),
      retired: true,
    },
  ])

  // its page is found in the Library, has both groups, and makes an own one that leaves them as they are
  await page.goto('./#/library?kind=ammunition')
  const yours = page.getByRole('list', { name: 'Yours' }).getByRole('listitem')
  await expect(yours).toHaveText(/^GECO Hexagon.*1\ssession\s· 2\sshots\s· last 14\sNov\s2026$/)
  await page.getByRole('textbox', { name: /Ammunition/ }).fill('geco hexagon 124 9mm')
  await page.getByRole('link', { name: 'GECO Hexagon' }).first().click()
  const main = page.getByRole('main')
  // with what its row says
  await expect(main).toContainText(/Factory ammunition · 9\smm\sLuger.*Sessions1Shots2Last14\sNov\s2026/)
  await expect(main.getByRole('table', { name: 'GECO Hexagon' })).toContainText('MakerGECO')
  await expect(main.getByRole('table', { name: 'GECO Hexagon' })).toContainText('Shots in all2')
  await expect(main.getByRole('link', { name: /14 November 2026|Range/ })).toBeVisible()
  await expect(main.getByRole('button', { name: 'Edit ammunition' })).toHaveCount(0)
  await main.getByRole('button', { name: 'Make my own from it' }).click()
  await readQuestion(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('My lot')
  await page.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My lot')
  await expect.poll(async () => (await stored()).ammunition.length).toBe(2)
  expect((await stored()).sessions[0].groups[0].ammunitionId).toBe(id)
  await page.goto('./#/library?kind=ammunition')
  await expect(yours).toHaveText([/^GECO Hexagon/, /^My lot.*Not used yet$/])

  // one like it in all is told from it, and the picker finds it by its values too, before that of the list
  await page.goto(`./#/library/ammunition/${id}`)
  await main.getByRole('button', { name: 'Make my own from it' }).click()
  await readQuestion(page)
  await page.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(main.getByRole('button', { name: 'Edit ammunition' })).toBeVisible()
  await goToGroupOf(page, 'g')
  await openSetup(page)
  await field(page).click()
  await list.getByRole('searchbox').fill('hexagon 124 9mm')
  await expect(list.getByRole('listitem')).toHaveText([/^GECO Hexagon.*JHP\s· Yours/, /^GECO Hexagon.*JHP(?!.*Yours)/])
})

test('one of the list that is gone from it, or whose list did not load, reads by what the file says', async ({
  page,
}, info) => {
  const own = { id: 'list:gone', name: 'Old match', kind: 'factory', bullet: 'HP', retired: true }
  const mine = { id: 'm', name: 'My match', kind: 'factory', lot: '5' }
  const group = { aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0 }], ammunitionId: own.id }
  const { ammunitionId: _, ...open } = group
  const groups = [...['g', 'h'].map((id) => ({ ...group, id, name: id })), { ...open, id: 'i', name: 'i' }]
  const path = info.outputPath('gone.shotbook.json')
  const sessions = [{ id: 's', date: '2026-11-14', groups }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 8, ammunition: [own, mine], sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('Old match')
  await page.goto('./#/library/ammunition/list:gone')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Old match')
  await expect(page.getByRole('table', { name: 'Old match' })).toContainText('BulletHP')

  // its lot is noted in the group, offered in the next one, and goes and comes back with it
  const stored = async () => JSON.parse(await storedText(page))
  const lot = page.getByRole('combobox', { name: 'Lot' })
  await goToGroupOf(page, 'g')
  await openSetup(page)
  await lot.fill('L7')
  await expect.poll(async () => (await stored()).version).toBe(9)
  await closeSetup(page)
  // the others have none: it is said of this group alone
  await page.goto('./#/sessions/s')
  await expect(page.getByRole('main')).toContainText('Old match (Lot L7)')
  await expect(page.getByRole('button', { name: /^For all groups/ })).not.toContainText('L7')
  await goToGroupOf(page, 'h')
  await openSetup(page)
  await lot.click()
  await page.getByRole('option', { name: 'L7' }).click()
  await expect(lot).toHaveValue('L7')
  await expectAxe(page)
  await field(page).click()
  await page.getByRole('listitem').filter({ hasText: 'My match' }).getByRole('button').click()
  await expect(field(page)).toContainText('My match')
  await expect(lot).toHaveCount(0)
  await closeSetup(page)
  await expect.poll(async () => (await stored()).sessions[0].groups[1].lot).toBeUndefined()
  await page.getByRole('button', { name: /^Undo/ }).first().click()
  await expect(page.getByRole('main')).toContainText(/Old match \(Lot L7\)/)
  await expect.poll(async () => (await stored()).sessions[0].groups[1].lot).toBe('L7')
  await goToGroupOf(page, 'i')
  await expect(page.getByRole('main')).toContainText(/Old match \(Lot L7\)/)
  await openSetup(page)
  await page.getByRole('button', { name: 'Confirm Ammunition: Old match' }).click()
  await expect(lot).toHaveValue('L7')
  await page.goto('./#/library/ammunition/list:gone')
  await expect(page.getByRole('table', { name: 'Old match' })).toContainText('LotL7')
})

test('an own one is copied from the list, that of the cartridge first, and no entry is replaced unasked', async ({
  page,
}) => {
  await start(page)
  await startSession(page)
  await goToGroup(page)
  await openSetup(page)
  await chooseCartridge(page.getByRole('group', { name: 'Setup' }), '9 mm luger')
  await field(page).click()
  const list = page.getByRole('dialog', { name: 'Ammunition', exact: true })
  await expect(list.getByRole('region', { name: 'Fits 9 mm Luger' })).toBeVisible()
  // in view however long the list is
  await expect(list.getByRole('button', { name: 'New ammunition' })).toBeInViewport()
  await list.getByRole('searchbox').fill('geco')
  await expect(list.getByRole('listitem').first()).toContainText('9 mm Luger')
  await list.getByRole('searchbox').fill('')
  await list.getByRole('button', { name: 'New ammunition' }).click()
  const form = page.getByRole('dialog', { name: 'New ammunition' })
  const name = form.getByRole('textbox', { name: 'Name' })
  const weight = form.getByRole('textbox', { name: 'Bullet weight' })
  // what came from the list goes for the next choice, what was typed stays unless the user says so
  const choose = async (query: string) => {
    // the sheet drops a tap while it still comes in
    await readQuestion(page)
    await form.getByRole('button', { name: 'Choose from the list' }).click()
    const factory = page.getByRole('dialog', { name: 'Factory ammunition' })
    await readQuestion(page)
    await factory.getByRole('searchbox').fill(query)
    await factory.getByRole('listitem').first().getByRole('button').click()
  }
  await choose('124 GECO hexa-gon 9mm')
  await expect(name).toHaveValue('GECO Hexagon')
  await expect(form.getByRole('button', { name: /^Cartridge/ })).toContainText('9 mm Luger')
  await expect(form.getByRole('textbox', { name: 'Bullet', exact: true })).toHaveValue('JHP')
  await expect(weight).toHaveValue('124')
  await choose('eley tenex pistol')
  await expect(name).toHaveValue('ELEY Tenex Pistol')
  await expect(weight).toHaveValue('40')
  await expect(form.getByRole('textbox', { name: 'Bullet', exact: true })).toHaveValue('')
  await name.fill('My club')
  await choose('geco hexagon 124')
  const question = page.getByRole('dialog', { name: 'Replace what you entered?' })
  await readQuestion(page)
  await question.getByRole('button', { name: 'Keep mine' }).click()
  await expect(weight).toHaveValue('124')
  await expect(name).toHaveValue('My club')
  // for the kind pellets only those
  const lookFor = async (kind: string, query: string) => {
    await readQuestion(page)
    await form.getByRole('button', { name: 'Choose from the list' }).click()
    const offered = page.getByRole('dialog', { name: kind })
    await offered.getByRole('searchbox').fill(query)
    return offered
  }
  const kind = form.getByRole('combobox', { name: 'Kind' })
  await kind.selectOption('Air gun pellets')
  const pellets = await lookFor('Air gun pellets', 'geco hexagon')
  await expect(pellets.getByRole('status')).toHaveText('Nothing found')
  await pellets.getByRole('searchbox').fill('rws r10 match')
  await expect(pellets.getByRole('listitem').first()).toContainText('RWS R10')
  await page.keyboard.press('Escape')
  await kind.selectOption('Factory ammunition')
  await form.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(field(page)).toContainText('My club')
  const { ammunition } = JSON.parse(await storedText(page))
  expect(ammunition).toEqual([
    {
      id: expect.any(String),
      name: 'My club',
      kind: 'factory',
      cartridgeId: '9-mm-luger',
      bullet: 'JHP',
      bulletWeight: expect.closeTo(124 * 6.479891e-5, 12),
    },
  ])
})

test('for all groups the list starts with what fits the cartridge shown, and has the rest last', async ({
  page,
}, info) => {
  const load = { kind: 'load', cartridgeId: '308-win' }
  const ammunition = [
    { ...load, id: 'rifle', name: 'rifle' },
    { id: 'unsaid', name: 'unsaid', kind: 'load' },
    { ...load, id: 'unused', name: 'unused rifle' },
    { ...load, id: 'pistol', name: 'pistol', cartridgeId: '9-mm-luger' },
  ]
  const groups = ['unsaid', 'unsaid', 'rifle'].map((ammunitionId, i) => ({
    ammunitionId,
    id: String(i),
    name: String(i),
    aim: { x: 0, y: 0 },
    shots: [],
    cartridgeId: '9-mm-luger',
  }))
  // the next group would get the cartridge of the last one
  const sessions = [{ id: 's', date: '2026-11-14', cartridgeId: '308-win', groups }]
  const path = info.outputPath('shared.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 8, ammunition, sessions }))
  await start(page)
  await openFile(page, path)
  await expect.poll(() => storedText(page)).toContain('2026-11-14')
  await page.goto('./#/sessions/s')
  await openDetails(page, 'shared')
  await expect(page.getByRole('group', { name: 'Setup' })).toContainText('9 mm Luger')
  await field(page).click()
  const list = page.getByRole('dialog', { name: 'Ammunition', exact: true })
  await expect(list.getByRole('region', { name: /^Fits/ })).toHaveAccessibleName('Fits 9 mm Luger')
  const rows = (name: string) => list.getByRole('region', { name, exact: true }).getByRole('listitem')
  await expect(rows('Recent')).toHaveText([/^unsaid/])
  await expect(rows('My ammunition')).toHaveText([/^pistol/])
  await expect(rows('Other cartridges')).toHaveText([/^rifle/, /^unused rifle/])
  await page.keyboard.press('Escape')
  await closeDetails(page)

  // the one chosen is on top, though it is for another cartridge
  await goToGroupOf(page, '2')
  await openSetup(page)
  await field(page).click()
  await expect(rows('Recent')).toHaveText([/^rifle/, /^unsaid/])
  await expect(rows('Other cartridges')).toHaveText([/^unused rifle/])
})

test('a new entry finds pellets before a kind is chosen, and takes the kind of the pick', async ({ page }) => {
  await start(page)
  await page.goto('./#/library?kind=ammunition')
  await page.getByRole('button', { name: 'New ammunition' }).click()
  const form = page.getByRole('dialog', { name: 'New ammunition' })
  await readQuestion(page)
  await form.getByRole('button', { name: 'Choose from the list' }).click()
  await page.getByRole('searchbox').fill('rws r10 match')
  await expect(page.getByRole('dialog').last().getByRole('listitem').first()).toContainText('RWS R10 Match')
  await page.getByRole('searchbox').press('Enter')
  await expect(form.getByRole('combobox', { name: 'Kind' })).toHaveValue('pellet')
  await expect(form.getByRole('textbox', { name: 'Name' })).toHaveValue('RWS R10 Match')
})

test('an own load suggests bullets and powders while typing, and takes any other name', async ({ page }) => {
  await start(page)
  await page.goto('./#/library?kind=ammunition')
  await page.getByRole('button', { name: 'New ammunition' }).click()
  const form = page.getByRole('dialog', { name: 'New ammunition' })
  await form.getByRole('textbox', { name: 'Name' }).fill('Match')
  await form.getByRole('combobox', { name: 'Kind' }).selectOption('Own load')
  await chooseCartridge(form, '308 win')
  const suggested = page.getByRole('listbox').getByRole('option').first()
  const bullet = form.getByRole('combobox', { name: 'Bullet', exact: true })
  await bullet.fill('matchking')
  // of its calibre first
  await expect(suggested).toContainText('0.308 in')
  // on a phone suggestions placed on the page would widen it, and all of the app with it
  expect(await page.evaluate(() => innerWidth)).toBe(page.viewportSize()?.width)
  await bullet.fill('matchking 168')
  await suggested.click()
  await expect(bullet).toHaveValue('Sierra HPBT MatchKing (SMK)')
  const weight = form.getByRole('textbox', { name: 'Bullet weight' })
  const fold = form.getByRole('button', { name: /^More about the bullet/ })
  await expect(fold).toContainText(/168\sgr · 0\.308\sin/)
  await fold.click()
  await expect(weight).toHaveValue('168')
  // the weight of the list goes with its bullet, one typed stays
  await bullet.fill('Sierra HPBT MatchKing (SMK) II')
  await expect(bullet).toHaveValue('Sierra HPBT MatchKing (SMK) II')
  await expect(weight).toHaveValue('')
  await weight.fill('168')
  await bullet.fill('My own bullet')
  await expect(weight).toHaveValue('168')
  // also one the list says too, picked after it or before
  await bullet.fill('matchking 168')
  await suggested.click()
  await bullet.pressSequentially(' II')
  await expect(weight).toHaveValue('168')
  await weight.fill('')
  await bullet.fill('matchking 168')
  await suggested.click()
  await expect(weight).toHaveValue('168')
  // the same text again would be no typing
  await weight.fill('16')
  await weight.fill('168')
  await bullet.fill('My own bullet')
  await expect(weight).toHaveValue('168')
  const powder = form.getByRole('combobox', { name: 'Powder', exact: true })
  await powder.fill('n140')
  await expect(suggested).toContainText('Vihtavuori N140')
  await powder.fill('My own powder')
  await powder.press('Enter')
  await expect(page.getByRole('main')).toContainText('My own powder')
  await expect(page.getByRole('main')).toContainText('Bullet weight168 gr')
})

test.describe('before the lists are on the device', () => {
  // its worker would load them past the page
  test.use({ serviceWorkers: 'block' })
  test('without the list ammunition is still typed by hand', async ({ page }) => {
    const lists = /assets\/(ammunition-\w+|bullets)-[\w-]+\.js/
    await page.route(lists, (route) =>
      route.request().url().includes('ammunition-text') ? route.continue() : route.abort(),
    )
    await start(page)
    await startSession(page)
    await goToGroup(page)
    await openSetup(page)
    await field(page).click()
    await expect(page.getByText('The list could not be loaded.')).toBeVisible()
    await page.getByRole('searchbox').fill('Club match')
    await page.getByRole('button', { name: 'Create “Club match”' }).click()
    const form = page.getByRole('dialog', { name: 'New ammunition' })
    await form.getByRole('combobox', { name: 'Kind' }).selectOption('Own load')
    await form.getByRole('combobox', { name: 'Bullet', exact: true }).fill('My own bullet')
    await expect(form.getByRole('status').filter({ hasText: 'The list could not be loaded.' })).toBeVisible()
    await form.getByRole('button', { name: 'Save ammunition' }).click()
    await expect(field(page)).toContainText('Club match')
    // the next look tries again
    await page.unroute(lists)
    await field(page).click()
    await page.getByRole('searchbox').fill('geco hexagon')
    await expect(page.getByRole('dialog').getByRole('listitem').first()).toContainText('GECO Hexagon')
  })
})

async function chooseCartridge(within: Locator, query: string): Promise<void> {
  await within.getByRole('button', { name: /^Cartridge/ }).click()
  const list = within.page().getByRole('dialog', { name: 'Cartridge' })
  await list.getByRole('searchbox').fill(query)
  // the sheet drops a tap while it still comes in
  await list.getByRole('searchbox').press('Enter')
  await expect(list).toHaveCount(0)
}

async function goToGroupOf(page: Page, id: string): Promise<void> {
  await page.goto(`./#/sessions/s/groups/${id}`)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

test('loaded again a load stays one entry with two lots, and what was shot with the first keeps it', async ({
  page,
}) => {
  const stored = async () => JSON.parse(await storedText(page))
  const shootWithMatch = async () => {
    await page.goto('./#/')
    await startSession(page)
    await goToGroup(page)
    await openSetup(page)
    await field(page).click()
    await page.getByRole('listitem').filter({ hasText: 'Match' }).getByRole('button').first().click()
    await expect(field(page)).toContainText('Match')
  }
  const lot = page.getByRole('combobox', { name: 'Lot' })
  await page.clock.setFixedTime('2026-06-02T10:00:00')
  await start(page)
  await page.goto('./#/library?kind=ammunition')
  await page.getByRole('button', { name: 'New ammunition' }).click()
  const form = page.getByRole('dialog', { name: 'New ammunition' })
  await form.getByRole('textbox', { name: 'Name' }).fill('Match')
  await form.getByRole('combobox', { name: 'Kind' }).selectOption('Own load')
  await form.getByRole('combobox', { name: 'Powder', exact: true }).fill('My powder')
  await form.getByRole('button', { name: /^This lot/ }).click()
  await form.getByRole('textbox', { name: 'Name of the lot' }).fill('Summer')
  await form.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Match')
  const own = page.url()
  await shootWithMatch()
  await expect(lot).toHaveValue('Summer')
  await closeSetup(page)
  await expect.poll(async () => (await stored()).sessions?.length).toBe(1)
  const [first] = (await stored()).sessions

  await page.clock.setFixedTime('2026-12-27T10:00:00')
  await page.goto(own)
  await page.getByRole('button', { name: 'New lot' }).click()
  const sheet = page.getByRole('dialog', { name: 'New lot' })
  await expect(sheet.getByRole('textbox', { name: 'Name of the lot' })).toHaveValue(/27 Dec/)
  await sheet.getByRole('textbox', { name: 'Name of the lot' }).fill('summer ')
  await expect(sheet).toContainText('This lot exists already.')
  await sheet.getByRole('textbox', { name: 'Name of the lot' }).fill('December')
  await sheet.getByRole('textbox', { name: 'Number' }).fill('100')
  await sheet.getByRole('button', { name: 'Save lot' }).click()
  await expect(page.getByRole('list', { name: 'Lots' }).getByRole('listitem')).toHaveText([
    /^December.*100\sloaded/,
    /^Summer/,
  ])
  await expectAxe(page)
  // its form has no lots to change, and keeps them
  await page.getByRole('button', { name: 'Edit ammunition' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit ammunition' })
  await expect(edit.getByRole('combobox', { name: 'Kind' })).toBeDisabled()
  await edit.getByRole('button', { name: 'Save ammunition' }).click()
  await expect(edit).toHaveCount(0)
  await shootWithMatch()
  await expect(lot).toHaveValue('December')
  await closeSetup(page)
  await expect.poll(async () => (await stored()).sessions?.length).toBe(2)
  const { ammunition, sessions, version } = await stored()
  expect(version).toBe(10)
  expect(ammunition).toEqual([
    {
      id: expect.any(String),
      name: 'Match',
      kind: 'load',
      load: { powder: 'My powder' },
      batches: [
        { lot: 'Summer', loadedOn: '2026-06-02' },
        { lot: 'December', loadedOn: '2026-12-27', loaded: 100 },
      ],
    },
  ])
  expect(sessions).toContainEqual(first)
})

test('the lot of a new load is stored once its fold was opened, and not before', async ({ page }) => {
  await page.clock.setFixedTime('2026-06-02T10:00:00')
  await start(page)
  const add = async (name: string, looks: boolean) => {
    await page.goto('./#/library?kind=ammunition')
    await page.getByRole('button', { name: 'New ammunition' }).click()
    const form = page.getByRole('dialog', { name: 'New ammunition' })
    await form.getByRole('textbox', { name: 'Name' }).fill(name)
    await form.getByRole('combobox', { name: 'Kind' }).selectOption('Own load')
    const fold = form.getByRole('button', { name: /^This lot/ })
    if (looks) {
      await fold.click()
      const lot = await form.getByRole('textbox', { name: 'Name of the lot' }).inputValue()
      await fold.click()
      await expect(fold).toContainText(lot)
    }
    await form.getByRole('button', { name: 'Save ammunition' }).click()
    await expect(form).toHaveCount(0)
  }
  await add('Seen', true)
  await add('Not seen', false)
  await expect
    .poll(async () => JSON.parse(await storedText(page)).ammunition)
    .toMatchObject([
      { name: 'Seen', batches: [{ lot: expect.stringContaining('2026'), loadedOn: '2026-06-02' }] },
      { name: 'Not seen' },
    ])
  expect(JSON.parse(await storedText(page)).ammunition[1]).not.toHaveProperty('batches')

  // the row of a lot that gets another name is a new one: the focus goes on beside it
  await page.goto('./#/library?kind=ammunition')
  await page.getByRole('link', { name: 'Seen', exact: true }).click()
  await page.getByRole('list', { name: 'Lots' }).getByRole('button').click()
  await page.getByRole('textbox', { name: 'Name of the lot' }).fill('Summer')
  await page.getByRole('button', { name: 'Save lot' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'New lot' })).toBeFocused()
})
