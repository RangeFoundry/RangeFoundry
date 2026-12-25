import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { addGroup, fixture, goTo, openOldFile, openVelocities, saveFile, start, startSession } from './app.ts'

/** Opens Import in a new group; the sheet. */
async function openImport(page: Page) {
  await start(page)
  await startSession(page)
  await addGroup(page)
  await (await openVelocities(page)).getByRole('button', { name: 'Import' }).click()
  return page.getByRole('dialog', { name: 'Import velocities' })
}

/** Closes the sheet of the velocities, in which Import was opened. */
async function closeVelocities(page: Page) {
  const sheet = page.getByRole('dialog', { name: 'Velocities', exact: true })
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
}

const velocities = (page: Page) => page.getByRole('region', { name: 'Velocities' }).locator('tbody tr td:nth-child(2)')

test('a CSV file: preview, a reading left out, confirm, undo', async ({ page }) => {
  const sheet = await openImport(page)
  const chooser = page.waitForEvent('filechooser')
  await sheet.getByRole('button', { name: 'Open CSV file' }).click()
  await (await chooser).setFiles({
    name: 'string.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Load A\n#,SPEED (MPS),TIME\n1,"810,4",10:01\n2,"812,0",10:02\n3,"640,0",10:03\nAVERAGE,"754,1",\n',
    ),
  })
  await expect(sheet.getByRole('radio', { name: 'm/s', exact: true })).toBeChecked()
  // a decimal point would read no number, so there is no question
  await expect(sheet.getByRole('radio', { name: 'Comma' })).toHaveCount(0)
  // the line of the text, to check the reading against
  await expect(sheet.getByRole('checkbox', { name: /^1: 810\.4 m\/s/ })).toHaveAccessibleDescription(
    'Line: 1,"810,4",10:01',
  )
  await sheet.getByRole('checkbox', { name: /^3: 640 m\/s/ }).uncheck()
  await expect(sheet.getByText('2 velocities', { exact: true })).toBeVisible()
  await sheet.getByText('Left out: 3 lines that are no shot').click()
  await expect(sheet.locator('details').getByText('AVERAGE,"754,1",')).toBeVisible()
  await sheet.getByRole('button', { name: 'Add 2 velocities' }).click()
  await expect(sheet).toBeHidden()
  await expect(velocities(page)).toHaveText(['810', '812'])
  await closeVelocities(page)
  await page.getByRole('main').getByRole('button', { name: 'Undo', exact: true }).click()
  await openVelocities(page)
  await expect(velocities(page)).toHaveCount(0)
})

test('what the text leaves open is asked, and can be changed', async ({ page }) => {
  const sheet = await openImport(page)
  const box = sheet.getByRole('textbox', { name: 'Or paste here' })
  const add = sheet.getByRole('button', { name: /^Add / })
  await box.fill('2,812\n2,807\n2,795')
  // one reading is a likely velocity: chosen, shown, and open to change
  await expect(sheet.getByRole('radio', { name: 'Point' })).toBeChecked()
  await expect(sheet.getByRole('checkbox', { name: /^1: 2812/ })).toBeChecked()
  await expect(sheet.getByText('2,812 is 2812 with a decimal point, 2.812 with a decimal comma.')).toBeVisible()
  await expect(sheet.getByText('Choose the unit first.')).toBeVisible()
  await expect(add).toBeDisabled()
  await sheet.getByRole('radio', { name: 'Comma' }).check()
  await expect(sheet.getByRole('checkbox', { name: /^1: 2\.812/ })).not.toBeChecked()
  await sheet.getByRole('radio', { name: 'Point' }).check()
  await sheet.getByRole('radio', { name: 'ft/s' }).check()
  await expect(add).toBeEnabled()

  // lines that disagree: nothing is chosen
  await box.fill('812,4\n815.1')
  await expect(sheet.getByRole('radio', { name: 'Point' })).not.toBeChecked()
  await expect(sheet.getByRole('radio', { name: 'Comma' })).not.toBeChecked()
  await expect(sheet.getByText('Choose the decimal mark and the unit first.')).toBeVisible()
  await expect(add).toBeDisabled()
  await sheet.getByRole('radio', { name: 'Comma' }).check()
  await expect(sheet.getByText('Shot 2: no velocity in this column, so nothing is added.')).toBeVisible()

  await box.fill('no numbers')
  await expect(sheet.getByRole('alert')).toHaveText(
    /^No velocities were found in this text\. They are read from 30 to 2000 m\/s/,
  )
})

test('one string of several, and a warning when the group has these velocities', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await (await openVelocities(page)).getByRole('button', { name: 'Import' }).click()
  const sheet = page.getByRole('dialog', { name: 'Import velocities' })
  await sheet
    .getByRole('textbox', { name: 'Or paste here' })
    .fill('1,0,805,m/s\n2,0,812,m/s\n3,0,808,m/s\n----\n1,0,860,m/s\n2,0,861,m/s\n----')
  await expect(sheet.getByText('This group already has 5 velocities.')).toBeVisible()
  // held already: named above the button, marked and not ticked, so that they do not count twice
  await expect(sheet.getByText(/^All of these are already in the group/)).toBeInViewport({ ratio: 1 })
  await expect(sheet.getByRole('button', { name: /^Add / })).toBeDisabled()
  const box = sheet.getByRole('textbox', { name: 'Or paste here' })
  const strings = await box.inputValue()
  await box.fill('805 m/s\n812 m/s\n851 m/s')
  await expect(sheet.getByText(/2 of these 3 are already in the group/)).toBeVisible()
  const first = sheet.getByRole('checkbox', { name: /^1: 805/ })
  await expect(first).not.toBeChecked()
  await expect(first).toHaveAccessibleDescription(/^already in the group/)
  await expect(sheet.getByRole('checkbox', { name: /^3: 851/ })).toBeChecked()
  await first.check()
  await expect(sheet.getByRole('button', { name: 'Add 2 velocities' })).toBeEnabled()
  await box.fill(strings)
  await sheet.getByRole('combobox', { name: 'The text has 2 strings. Add one at a time.' }).selectOption('1')
  await expect(sheet.getByText(/already in the group/)).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Add 2 velocities' })).toBeEnabled()
})

test('an ft/s string is stored in m/s, with a missed reading named', async ({ page }) => {
  const sheet = await openImport(page)
  await sheet
    .getByRole('textbox', { name: 'Or paste here' })
    .fill('#,SPEED (FPS),KE (FT-LB),POWER FACTOR (KGR⋅FT/S)\n1,2812,2430.1,405.2\n2,,2424.0,404.7\n3,2807.5,2428,405')
  await expect(sheet.getByRole('combobox', { name: 'Column with the velocities' })).toHaveValue('1')
  await expect(sheet.getByRole('radio', { name: 'ft/s' })).toBeChecked()
  await expect(sheet.getByText('Shot 2: no velocity in this column, so nothing is added.')).toBeVisible()
  await expect(sheet.getByText('2809.8 ft/s')).toBeVisible()
  await sheet.getByRole('button', { name: 'Add 2 velocities' }).click()
  await expect(sheet).toBeHidden()
  await closeVelocities(page)
  await goTo(page, 'Sessions')
  const [first, second] = JSON.parse(await saveFile(page)).sessions[0].groups[0].velocities
  expect(first.velocity).toBeCloseTo(857.0976, 9)
  expect(second.velocity).toBeCloseTo(855.726, 9)
})

test('a comma that can be read both ways is asked, and nothing is offered before', async ({ page }) => {
  const sheet = await openImport(page)
  const add = sheet.getByRole('button', { name: /^Add / })
  await sheet.getByRole('textbox', { name: 'Or paste here' }).fill('1,812\n2,815')
  const question = sheet.getByRole('radiogroup', { name: 'What is 1,812?' })
  await expect(question.getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(add).toHaveCount(0)
  await question.getByRole('radio', { name: 'One number' }).check()
  await expect(sheet.getByRole('checkbox', { name: /^1: 1812/ })).toBeChecked()
  await question.getByRole('radio', { name: 'Shot 1, 812' }).check()
  await expect(sheet.getByRole('checkbox', { name: /^2: 815/ })).toBeChecked()
  await expect(add).toBeDisabled()
  await sheet.getByRole('radio', { name: 'm/s', exact: true }).check()
  await expect(add).toBeEnabled()
})

test('ticks follow the unit, those set by hand stay, and another decimal mark starts anew', async ({ page }) => {
  const sheet = await openImport(page)
  const box = sheet.getByRole('textbox', { name: 'Or paste here' })
  const add = sheet.getByRole('button', { name: /^Add / })
  await box.fill('2,812\n2,807\n2,795')
  const first = sheet.getByRole('checkbox', { name: /^1: / })
  const second = sheet.getByRole('checkbox', { name: /^2: / })
  await second.uncheck()
  // 2812 m/s is no likely velocity
  await sheet.getByRole('radio', { name: 'm/s', exact: true }).check()
  await expect(first).not.toBeChecked()
  await expect(sheet.getByText(/not a likely velocity in m\/s/)).toHaveCount(3)
  await expect(add).toBeDisabled()
  await sheet.getByRole('radio', { name: 'ft/s' }).check()
  await expect(first).toBeChecked()
  await expect(second).not.toBeChecked()
  await sheet.getByRole('radio', { name: 'Comma' }).check()
  await sheet.getByRole('radio', { name: 'Point' }).check()
  await expect(second).toBeChecked()
})

test('a line that may be a summary is not ticked, and says why', async ({ page }) => {
  const sheet = await openImport(page)
  const rows = ['Load,Shot,Speed (fps)', 'A,1,2800', 'A,2,2810', 'Moyenne,3,2805']
  await sheet.getByRole('textbox', { name: 'Or paste here' }).fill(rows.join('\n'))
  const summary = sheet.getByRole('checkbox', { name: /^3: 2805 ft\/s/ })
  await expect(summary).not.toBeChecked()
  await expect(summary).toHaveAccessibleDescription('may be a summary, not a shot. Line: Moyenne,3,2805')
  await expect(sheet.getByRole('button', { name: 'Add 2 velocities' })).toBeEnabled()
  await summary.check()
  await expect(sheet.getByRole('button', { name: 'Add 3 velocities' })).toBeEnabled()
})

test('a velocity the group holds and a possible summary both start unticked', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await (await openVelocities(page)).getByRole('button', { name: 'Import' }).click()
  const sheet = page.getByRole('dialog', { name: 'Import velocities' })
  // the group holds one 805: that is the shot, not the summary before it
  const rows = ['Load,Shot,Speed (m/s)', 'A,1,851', 'A,2,860', 'Moyenne,3,805', 'B,4,805', 'B,5,861']
  await sheet.getByRole('textbox', { name: 'Or paste here' }).fill(rows.join('\n'))
  const summary = sheet.getByRole('checkbox', { name: /^3: 805/ })
  const held = sheet.getByRole('checkbox', { name: /^4: 805/ })
  await expect(summary).not.toBeChecked()
  await expect(summary).toHaveAccessibleDescription(/^may be a summary/)
  await expect(held).not.toBeChecked()
  await expect(held).toHaveAccessibleDescription(/^already in the group/)
  await expect(sheet.getByRole('checkbox', { name: /^1: 851/ })).toBeChecked()
  await expect(sheet.getByText(/1 of these 5 is already in the group/)).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Add 3 velocities' })).toBeEnabled()
})

test('a cold bore mark of the text is only a suggestion until it is ticked', async ({ page }) => {
  const sheet = await openImport(page)
  const rows = ['Shot,Speed (m/s),Cold bore', '1,790,Yes', '2,812,', '3,808,', '4,810,']
  await sheet.getByRole('textbox', { name: 'Or paste here' }).fill(rows.join('\n'))
  const mark = sheet.getByRole('checkbox', { name: 'Mark shot 1 as cold bore' })
  await expect(mark).not.toBeChecked()
  await expect(mark).toHaveAccessibleDescription(/does not count in mean and SD/)
  await expect(sheet.getByText('805.0 m/s')).toBeVisible()
  await expect(sheet.getByText(/^Your chronograph may show a slightly smaller SD/)).toBeVisible()
  await mark.check()
  await expect(sheet.getByText('810.0 m/s')).toBeVisible()
  await expect(sheet.getByText('Cold bore, not in the string: 790.0 m/s')).toBeVisible()
  // a shot that is not added has no mark to take over
  const first = sheet.getByRole('checkbox', { name: /^1: 790/ })
  await first.uncheck()
  await expect(mark).toHaveCount(0)
  await first.check()
  await sheet.getByRole('button', { name: 'Add 4 velocities' }).click()
  await expect(sheet).toBeHidden()
  await closeVelocities(page)
  await goTo(page, 'Sessions')
  expect(JSON.parse(await saveFile(page)).sessions[0].groups[0].velocities).toEqual([
    { velocity: 790, coldBore: true },
    { velocity: 812 },
    { velocity: 808 },
    { velocity: 810 },
  ])
})

test('without a tick the marked shot is added like the others, and one velocity has no note about the SD', async ({
  page,
}) => {
  const sheet = await openImport(page)
  const box = sheet.getByRole('textbox', { name: 'Or paste here' })
  await box.fill('812 m/s')
  await expect(sheet.getByText('812.0 m/s')).toBeVisible()
  await expect(sheet.getByText(/smaller SD/)).toHaveCount(0)
  await box.fill('Shot,Speed (m/s),Cold bore\n1,790,Yes\n2,812,')
  await sheet.getByRole('button', { name: 'Add 2 velocities' }).click()
  await expect(sheet).toBeHidden()
  await closeVelocities(page)
  await goTo(page, 'Sessions')
  expect(JSON.parse(await saveFile(page)).sessions[0].groups[0].velocities).toEqual([
    { velocity: 790 },
    { velocity: 812 },
  ])
})

test('two units in one column cannot be added, and too long a text says so in the sheet', async ({ page }) => {
  const sheet = await openImport(page)
  const box = sheet.getByRole('textbox', { name: 'Or paste here' })
  await box.fill('812 m/s\n2664 fps')
  await sheet.getByRole('radio', { name: 'ft/s' }).check()
  await expect(sheet.getByRole('alert')).toHaveText(/^This column has both m\/s and ft\/s/)
  await expect(sheet.getByRole('button', { name: /^Add / })).toBeDisabled()
  await box.fill('Shot;Speed (m/s)\n1;2812 fps\n2;2807 fps')
  await expect(sheet.getByText(/^The heading and the values name different units/)).toBeVisible()
  await expect(sheet.getByText('Choose the unit first.')).toBeVisible()

  const chooser = page.waitForEvent('filechooser')
  await sheet.getByRole('button', { name: 'Open CSV file' }).click()
  const buffer = Buffer.from('812\n'.repeat(250_000))
  await (await chooser).setFiles({ name: 'long.csv', mimeType: 'text/csv', buffer })
  await expect(sheet.getByRole('alert')).toHaveText(/^This has more than 5000 lines/)
})

test('the add button stays in view over a long string', async ({ page }) => {
  const sheet = await openImport(page)
  await sheet.getByRole('textbox', { name: 'Or paste here' }).fill(`Velocity (m/s)\n${'812\n'.repeat(100)}`)
  await expect(sheet.getByRole('button', { name: 'Add 100 velocities' })).toBeInViewport({ ratio: 1 })
})

test('a long line without spaces wraps on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 })
  const sheet = await openImport(page)
  const line = '0001;805;796;787;778;769;761;3240;3168;3097;3026;2957;2896;10.0;03-03-2026;10:01:02;0.000'
  await sheet
    .getByRole('textbox', { name: 'Or paste here' })
    .fill(`Shot ID;V0;V10;V20;V30;V40;V50;Ke0;Ke10;Ke20;Ke30;Ke40;Ke50;Weight;Date;Time;Offset\n${line}`)
  await expect(sheet.getByText(`Line: ${line}`)).toBeVisible()
  expect(await sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`the import sheet passes axe and does not scroll sideways (${colorScheme})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme })
    const sheet = await openImport(page)
    await sheet.getByRole('textbox', { name: 'Or paste here' }).fill('Shot;Velocity\n1;812,4\n2;8,1\n3;ERR\n4;809,9')
    await sheet.getByRole('radio', { name: 'Comma' }).check()
    await sheet.getByRole('radio', { name: 'm/s', exact: true }).check()
    const heights = await sheet
      .locator('button, select')
      .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
    await page.waitForTimeout(300)
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    expect(await sheet.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    await page.setViewportSize({ width: page.viewportSize()?.width ?? 390, height: 1900 })
    await page.screenshot({ path: info.outputPath('import.png') })
  })
