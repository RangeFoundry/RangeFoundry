/** The discipline of a session, as all its targets together say. */
import { expect, type Page, test } from '@playwright/test'
import { closeDetails, goTo, openDetails, readQuestion, saveFile } from './app.ts'
import { expectAxe, group, openSession } from './one-session.ts'

const cartridgeId = '38-special'
const precision = [1, 2, 3, 4].map((n) => group(n, 25, { faceId: 'issf-25m-precision-50m-pistol', cartridgeId }))
const rapid = [5, 6].map((n) => group(n, 25, { faceId: 'issf-25m-rapid-fire-pistol', cartridgeId }))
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
  await expect(discipline(page)).toHaveText(/Choose · \d+ fits? Not with: Group 5$/)
  await discipline(page).press('Enter')
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  await expect(sheet.getByRole('region').first()).toHaveAccessibleName(/Go with all targets but Group 5: \d+/)
  await expectAxe(page)
  await sheet.getByRole('region').first().getByRole('listitem').first().getByRole('button').first().press('Enter')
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
  await expect(discipline(page)).toHaveText(/Choose · 1 fits$/)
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
  await expect(sheet.getByRole('region').first().getByRole('listitem').first()).toContainText('ICFRA')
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
