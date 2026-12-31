/** The discipline of a session, as all its targets together say. */
import { expect, type Locator, type Page, test } from '@playwright/test'
import { closeDetails, closeSetup, goTo, openDetails, openSetup, readQuestion, saveFile } from './app.ts'
import { expectAxe, group, openSession } from './one-session.ts'
import { addMarked, answerAll, pick as pickPhoto, searched } from './photo-screen.ts'
import { lightCentrePhoto } from './photos.ts'

const cartridgeId = '38-special'
const precision = [1, 2, 3, 4].map((n) => group(n, 25, { faceId: 'issf-25m-precision-50m-pistol', cartridgeId }))
const rapid = [5, 6].map((n) => group(n, 25, { faceId: 'issf-25m-rapid-fire-pistol', cartridgeId }))
/** The first of the disciplines with rings, below the tests without. */
const firstOf = (sheet: Locator) => sheet.getByRole('region').nth(1)
const discipline = (page: Page) => page.getByRole('button', { name: /^Discipline / })
/** A key is lost on the button while the catalogue loads. */
async function openPicker(page: Page) {
  await expect(discipline(page)).toBeEnabled()
  await discipline(page).press('Enter')
}

test('four precision and two rapid fire targets suggest their discipline, which counts once it is confirmed', async ({
  page,
}, info) => {
  const last = { id: 'last', date: '2026-12-20', groups: [group(1, 25, { disciplineId: 'dsb-25m-grosskaliber-38' })] }
  await openSession(page, info, [...precision, ...rapid], { before: [last] })
  await expect(discipline(page)).toHaveText('Discipline Großkaliberpistole .38 Goes with all targets, not set yet')
  await expect(page.getByText('30 of 40 shots')).toHaveCount(0)
  await expectAxe(page)
  await page.getByRole('button', { name: /^Confirm Discipline/ }).press('Enter')
  await expect(discipline(page)).toHaveText('Discipline Großkaliberpistole .38')
  await expect(page.getByText('30 of 40 shots')).toBeVisible()

  // one Undo for all that is changed in the sheet, from when it closes
  const shared = page.getByRole('button', { name: /^For all groups / })
  const before = await shared.textContent()
  const score = page.getByRole('region', { name: 'Score' })
  const scoreBefore = await score.textContent()
  await openDetails(page, 'shared')
  await page.getByRole('button', { name: /^Distance / }).click()
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Distance' }).getByRole('button', { name: '50 m', exact: true }).click()
  await page.getByRole('button', { name: /^Cartridge / }).click()
  await page.getByRole('searchbox', { name: 'Search cartridge' }).fill('45 auto')
  await page.getByRole('searchbox', { name: 'Search cartridge' }).press('Enter')
  await expect(page.getByRole('button', { name: /^Cartridge 45 Auto/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0)
  await closeDetails(page)
  await expect(shared).toHaveText(/45\sAuto\s· 50\sm/)
  await expect(score).not.toHaveText(scoreBefore ?? '')
  await expect(page.getByText(/Score counted again: \d+ → \d+\.$/)).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(shared).toHaveText(before ?? '')
  await expect(score).toHaveText(scoreBefore ?? '')
})

test('a target with its own cartridge keeps it when the one for all is set, cleared and set again in one visit', async ({
  page,
}, info) => {
  const own = group(3, 25, { cartridgeId: '45-auto' })
  await openSession(page, info, [group(1, 25, { cartridgeId }), group(2, 25, { cartridgeId }), own])
  const shared = page.getByRole('button', { name: /^For all groups / })
  // not all have it: each says its own
  await expect(shared).toHaveText(/^For all groups 25\sm/)
  const targets = page.getByRole('region', { name: 'Groups' })
  await expect(targets).toHaveText(/Group\s1.*38\sSpecial.*Group\s2.*38\sSpecial.*Group\s3.*45\sAuto/)
  await openDetails(page, 'shared')
  const cartridge = page.getByRole('button', { name: /^Cartridge / })
  // the field has what another one replaces
  await expect(cartridge).toHaveText(/38\sSpecial/)
  const pick = async (query: string) => {
    await cartridge.click()
    await page.getByRole('searchbox', { name: 'Search cartridge' }).fill(query)
    await page.getByRole('searchbox', { name: 'Search cartridge' }).press('Enter')
  }
  await pick('357 magnum')
  await expect(cartridge).toHaveText(/357\sMagnum/)
  await cartridge.click()
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Cartridge' }).getByRole('button', { name: 'Remove choice' }).click()
  await expect(cartridge).not.toHaveText(/357\sMagnum/)
  await pick('44 rem mag')
  await expect(cartridge).toHaveText(/44\sRem/)
  await closeDetails(page)
  await expect(page.getByRole('region', { name: 'Groups' })).toHaveText(/44\sRem.*44\sRem.*Group\s3.*45\sAuto/)
})

test('a target that goes with no discipline of the others is named, and the list starts with those of the others', async ({
  page,
}, info) => {
  await openSession(page, info, [...precision, group(5, 25, { faceId: 'issf-50m-rifle', cartridgeId })])
  await expect(discipline(page)).toHaveText(/Choose Not with: Group 5$/)
  await discipline(page).press('Enter')
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  await expect(firstOf(sheet)).toHaveAccessibleName(/Go with all targets but Group 5: \d+/)
  await expectAxe(page)
  await firstOf(sheet).getByRole('listitem').first().getByRole('button').first().press('Enter')
  await expect(discipline(page)).not.toHaveText(/targets/)
  await expect(discipline(page)).toBeFocused()
})

test('the only discipline of a target is not named when it is of a federation the user has not shot by', async ({
  page,
}, info) => {
  const target = { faceId: 'ssz-10m-rifle-youth-8-55' }
  // its face alone does not make the federation the user's
  const last = { id: 'last', date: '2026-12-20', groups: [group(1, 10, target)] }
  await openSession(page, info, [group(1, 10, target), group(2, 10, target)], { before: [last] })
  const choice = page.getByRole('region', { name: 'Discipline' })
  await expect(choice.getByRole('button')).toHaveText([/SLAVIA/, 'Other'])
  await choice.getByRole('button').first().press('Enter')
  await expect(page.getByRole('region', { name: 'Score' })).toContainText(/SLAVIA/)
  await expect(choice).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('who has shot a discipline takes another with one tap, or the class of a programme from its list', async ({
  page,
}, info) => {
  const last = { id: 'last', date: '2026-12-20', groups: [group(1, 50, { disciplineId: 'bds-1201' })] }
  await openSession(page, info, precision, { before: [last] })
  const choice = page.getByRole('region', { name: 'Discipline' })
  await expect(choice.getByRole('button')).toHaveText([
    /\s·\s2\sclasses$/,
    /\s·\s2\sclasses$/,
    /^Präzision\s·\s2\sclasses$/,
    'Other',
  ])
  await expect(discipline(page)).toHaveCount(0)
  await expectAxe(page)
  await choice.getByRole('button', { name: /^Präzision/ }).press('Enter')
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  const classes = sheet.getByRole('region').first().getByRole('listitem')
  await expect(classes).toHaveCount(2)
  await expectAxe(page)
  await classes.nth(1).getByRole('button').first().press('Enter')
  await expect(choice).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Score' })).toContainText(/Präzision/)

  // Other has all that fit, and the ladder and the test
  await page.getByRole('button', { name: 'Undo discipline' }).click()
  await choice.getByRole('button', { name: 'Other' }).press('Enter')
  await expect(sheet.getByRole('region').first()).toHaveAccessibleName('Without rings')
  await expect(firstOf(sheet)).toHaveAccessibleName(/Go with all targets/)
})

const usual = { distance: 25, cartridgeId, disciplineId: 'dsb-25m-grosskaliber-38' }
const lastTime = { id: 'last', date: '2026-12-22', groups: precision.map((g) => ({ ...g, ...usual, lot: 'L1' })) }
const bare = [1, 2, 3, 4].map((n) => group(n, undefined, { faceId: 'issf-25m-precision-50m-pistol' }))

test('the values of the last session on the same face are set with one tap, on all targets, and Undo takes them back', async ({
  page,
}, info) => {
  await openSession(page, info, [...bare.slice(1), { ...bare[0], cartridgeId }], { before: [lastTime] })
  const offer = page.getByRole('region', { name: 'As on 22 December?' })
  await expect(offer).toContainText(/25\sm\s·\s38\sSpecial\s·\sGroßkaliberpistole\s\.38/)
  // nothing is asked for that it has
  await expect(discipline(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Distance / })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Still open' })).toHaveCount(0)
  await expectAxe(page)
  await offer.getByRole('button', { name: 'Use these' }).press('Enter')
  await expect(offer).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(page.getByText('20 of 40 shots')).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(offer).toBeVisible()
  await offer.getByRole('button', { name: 'Use these' }).click()
  await goTo(page, 'Sessions')
  const saved = JSON.parse(await saveFile(page)).sessions
  const { groups } = saved.find((s: { id: string }) => s.id === 's')
  for (const { distance, cartridgeId: fired, disciplineId, lot } of groups)
    expect({ distance, cartridgeId: fired, disciplineId, lot }).toEqual({ ...usual, lot: undefined })
})

test('a score that lacks only the cartridge says so itself, with the list of cartridges for all targets', async ({
  page,
}, info) => {
  await openSession(page, info, bare)
  const score = page.getByRole('region', { name: 'Score' })
  await expect(page.getByRole('region', { name: 'Still open' })).toHaveCount(0)
  await expect(score).toContainText(/Scored on an assumption ·/)
  await expectAxe(page)
  await score.getByRole('button', { name: 'Choose cartridge' }).press('Enter')
  await readQuestion(page)
  const search = page.getByRole('searchbox', { name: 'Search cartridge' })
  await search.fill('38 special')
  await search.press('Enter')
  await expect(score).not.toContainText('assumption')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(page.getByRole('status').getByText('Set for 4 targets.')).toBeVisible()
})

test('No takes the offer from the last session away until the app is opened again', async ({ page }, info) => {
  await openSession(page, info, bare, { before: [lastTime] })
  const offer = page.getByRole('region', { name: 'As on 22 December?' })
  await offer.getByRole('button', { name: 'No' }).press('Enter')
  await expect(offer).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  // nor one by one
  await expect(page.getByText(/earlier session/)).toHaveCount(0)
  await page.getByRole('region', { name: 'Groups' }).getByRole('link').first().click()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Range day', level: 1 })).toBeVisible()
  await expect(discipline(page).or(page.getByRole('region', { name: 'Discipline' }))).toBeVisible()
  await expect(offer).toHaveCount(0)
  await page.reload()
  await expect(offer).toBeVisible()
})

test('a new target in a session of an entry that stood for several leaves the exact ones on offer', async ({
  page,
}, info) => {
  const old = { disciplineId: 'dsb-gewehr-10m', faceId: 'issf-10m-air-rifle', cartridgeId: '4-5-mm-diabolo' }
  const { disciplineId, ...added } = old
  await openSession(page, info, [group(1, 10, old), group(2, 10, old), group(3, 10, added)])
  const offer = page.getByRole('region', { name: 'More exactly' })
  // the one question about the discipline
  await expect(page.getByRole('region', { name: 'Discipline' }).or(discipline(page))).toHaveCount(0)
  await offer.getByRole('button').first().click()
  await expect(offer).toHaveCount(0)
  await expect(page.getByText(/15 of \d+ shots/)).toBeVisible()
})

test('a discipline for all targets asks for the distance again, but not of one that had it already', async ({
  page,
}, info) => {
  const prone = { disciplineId: 'issf-50m-rifle-prone', leftOpen: ['distance'] }
  await openSession(page, info, [group(1, undefined, { leftOpen: ['distance'] }), group(2, undefined, prone)])
  await openPicker(page)
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  await sheet.getByRole('searchbox').fill('50m Rifle Prone')
  await sheet
    .getByRole('region', { name: 'Found' })
    .getByRole('button', { name: /50m Rifle Prone.*ISSF/ })
    .first()
    .click()
  await expect(discipline(page)).toHaveText(/Prone/)
  await goTo(page, 'Sessions')
  const [{ groups }] = JSON.parse(await saveFile(page)).sessions
  expect(groups.map((g: typeof prone) => [g.disciplineId, g.leftOpen])).toEqual([
    [prone.disciplineId, undefined],
    [prone.disciplineId, ['distance']],
  ])
})

test('the federation tapped above the list of disciplines is kept, and a search still finds the others', async ({
  page,
}, info) => {
  await openSession(page, info, [group(1, 25, {})])
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  const row = sheet.getByRole('radiogroup', { name: 'Federation' })
  await openPicker(page)
  await expect(row.getByRole('radio').first()).toHaveAccessibleName('All')
  await row.getByText('ICFRA', { exact: true }).click()
  await expect(firstOf(sheet).getByRole('listitem').first()).toContainText('ICFRA')
  await expectAxe(page)
  await page.reload()
  await openPicker(page)
  await expect(row.getByRole('radio', { name: 'ICFRA' })).toBeChecked()
  // beside the first, so that it is in view
  await expect(row.getByRole('radio').nth(1)).toHaveAccessibleName('ICFRA')
  await row.getByRole('radio', { name: 'ICFRA' }).focus()
  for (let left = await row.getByRole('radio').count(); left > 0; left--) {
    await page.keyboard.press('ArrowRight')
    // whole, also where the browser leaves its end cut off
    await expect(row.locator('label[data-checked]')).toBeInViewport({ ratio: 1 })
  }
  await expect(row.getByRole('radio', { name: 'ICFRA' })).toBeChecked()
  await sheet.getByRole('searchbox').fill('1101')
  await expect(sheet.getByRole('region', { name: 'Found' }).getByRole('listitem').first()).toContainText('BDS')
})

test('in an older session of two disciplines a target without its own leaves the other as it is', async ({
  page,
}, info) => {
  const [a, b] = ['issf-25m-pistol-women', 'issf-25m-standard-pistol'].map((disciplineId, i) => ({
    ...precision[i],
    disciplineId,
  }))
  await openSession(page, info, [a ?? {}, b ?? {}])
  await page.goto('./#/sessions/s/groups/g1')
  await openSetup(page)
  await openPicker(page)
  await page.getByRole('dialog', { name: 'Discipline' }).getByRole('button', { name: 'Remove choice' }).click()
  await closeSetup(page)
  await goTo(page, 'Sessions')
  const [{ groups }] = JSON.parse(await saveFile(page)).sessions
  expect(groups.map((g: typeof a) => g?.disciplineId)).toEqual([undefined, b?.disciplineId])
})

test('a ladder has a table and no rings, until a discipline is chosen: then the score is back, with every shot', async ({
  page,
}, info) => {
  const loads = [2.7e-3, 2.6e-3, undefined, 2.8e-3, 2.6e-3]
  const groups = loads.map((charge, i) => ({
    ...precision[0],
    id: `g${i}`,
    name: `Group ${i + 1}`,
    ...(charge && { loadChange: { charge } }),
  }))
  await openSession(page, info, groups, { version: 9, test: 'ladder' })
  const rows = page.getByRole('table', { name: /^Groups by load/ }).getByRole('row')
  // equal loads stay two rows, and the one without a load is last
  const loadRows = [/^2\.6\sg5/, /^2\.6\sg5/, /^2\.7\sg5/, /^2\.8\sg5/, /^Group\s35/]
  await expect(rows).toHaveText([/^Load/, ...loadRows, /^All loads together/, /^CEP: .+\s·\s25\sshots$/])
  await expect(page.getByRole('region', { name: 'Score' })).toHaveCount(0)
  await expect(discipline(page)).toHaveCount(0)
  await expectAxe(page)

  await openDetails(page, 'shared')
  await expect(discipline(page)).toHaveText('Discipline Load ladder')
  await openPicker(page)
  const list = page.getByRole('dialog', { name: 'Discipline' })
  await expect(list.getByRole('region').first()).toHaveAccessibleName('Without rings')
  await expectAxe(page)
  await list.getByRole('searchbox').fill('Großkaliberpistole .38')
  await list.getByRole('searchbox').press('Enter')
  await closeDetails(page)
  await expect(page.getByText('25 of 40 shots')).toBeVisible()
  await expect(rows).toHaveCount(0)

  // back again takes the rings out of sight, so it asks first
  await openDetails(page, 'shared')
  await openPicker(page)
  await readQuestion(page)
  await list.getByRole('button', { name: 'Load ladder' }).click()
  const ask = page.getByRole('dialog', { name: 'Load ladder' })
  await readQuestion(page)
  await ask.getByRole('button', { name: 'Without rings' }).click()
  await closeDetails(page)
  await expect(rows).toHaveCount(8)
  await goTo(page, 'Sessions')
  const saved = JSON.parse(await saveFile(page)).sessions[0]
  expect([saved.test, ...saved.groups.map((g: { shots: unknown[] }) => g.shots.length)]).toEqual([
    'ladder',
    5,
    5,
    5,
    5,
    5,
  ])
})

test('a session of an entry that stood for several offers the exact ones, and Undo brings it back', async ({
  page,
}, info) => {
  const old = { disciplineId: 'dsb-gewehr-10m', faceId: 'issf-10m-air-rifle', cartridgeId: '4-5-mm-diabolo' }
  const eight = Array.from({ length: 8 }, (_, i) => group(i + 1, 10, old))
  await openSession(page, info, eight)
  const offer = page.getByRole('region', { name: 'More exactly' })
  const score = page.getByRole('region', { name: 'Score' })
  await expect(score).toContainText('Gewehr 10 m')
  const rings = await score.textContent()
  await expect(offer.getByRole('button')).toHaveText([
    /^1\.10\sLuftgewehr, 40\sSchuss$/,
    /^1\.20\sLuftgewehr 3-Stellung, 3x20$/,
    /^1\.10\sLuftgewehr, 60\sSchuss$/,
    'Other',
  ])
  await expectAxe(page)
  // no button is printed, so its heading is not either
  await page.emulateMedia({ media: 'print' })
  await expect(score).toBeVisible()
  await expect(page.getByText('More exactly')).toBeHidden()
  await page.emulateMedia({ media: null })
  await offer.getByRole('button').first().press('Enter')
  await expect(offer).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(score).toContainText(/Luftgewehr 10\sm, 40 Schuss/)
  await page.getByRole('button', { name: 'Undo discipline' }).click()
  await expect(score).toHaveText(rings ?? '')

  // the list starts with all that fit, and a star on the old entry is theirs
  await page.evaluate(() => localStorage.setItem('shotbook.favourites.discipline', '["dsb-gewehr-10m"]'))
  await page.reload()
  await offer.getByRole('button', { name: 'Other' }).press('Enter')
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  const fitting = sheet.getByRole('region', { name: 'More exactly' }).getByRole('listitem')
  await expect(fitting).toHaveCount(3)
  await expect(fitting.first().getByRole('button', { pressed: true })).toBeVisible()
  await expectAxe(page)
  await fitting.nth(1).getByRole('button').first().press('Enter')
  await expect(score).toContainText('3-Stellung')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('Other finds the exact entries by the old name, and one of another distance offers that', async ({
  page,
}, info) => {
  const old = { disciplineId: 'dsb-gewehr-50m', faceId: 'issf-50m-rifle', cartridgeId: '22-long-rifle' }
  await openSession(page, info, [group(1, 50, old)])
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  await page.getByRole('region', { name: 'More exactly' }).getByRole('button', { name: 'Other' }).press('Enter')
  await sheet.getByRole('searchbox').fill('Gewehr 10 m')
  const found = sheet.getByRole('region', { name: 'Found' }).getByRole('listitem')
  await expect(found.first()).toContainText(/^Luftgewehr 10\sm, 20 Schuss/)
  await sheet.getByRole('searchbox').press('Enter')
  await expect(page.getByText(/^This discipline is shot with: 10\sm/)).toBeVisible()
  await page.getByRole('button', { name: 'Use it' }).press('Enter')
  await expect(page.getByRole('button', { name: /^For all groups / })).toContainText(/10\sm/)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('one answer in the statistics gives many sessions their discipline but for those it does not fit, and Undo takes it back', async ({
  page,
}, info) => {
  const target = { faceId: 'issf-50m-rifle' }
  const threeTimes20 = 'dsb-kk-sportgewehr-50m-3x20'
  const free = [1, 2, 3].map((n) => ({ id: `f${n}`, date: `2026-11-0${n}`, groups: [group(1, 50, target)] }))
  // 65 shots, five more than its programme has
  const sheets = Array.from({ length: 13 }, (_, i) => group(i + 1, 50, target))
  const last = { id: 'last', date: '2026-12-20', groups: [group(1, 50, { ...target, disciplineId: threeTimes20 })] }
  await openSession(page, info, [group(1, undefined, { faceId: 'issf-25m-precision-50m-pistol' })], {
    before: [last, ...free, { id: 'long', date: '2026-11-04', groups: sheets }],
  })
  await goTo(page, 'Statistics')
  await expect(page.getByText('5 sessions without a discipline')).toBeVisible()
  await expectAxe(page)
  await page.getByRole('link', { name: 'Add', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Add what is missing', level: 1 })).toBeFocused()
  const sections = page.locator('main section').filter({ has: page.getByRole('heading', { level: 2 }) })
  const [row, other] = [sections.first(), sections.last()]
  // no discipline is offered before what it hangs on is known
  await expect(other.getByRole('button', { name: /^Distance/ })).toBeVisible()
  await expect(other.getByRole('region', { name: 'Discipline' })).toHaveCount(0)

  await row.getByRole('button', { name: /^4\ssessions/ }).click()
  await expect(row.getByRole('listitem').first()).toContainText(/Not with: .*3x20.* \(65 of 60 shots\)/)
  await row.getByRole('checkbox', { name: /1\sNovember/ }).uncheck()
  await expectAxe(page)
  const button = row.getByRole('button', { name: /3x20/ }).first()
  await button.press('Enter')
  await expect(page.getByText(/^Set for 2 sessions\. 1 session does not go with it/)).toBeVisible()
  await expect(row.getByRole('button', { name: /^2\ssessions/ })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  // the one that was not ticked is asked for again
  await expect(row.getByRole('checkbox', { name: /1\sNovember/ })).toBeChecked()
  // the Undo waits on the page before too
  await goTo(page, 'Statistics')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByText('5 sessions without a discipline')).toBeVisible()
  await page.getByRole('link', { name: 'Add', exact: true }).click()
  await row.getByRole('button', { name: /^4\ssessions/ }).click()
  await row.getByRole('checkbox', { name: /1\sNovember/ }).uncheck()
  await button.press('Enter')
  await expect(row.getByRole('button', { name: /^2\ssessions/ })).toBeVisible()

  // closed, the line stays away at the next visit too
  await goTo(page, 'Statistics')
  await page.getByRole('status').getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0)
  const line = page.getByText('3 sessions without a discipline')
  await expect(line).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Close', exact: true }).last().click()
  await page.reload()
  await expect(page.getByRole('list', { name: 'Disciplines' })).toBeVisible()
  await expect(line).toHaveCount(0)
  await goTo(page, 'Sessions')
  const { sessions } = JSON.parse(await saveFile(page))
  const its = sessions.map((s: { id: string; groups: { disciplineId?: string }[] }) => [
    s.id,
    s.groups[0]?.disciplineId,
  ])
  expect(Object.fromEntries(its)).toMatchObject({ f1: undefined, f2: threeTimes20, f3: threeTimes20, long: undefined })
})

test('a session saved from a photo without a distance is asked for it in the statistics, and Undo leaves it as it was', async ({
  page,
}, info) => {
  const faceId = 'issf-25m-precision-50m-pistol'
  const last = { id: 'last', date: '2026-12-20', groups: [group(1, 25, { disciplineId: 'dsb-25m-grosskaliber-38' })] }
  await openSession(page, info, [group(1, undefined, { faceId })], { before: [last] })
  await goTo(page, 'Sessions')
  await pickPhoto(page, await lightCentrePhoto(faceId))
  await searched(page)
  await answerAll(page)
  await addMarked(page)
  await goTo(page, 'Sessions')
  const before = JSON.parse(await saveFile(page)).sessions
  const ofPhoto = before.find((s: { id: string }) => s.id !== 's' && s.id !== 'last')
  // the app has left open what nobody has said
  expect(ofPhoto.groups[0].leftOpen).toEqual(expect.arrayContaining(['cartridgeId', 'distance', 'disciplineId']))
  expect(ofPhoto.groups[0]).toMatchObject({ faceId })

  await goTo(page, 'Statistics')
  await page.getByRole('link', { name: 'Add', exact: true }).click()
  const row = page.locator('main section').filter({ has: page.getByRole('heading', { level: 2 }) })
  await expect(row.getByRole('button', { name: /^2\ssessions/ })).toBeVisible()
  const sheet = page.getByRole('dialog')
  await row.getByRole('button', { name: /^Distance/ }).click()
  await readQuestion(page)
  await sheet
    .getByRole('button', { name: /^25\sm$/ })
    .first()
    .click()
  await row.getByRole('button', { name: /^Cartridge/ }).click()
  await readQuestion(page)
  await sheet.getByRole('searchbox').fill('38 special')
  await sheet.getByRole('searchbox').press('Enter')
  await expect(row.getByText('Saved together with the discipline.')).toBeVisible()
  await row.getByRole('region', { name: 'Discipline' }).getByRole('button').first().press('Enter')
  await expect(page.getByText(/^Set for 2 sessions\./)).toBeVisible()
  await goTo(page, 'Sessions')
  const { sessions: then } = JSON.parse(await saveFile(page))
  for (const { groups } of then.filter((s: { id: string }) => s.id !== 'last'))
    expect(groups[0]).toMatchObject({ distance: 25, cartridgeId, disciplineId: 'dsb-25m-grosskaliber-38' })
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0)
  expect(JSON.parse(await saveFile(page)).sessions).toEqual(before)
})
