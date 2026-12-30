/** Choosing the setup and editing shots: few taps, everything reachable by thumb, and Undo for each change. */
import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, test } from '@playwright/test'
import {
  changeHoles,
  closeDetails,
  closeSetup,
  doubleTap,
  fixture,
  goTo,
  groupAction,
  keepPlaces,
  newPhoto,
  openOldFile,
  openSetup,
  openShotForm,
  openValues,
  openVelocities,
  readQuestion,
  saveFile,
  showAll,
  start,
  startSession,
  velocitiesRow,
  whole,
} from './app.ts'
import { leaving } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

const setup = (page: Page, label: string) =>
  page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: new RegExp(`^${label}`) })
const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true })
/** Also those of the list that a phone hides while the holes are changed. */
const rows = (page: Page) => page.getByRole('button', { name: /^Edit shot \d+$/, includeHidden: true })

async function openGroup(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(rows(page)).toHaveCount(5)
}

async function expectAxe(page: Page, name: string): Promise<void> {
  // the sheet slides in for 250 ms
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual(
    [],
  )
}

async function savedSession(page: Page) {
  await goTo(page, 'Sessions')
  return JSON.parse(await saveFile(page)).sessions[0]
}

test('two taps change the cartridge, the target face and the distance; Undo takes each back', async ({ page }) => {
  await openGroup(page)
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/308 Win\./)
  await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target/)
  await expect(setup(page, 'Distance')).toHaveText(/100 m/)

  await setup(page, 'Distance').click()
  await expectAxe(page, 'distance')
  await page.getByRole('button', { name: '300 m', exact: true }).click()
  await expect(setup(page, 'Distance')).toHaveText(/300 m/)

  // a star puts a record first the next time
  await setup(page, 'Cartridge').click()
  await page.getByRole('searchbox', { name: 'Search cartridge' }).fill('6.5 creedmoor')
  await page.getByRole('button', { name: /^Favourite: 6,5 Creedmoor/ }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'Cartridge' })).toHaveCount(0)
  await setup(page, 'Cartridge').click()
  // it fits the face and was shot on it before
  const fitting = page.getByRole('region', { name: 'Fits 50m Rifle Target' })
  await expect(fitting.getByRole('listitem').first()).toContainText('308 Win.')
  await expectAxe(page, 'cartridge')
  await page
    .getByRole('region', { name: 'Favourites' })
    .getByRole('button', { name: /^6,5 Creedmoor/ })
    .click()
  await expect(setup(page, 'Cartridge')).toHaveText(/6,5 Creedmoor/)

  await setup(page, 'Target face').click()
  await readQuestion(page)
  await page.getByRole('region', { name: 'All' }).getByRole('listitem').first().getByRole('button').first().click()
  await keepPlaces(page)
  await expect(setup(page, 'Target face')).not.toHaveText(/50m Rifle Target/)

  for (const [label, was] of [
    ['Target face', /50m Rifle Target/],
    ['Cartridge', /308 Win\./],
    ['Distance', /100 m/],
  ] as const) {
    await closeSetup(page)
    await undo(page).click()
    await openSetup(page)
    await expect(setup(page, label)).toHaveText(was)
  }
  await closeSetup(page)
  await expect(undo(page)).toBeDisabled()
})

test('the cartridge search takes 9mm for 9 mm, and lists more on scrolling', async ({ page }) => {
  await openGroup(page)
  await openSetup(page)
  await setup(page, 'Cartridge').click()
  // the row found lies where the pointer was, and this test types and picks faster than any person
  await readQuestion(page)
  const search = page.getByRole('searchbox', { name: 'Search cartridge' })
  const found = page.getByRole('region', { name: 'Found' }).getByRole('listitem')
  for (const query of ['9mm', '9 mm luger', '9mm luger']) {
    await search.fill(query)
    await expect(found.first()).toContainText('9 mm Luger')
  }
  await search.fill('mm')
  await expect(found).toHaveCount(50)
  await page.getByText(/^\d+ more/).scrollIntoViewIfNeeded()
  await expect.poll(() => found.count()).toBeGreaterThan(50)

  await search.fill('9mm luger')
  await expect(found).toHaveCount(1)
  await found.first().getByRole('button').first().click()
  await expect(setup(page, 'Cartridge')).toHaveText(/9 mm Luger/)
})

test('the target face search finds the faces of a federation', async ({ page }) => {
  await openGroup(page)
  await openSetup(page)
  await setup(page, 'Target face').click()
  await page.getByRole('searchbox', { name: 'Search target face' }).fill('issf 50 m rifle')
  const found = page.getByRole('region', { name: 'Found' }).getByRole('listitem')
  await expect(found.first()).toContainText('50m Rifle Target')
})

test('the library finds faces and disciplines by their federation, as the pickers do', async ({ page }) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Disciplines' }).click()
  await page.getByRole('textbox', { name: 'Search disciplines' }).fill('dsb 1.10')
  await expect(page.getByText('2 found')).toBeVisible()
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('textbox', { name: 'Search target faces' }).fill('issf 50m rifle')
  await expect(page.getByRole('link', { name: '50m Rifle Target' })).toBeVisible()
})

test('a discipline shows its federation and distance, and offers its distance and face without taking them', async ({
  page,
}) => {
  await openGroup(page)
  await openSetup(page)
  await setup(page, 'Discipline').click()
  await page.getByRole('searchbox', { name: 'Search discipline' }).fill('m1 carbine 25m')
  await page.getByRole('button', { name: '.30 M1 Carbine BDMP · 25 m', exact: true }).click()
  await expect(page.getByText(/^This discipline is shot with: 25 m, /)).toBeVisible()
  await expectAxe(page, 'offer')
  await expect(setup(page, 'Distance')).toHaveText(/100 m/)
  await page.getByRole('button', { name: 'Keep mine' }).click()
  await expect(setup(page, 'Distance')).toHaveText(/100 m/)
  await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target/)

  await setup(page, 'Discipline').click()
  // on a phone the row lies where the finger was: at once it is the second tap of a double tap
  await readQuestion(page)
  await page
    .getByRole('region', { name: 'Recent' })
    .getByRole('button', { name: /^\.30 M1 Carbine/ })
    .click()
  await page.getByRole('button', { name: 'Use both' }).click()
  await keepPlaces(page)
  await expect(setup(page, 'Distance')).toHaveText(/25 m/)
  await expect(setup(page, 'Target face')).not.toHaveText(/50m Rifle Target/)
})

test('a .22 lr discipline puts .22 lr first and says why; 223 Rem. can still be picked', async ({ page }) => {
  await openGroup(page)
  await openSetup(page)
  await setup(page, 'Discipline').click()
  await page.getByRole('searchbox', { name: 'Search discipline' }).fill('issf 50m rifle prone')
  await page.getByRole('searchbox').press('Enter')
  await page.getByRole('button', { name: 'Keep mine' }).click()

  await setup(page, 'Cartridge').click()
  const sheet = page.getByRole('dialog', { name: /^(Cartridge|Distance)$/ })
  const first = sheet.getByRole('region').first()
  await expect(first).toHaveAccessibleName(/^Allowed by the rules of .*Prone/)
  await expect(first.getByRole('listitem')).toHaveCount(1)
  await expect(first.getByRole('listitem')).toHaveText(/^22 Long Rifle/)
  await expect(first.getByText('The current rule book decides.')).toBeVisible()
  await expectAxe(page, 'fits')
  await sheet.getByRole('searchbox').fill('22 long rifle')
  await expect(sheet.getByRole('listitem').first()).toHaveText(/^22 Long Rifle.*Allowed by the rules of /)
  await sheet.getByRole('searchbox').fill('223 rem')
  await sheet.getByRole('searchbox').press('Enter')
  await expect(setup(page, 'Cartridge')).toHaveText(/223 Rem\./)
  const ask = page.locator('[aria-live=polite]').getByText('The rules of this discipline ask for .22 lr.')
  await expect(ask).toBeVisible()
  await expectAxe(page, 'rules note')

  await setup(page, 'Distance').click()
  await expect(sheet.getByRole('region').first().getByRole('button')).toHaveText(['50 m'])
  await page.keyboard.press('Escape')

  await setup(page, 'Cartridge').click()
  // the sheet may lie with it over the button that opened it
  await readQuestion(page)
  await sheet.getByRole('region').first().getByRole('listitem').getByRole('button').first().click()
  await expect(setup(page, 'Cartridge')).toHaveText(/22 Long Rifle/)
  await expect(page.getByText(/^The rules of this discipline ask/)).toHaveCount(0)
})

test('an air rifle discipline puts the pellet first; it can still be picked for another one', async ({ page }) => {
  await openGroup(page)
  await openSetup(page)
  await setup(page, 'Discipline').click()
  await page.getByRole('searchbox', { name: 'Search discipline' }).fill('issf 10m air rifle')
  await page.getByRole('searchbox', { name: 'Search discipline' }).press('Enter')
  await page.getByRole('button', { name: 'Keep mine' }).click()
  await setup(page, 'Cartridge').click()
  const sheet = page.getByRole('dialog', { name: /^(Cartridge|Distance)$/ })
  const first = sheet.getByRole('region').first()
  await expect(first).toHaveAccessibleName(/^Allowed by the rules of /)
  await expect(first.getByRole('listitem')).toHaveText([/^4,5\smm Diabolo/])
  await readQuestion(page)
  await first.getByRole('listitem').getByRole('button').first().click()
  await expect(setup(page, 'Cartridge')).toHaveText(/4,5 mm Diabolo/)

  await setup(page, 'Discipline').click()
  await page.getByRole('searchbox', { name: 'Search discipline' }).fill('issf 50m rifle prone')
  await page.getByRole('searchbox', { name: 'Search discipline' }).press('Enter')
  await expect(page.getByText('The rules of this discipline ask for .22 lr.').first()).toBeVisible()
  await expect(setup(page, 'Cartridge')).toHaveText(/4,5 mm Diabolo/)
})

test('a service rifle discipline says what the calibre does not settle; a long calibre note wraps', async ({
  page,
}) => {
  await openGroup(page)
  await openSetup(page)
  const pick = async (what: string, query: string) => {
    await setup(page, what).click()
    const search = page.getByRole('searchbox', { name: `Search ${what}` })
    await search.fill(query)
    // on the field: the opening sheet may just have moved the focus to its Close button
    await search.press('Enter')
  }
  await pick('Discipline', 'bdmp dienstgewehr 1')
  await setup(page, 'Cartridge').click()
  const first = page.getByRole('dialog', { name: 'Cartridge' }).getByRole('region').first()
  await expect(first).toHaveAccessibleName(/^Calibre fits /)
  await expect(first).toContainText('only the original calibre of the gun · ')
  await expect(page.getByText(/^Allowed by the rules/)).toHaveCount(0)
  await page.keyboard.press('Escape')

  await pick('Discipline', 'bdmp sportpistole 2')
  await pick('Cartridge', '308 win')
  const ask = page.getByText(/^The rules of this discipline ask for .*44 Magnum\.$/)
  await expect(ask).toBeVisible()
  expect(await ask.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true)
})

test('the editor of a shot opens within thumb reach; a corrected shot stays in its place', async ({ page }) => {
  await openGroup(page)
  await openValues(page)
  await page.getByRole('button', { name: 'Edit shot 2' }).click()
  const editor = page.getByRole('dialog', { name: 'Shot 2' })
  await expectAxe(page, 'editor')
  const { height = 0, width = 0 } = page.viewportSize() ?? {}
  for (const name of ['Delete', 'Done']) {
    const box = await editor.getByRole('button', { name, exact: true }).boundingBox()
    expect(box?.y, name).toBeGreaterThan(height * 0.3)
    expect((box?.y ?? 0) + (box?.height ?? 0), name).toBeLessThanOrEqual(height)
    expect((box?.x ?? 0) + (box?.width ?? 0), name).toBeLessThanOrEqual(width)
  }
  // X and Y
  await expect(editor.getByRole('textbox')).toHaveCount(2)
  await editor.getByRole('textbox', { name: 'Y (mm)' }).click()
  await page.keyboard.type('4')
  await editor.getByRole('checkbox', { name: 'Flyer: shown, not counted' }).check()
  await editor.getByRole('button', { name: 'Done' }).click()
  await expect(editor).toBeHidden()
  await expect(page.getByRole('row', { name: /^2 .*9\.00 4\.00/ })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Flyer: do not count shot 2' })).toBeChecked()
  const { shots } = (await savedSession(page)).groups[0]
  expect(shots[1]).toEqual({ x: 0.009, y: 0.004, excluded: true })
  expect(shots).toHaveLength(5)
})

test('a shot is added by X and Y, and closing the sheet asks before it drops half of one', async ({ page }) => {
  await openGroup(page)
  const sheet = await openShotForm(page)
  const [x, y] = [sheet.getByRole('textbox', { name: 'X (mm)' }), sheet.getByRole('textbox', { name: 'Y (mm)' })]
  await expectAxe(page, 'shot by X and Y')
  await page.keyboard.type('12')
  await sheet.getByRole('button', { name: 'Change the sign of X' }).click()
  await y.fill('3')
  await page.keyboard.press('Enter')
  await expect(rows(page)).toHaveCount(6)
  await expect(x).toBeFocused()
  await expect(x).toHaveValue('')
  await x.fill('5')
  await page.goBack()
  const question = page.getByRole('dialog', { name: 'Discard this shot?' })
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(x).toHaveValue('5')
  // a complete one is kept
  await y.fill('6')
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('row', { name: /^6 .*−12\.00 3\.00/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /^7 .*5\.00 6\.00/ })).toBeVisible()
  // each is a step of Undo
  await undo(page).click()
  await expect(rows(page)).toHaveCount(6)
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
})

test('a deleted shot comes back with Undo, from the notice and from the buttons', async ({ page }) => {
  await openGroup(page)
  const second = page.getByRole('row', { name: /^2 .*9\.00 2\.00/ })
  const remove = async () => {
    await openValues(page)
    await page.getByRole('button', { name: 'Edit shot 2' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
    await expect(rows(page)).toHaveCount(4)
  }
  await remove()
  await expect(page.getByText('Shot 2 deleted.')).toBeVisible()
  await expectAxe(page, 'notice')
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(second).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Shots', exact: true })).toBeFocused()
  await remove()
  await undo(page).click()
  await expect(second).toBeVisible()
  await page.getByRole('button', { name: 'Delete shot 2' }).click()
  await expect(rows(page)).toHaveCount(4)
  await undo(page).click()
  await expect(second).toBeVisible()
  await expect(rows(page)).toHaveCount(5)
})

/** Nothing lies on the middle of it. */
const isOnTop = (e: Element) => {
  const { x, y, width, height } = e.getBoundingClientRect()
  return e.contains(document.elementFromPoint(x + width / 2, y + height / 2))
}

test('on a phone a deleted hole comes back from beside Done, until the next change', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a phone')
  await openGroup(page)
  await changeHoles(page)
  const restore = page.getByRole('button', { name: 'Undo delete' })
  const remove = async () => {
    // a tap at once would be the second of a double tap
    await readQuestion(page)
    await page.getByRole('button', { name: /^Shot 3: / }).tap()
    await page.getByRole('button', { name: 'Delete hole' }).click()
    await expect(rows(page)).toHaveCount(4)
  }
  await remove()
  await expect(restore).toHaveCount(1)
  // a click would scroll it out from under the bar first
  expect(await restore.evaluate(isOnTop)).toBe(true)
  // the second tap would hit what comes to its place
  await doubleTap(restore)
  await expect(rows(page)).toHaveCount(5)
  await expect(restore).toHaveCount(0)
  await readQuestion(page)
  await expect(rows(page)).toHaveCount(5)
  const redo = page.getByRole('button', { name: 'Redo', exact: true })
  expect(await redo.evaluate(isOnTop)).toBe(true)
  await redo.click()
  await expect(rows(page)).toHaveCount(4)
  await expect(restore).toHaveCount(0)
  await undo(page).click()
  await remove()
  await page.getByRole('button', { name: /^Shot 1: / }).press('Alt+ArrowRight')
  await expect(restore).toHaveCount(0)
  await undo(page).click()
  await expect(rows(page)).toHaveCount(4)
  await undo(page).click()
  await expect(rows(page)).toHaveCount(5)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  const change = page.getByRole('button', { name: 'Change holes', exact: true })
  await expect(change).toBeFocused()
  expect(await change.evaluate(isOnTop)).toBe(true)
})

test('on a phone the target has the page to itself while its holes are changed, and the sheet of a hole still opens', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone', 'a phone')
  await page.setViewportSize({ width: 320, height: 568 })
  await openGroup(page)
  const button = page.getByRole('button', { name: 'Change holes', exact: true })
  await button.scrollIntoViewIfNeeded()
  const y = await page.evaluate(() => scrollY)
  await changeHoles(page)
  const parts = page.locator('.page-head-tight, .group-grid > :not(.group-left)')
  expect(await parts.count()).toBeGreaterThan(2)
  await expect(parts.filter({ visible: true })).toHaveCount(0)
  const target = page.getByRole('group', { name: /^Target: / })
  const line = page.locator('.holes-line')
  await expect(line.getByRole('heading', { level: 1, name: / Group 1$/ })).toBeVisible()
  const [above, box] = [await line.boundingBox(), await target.boundingBox()]
  expect(box?.y).toBeGreaterThanOrEqual((above?.y ?? 0) + (above?.height ?? 0))
  expect(box?.height).toBeGreaterThanOrEqual(13 * 16)
  await expectAxe(page, 'change holes alone')

  await page.setViewportSize({ width: 390, height: 844 })
  await readQuestion(page)
  await page.getByRole('button', { name: /^Shot 3: / }).tap()
  const edit = page.getByRole('button', { name: 'Edit hole 3' })
  expect(await edit.evaluate(isOnTop)).toBe(true)
  await edit.click()
  const sheet = page.getByRole('dialog', { name: 'Shot 3' })
  await sheet.getByRole('textbox', { name: 'X (mm)' }).fill('12')
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
  const moved = page.getByRole('button', { name: /^Shot 3: 12\.00 mm right/ })
  await expect(moved).toBeFocused()
  // Escape on a tool lets go of the hole, and goes on with the change
  await moved.press('Enter')
  await edit.press('Escape')
  await expect(edit).toHaveCount(0)
  await expect(line).toBeVisible()

  // back to where the page stood
  await page.setViewportSize({ width: 320, height: 568 })
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  expect(await page.evaluate(() => scrollY)).toBe(y)
})

test('a typed list of velocities is one step for Undo, with its values in the row', async ({ page }) => {
  await start(page)
  await startSession(page)
  const sheet = await openVelocities(page)
  await expect(sheet.getByRole('textbox', { name: 'Velocity (m/s)' })).toHaveCount(0)
  const field = sheet.getByRole('textbox', { name: 'Velocities (m/s)' })
  await field.fill('810 815,808')
  await sheet.getByRole('button', { name: 'Add 3', exact: true }).click()
  await expect(field).toHaveValue('')
  await expect(field).toBeFocused()
  await page.keyboard.type('997\n999')
  await sheet.getByRole('button', { name: 'Add 2', exact: true }).click()
  await expect(sheet.getByRole('button', { name: /^Edit velocity \d+$/ })).toHaveCount(5)
  // no velocity: refused, and nothing is lost
  await field.fill('810 8')
  // not while it may still be being typed
  const unread = page.getByText(/^“8” is no velocity from 30 to 2000 m\/s\./)
  await expect(sheet.getByRole('button', { name: 'Add 1', exact: true })).toBeDisabled()
  await expect(field).not.toHaveAttribute('aria-invalid', 'true')
  await expect(unread).toHaveCount(0)
  await field.press('End')
  await page.keyboard.type(' ')
  await expect(unread).toBeVisible()
  await page.keyboard.press('Backspace')
  await expect(unread).toHaveCount(0)
  await field.blur()
  await expect(unread).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Add 1', exact: true })).toBeDisabled()
  // one velocity or two: no more typing makes it one, so it is said at once
  await field.fill('810 812815')
  await expect(page.getByText(/^“812815” is no velocity .* Put a space between two velocities\./)).toBeVisible()
  await expectAxe(page, 'velocities')
  await field.clear()
  await closeDetails(page)
  await undo(page).click()
  await expect(velocitiesRow(page)).toHaveText(/3 · mean 811 m\/s · SD 3\.6 m\/s/)
  const [group] = (await savedSession(page)).groups
  expect(group.shots).toEqual([])
  expect(group.velocities).toEqual([{ velocity: 810 }, { velocity: 815 }, { velocity: 808 }])
})

test('closing the velocities adds what was typed, and asks before it drops a text that cannot be read', async ({
  page,
}) => {
  await openGroup(page)
  const url = page.url()
  const sheet = await openVelocities(page)
  const field = sheet.getByRole('textbox', { name: 'Velocities (m/s)' })
  await field.fill('801 802')
  // Back closes the sheet of one velocity, and only that
  await sheet.getByRole('button', { name: 'Edit velocity 1', exact: true }).click()
  const editor = page.getByRole('dialog', { name: 'Velocity 1' })
  await expect(editor).toBeVisible()
  await page.goBack()
  await expect(editor).toHaveCount(0)
  await expect(field).toHaveValue('801 802')
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  await expect(page).toHaveURL(url)
  await expect(velocitiesRow(page)).toHaveText(/6 · mean/)
  // one Undo takes them back, as after the Add button
  await undo(page).click()
  await expect(velocitiesRow(page)).toHaveText(/4 · mean/)
  await expect(undo(page)).toBeDisabled()

  await openVelocities(page)
  await field.fill('803 fast')
  const question = page.getByRole('dialog', { name: 'Discard the typed velocities?' })
  // Back asks, Back again closes the question, and the text stays
  for (const answer of ['Back', 'Cancel'] as const) {
    await page.goBack()
    await expect(question).toBeVisible()
    if (answer === 'Back') await page.goBack()
    else {
      await readQuestion(page)
      await question.getByRole('button', { name: answer }).click()
    }
    await expect(question).toHaveCount(0)
    await expect(field).toHaveValue('803 fast')
  }
  await page.goBack()
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(velocitiesRow(page)).toHaveText(/4 · mean/)
  await openVelocities(page)
  await expect(field).toHaveValue('')
})

test('Undo and Redo belong to one group, also after leaving it', async ({ page }) => {
  await openGroup(page)
  const redo = page.getByRole('button', { name: 'Redo', exact: true, disabled: false })
  const holds = (n: number) => expect(velocitiesRow(page)).toHaveText(new RegExp(`${n} · mean`))
  const goToGroup = async (name: string) => {
    await page.getByRole('navigation', { name: 'Groups' }).getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  }
  const type = async (text: string) => {
    const sheet = await openVelocities(page)
    await sheet.getByRole('textbox', { name: 'Velocities (m/s)' }).fill(text)
    await closeDetails(page)
  }
  await type('801 802')
  await goToGroup('Group 2')
  await holds(4)
  await expect(undo(page)).toBeDisabled()

  // the change of the other group came last: undoing the first one would take that back too
  await type('803')
  await goToGroup('Group 1')
  await holds(6)
  await expect(undo(page)).toBeDisabled()

  await goToGroup('Group 2')
  await undo(page).click()
  await holds(4)
  await expect(undo(page)).toBeDisabled()
  await expect(redo).toBeEnabled()
  await goToGroup('Group 1')
  await holds(6)
  await expect(redo).toHaveCount(0)
  await undo(page).click()
  await holds(4)
  await goToGroup('Group 2')
  await expect(redo).toHaveCount(0)
  await goToGroup('Group 1')
  await redo.click()
  await holds(6)
  await undo(page).click()

  // neither brings a deleted group back
  await goToGroup('Group 2')
  await groupAction(page, 'Delete group')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Group 2' })).toHaveCount(0)
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await holds(4)
  await expect(undo(page)).toBeDisabled()
  await expect(redo).toHaveCount(0)
})

/** Pastes three velocities in the Import sheet. */
async function importThree(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Import' }).click()
  const sheet = page.getByRole('dialog', { name: 'Import velocities' })
  await sheet.getByRole('textbox', { name: 'Or paste here' }).fill('851 m/s\n852 m/s\n853 m/s')
  await sheet.getByRole('button', { name: 'Add 3', exact: true }).click()
  await expect(sheet).toBeHidden()
}

test('one Undo takes back a whole import, and only the import', async ({ page }) => {
  await openGroup(page)
  const sheet = await openVelocities(page)
  await sheet.getByRole('textbox', { name: 'Velocities (m/s)' }).fill('799')
  await sheet.getByRole('button', { name: 'Add 1', exact: true }).click()
  await importThree(page)
  await sheet.getByRole('button', { name: 'Show all 9' }).click()
  await expect(sheet.getByRole('button', { name: /^Edit velocity \d+$/ })).toHaveCount(9)
  await closeDetails(page)
  await undo(page).click()
  await openVelocities(page)
  await expect(sheet.getByRole('button', { name: /^Edit velocity \d+$/ })).toHaveCount(6)
  await expect(sheet.getByRole('row', { name: /^6 799/ })).toHaveCount(1)
  await closeDetails(page)
  await expect(rows(page)).toHaveCount(5)
  await undo(page).click()
  await expect(velocitiesRow(page)).toHaveText(/4 · mean/)
  await expect(undo(page)).toBeDisabled()
})

test('an import says what it added, with an Undo right there', async ({ page }) => {
  await openGroup(page)
  const sheet = await openVelocities(page)
  await importThree(page)
  await expect(sheet.getByText('Added 3 velocities from the import.')).toBeInViewport()
  // high enough for all of the sheet: a row half behind its foot counts as too small
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1300 })
  await expectAxe(page, 'notice')
  await sheet.getByRole('button', { name: 'Undo import' }).click()
  await expect(sheet.getByRole('button', { name: /^Edit velocity \d+$/ })).toHaveCount(5)
  await expect(sheet.getByRole('button', { name: 'Import' })).toBeFocused()
})

test('closing the editor returns the focus to the shot that opened it', async ({ page }) => {
  await openGroup(page)
  await openValues(page)
  const row = (n: number) => page.getByRole('button', { name: `Edit shot ${n}` })
  const editor = page.getByRole('dialog')
  const open = async (opener: Locator) => {
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(editor).toBeVisible()
  }
  await open(row(2))
  await page.keyboard.press('Escape')
  await expect(row(2)).toBeFocused()
  // Enter saves, and does not press the row again
  await open(row(2))
  await editor.getByRole('textbox', { name: 'X (mm)' }).press('Enter')
  await expect(row(2)).toBeFocused()
  await page.waitForTimeout(100)
  await expect(editor).toHaveCount(0)
  // the same by a tap
  await row(2).click()
  await editor.getByRole('button', { name: 'Done' }).click()
  await expect(row(2)).toBeFocused()

  const remove = async (opener: Locator) => {
    await open(opener)
    await editor.getByRole('button', { name: 'Delete', exact: true }).press('Enter')
  }
  await remove(row(2))
  await expect(row(2)).toBeFocused()
  await remove(row(4))
  await expect(page.getByRole('heading', { name: 'Shots', exact: true })).toBeFocused()

  const mark = page.getByRole('button', { name: /^Shot 2: / })
  await open(mark)
  await page.keyboard.press('Escape')
  await expect(mark).toBeFocused()

  for (const n of [3, 2, 1]) {
    await remove(row(n))
    await expect(rows(page)).toHaveCount(n - 1)
    const heading = page.getByRole('heading', { name: 'Shots', exact: true })
    // an empty target takes a shot at once, and the focus if it is there first
    await expect(
      n > 1
        ? heading
        : heading.or(page.getByRole('group', { name: 'Target: tap to place a shot' })).and(page.locator(':focus')),
    ).toBeFocused()
  }
})

test('Undo of a discipline takes its offer with it', async ({ page }) => {
  await openGroup(page)
  const offer = page.getByText(/^This discipline is shot with: /)
  const pick = async () => {
    await openSetup(page)
    await setup(page, 'Discipline').click()
    await page.getByRole('searchbox').fill('m1 carbine 25m')
    // on the field: the opening sheet may just have moved the focus to its Close button
    await page.getByRole('searchbox').press('Enter')
    await expect(offer).toBeVisible()
  }
  await pick()
  await closeSetup(page)
  await undo(page).click()
  await openSetup(page)
  await expect(setup(page, 'Discipline')).toHaveText(/Choose/)
  await expect(offer).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Use both' })).toHaveCount(0)
  await pick()
  await page.getByRole('button', { name: 'Use both' }).click()
  await keepPlaces(page)
  await expect(setup(page, 'Distance')).toHaveText(/25 m/)
})

/** Opens a new group without a cartridge on `photo`, shared from another app. */
async function openShared(page: Page, photo: Buffer): Promise<void> {
  await start(page)
  await startSession(page)
  // as service-worker.js keeps it
  await page.evaluate(async (base64) => {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const response = new Response(new Blob([bytes], { type: 'image/jpeg' }))
    await (await caches.open('shotbook-shared')).put('./shared-photo', response)
  }, photo.toString('base64'))
  const group = page.url()
  // away first: the group screen starts anew
  await goTo(page, 'Sessions')
  await page.goto(`${group}?photo=shared`)
}

test('a shared photo that cannot be opened says so', async ({ page }) => {
  await openShared(page, Buffer.from('no picture'))
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeEnabled()
})

test('after a shared photo the next one is taken or chosen, after Cancel and after a reload', async ({ page }) => {
  const choose = page.getByRole('button', { name: 'Choose photo' })
  await openShared(page, (await facePhoto()).buffer)
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'Cancel' }).click()
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Discard' }).click()
  await newPhoto(page)
  await expect(choose).toBeVisible()
  await expect(page).not.toHaveURL(/photo=shared/)
  await page.reload()
  await expect(choose).toBeVisible()
  await expect(page.getByRole('group', { name: /^Photo:/ })).toHaveCount(0)
})

test('an empty group asks for a photo under its target, and for no cartridge of its own', async ({ page }) => {
  await start(page)
  await startSession(page)
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeInViewport()
  // the setup above has the only one
  await expect(page.getByRole('button', { name: /Cartridge/ })).toHaveCount(1)
  // a tap on the target adds a shot at once
  await expect(page.getByRole('group', { name: 'Change holes' })).toBeVisible()
  await expectAxe(page, 'empty group')
})

test('a sheet of many bulls: a tap zooms to a bull first, sighting shots do not count, too many on a bull are named', async ({
  page,
}, info) => {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  const held = [
    { x: 0.05715, y: 0.17145 },
    { x: -0.19935, y: 0.17145 },
  ]
  Object.assign(book.sessions[0].groups[0], { faceId: 'bds-z18-pg', aim: { x: 0, y: 0 }, shots: held })
  const file = info.outputPath('bulls.shotbook.json')
  writeFileSync(file, JSON.stringify(book))
  await start(page)
  await openOldFile(page, file)
  await expect(page.getByText('bulls.shotbook.json')).toBeVisible()
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await whole(page).click()
  await expect(page.getByRole('button', { name: /^Shot 2 on sighting bull 1: .*, sighter$/ })).toBeAttached()
  await openValues(page)
  await expect(page.getByText(/1\ssighter, not counted$/).first()).toBeVisible()

  // bull 3, on the whole sheet and then 8 mm beside its middle
  const sheet = page.getByRole('group', { name: /^Target:/ })
  const at = async (x: number, y: number) => {
    const [left = 0, top = 0, w = 1, h = 1] = ((await sheet.getAttribute('viewBox')) ?? '').split(' ').map(Number)
    const box = await sheet.boundingBox()
    if (!box) throw new Error('no target')
    await sheet.click({ position: { x: ((x - left) / w) * box.width, y: ((-y - top) / h) * box.height } })
  }
  await at(57.15, 171.45)
  await expect(whole(page)).toHaveAttribute('aria-pressed', 'false')
  await changeHoles(page)
  // the bull fills the target there too, with its middle in the middle
  // it is there at the scale of before for a moment
  let view: string | null = null
  await expect
    .poll(async () => {
      const before = view
      view = await sheet.getAttribute('viewBox')
      return view !== null && view === before
    })
    .toBe(true)
  const { width = 0, height = 0 } = (await sheet.boundingBox()) ?? {}
  const across = Number(((await sheet.getAttribute('viewBox')) ?? '').split(' ')[2])
  expect(across).toBeLessThan(150)
  await sheet.click({ position: { x: width * (0.5 + 8 / across), y: height / 2 } })
  await expect(page.getByRole('button', { name: /^Shot 3 on bull 3: [78]\.\d mm right/ })).toBeVisible()
  await expectAxe(page, 'one bull of a sheet')
  await showAll(page)
  await expect(page.getByText('Bull 3 holds 2 shots, but the rules allow 1. The score counts them all.')).toBeVisible()
  await undo(page).click()
  await expect(page.getByRole('button', { name: /^Shot 3/ })).toHaveCount(0)
})
