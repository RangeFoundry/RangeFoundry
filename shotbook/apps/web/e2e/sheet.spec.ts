/** The one window of the pickers and editors: whole on the screen, with a gap around it on a wide one. */
import { expect, type Locator, type Page, test } from '@playwright/test'
import {
  closeSetup,
  fixture,
  groupAction,
  openDetails,
  openOldFile,
  openSetup,
  openValues,
  openVelocities,
  readQuestion,
  sessionAction,
  start,
  velocitiesRow,
} from './app.ts'

/** Checks the open window, and closes it. */
async function expectWhole(page: Page, name: string): Promise<void> {
  // the newest, where it opened over another
  const sheet = page.getByRole('dialog').last()
  await expect(sheet).toBeVisible()
  // it slides or grows in
  await page.waitForTimeout(400)
  const opened = await page.getByRole('dialog').count()
  const box = await sheet.boundingBox()
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 }
  if (!box) throw new Error(`${name}: no box`)
  const gap = width >= 768 ? 16 : 0
  expect(box.x, name).toBeGreaterThanOrEqual(gap)
  expect(box.y, name).toBeGreaterThanOrEqual(16)
  expect(box.x + box.width, name).toBeLessThanOrEqual(width - gap)
  expect(box.y + box.height, name).toBeLessThanOrEqual(height - gap)
  if (gap === 0) expect(box.y + box.height, `${name} stands on the bottom edge`).toBeCloseTo(height, 0)
  // the title and the close button stay when the content scrolls
  await sheet.evaluate((e) => e.scrollTo(0, e.scrollHeight))
  await expect(sheet.getByRole('heading').first(), name).toBeInViewport()
  await expect(sheet.getByRole('button', { name: 'Close' }), name).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(opened - 1)
}

test('every window lies inside the screen', async ({ page }, info) => {
  const sizes =
    info.project.name === 'phone'
      ? [{ width: 390, height: 844 }]
      : [
          { width: 1254, height: 950 },
          { width: 1254, height: 700 },
        ]
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  const setup = page.getByRole('group', { name: 'Setup' })
  await openValues(page)
  const windows: [string, Locator][] = [
    ...['Cartridge', 'Target face', 'Distance', 'Discipline'].map((label): [string, Locator] => [
      label,
      setup.getByRole('button', { name: new RegExp(`^${label}`) }),
    ]),
    ['shot', page.getByRole('button', { name: 'Edit shot 1', exact: true })],
    ['velocities', velocitiesRow(page)],
    ['shot by X and Y', page.getByRole('button', { name: 'Add by X and Y' })],
  ]
  for (const size of sizes) {
    await page.setViewportSize(size)
    await groupAction(page, 'Rename group')
    await expectWhole(page, `rename at ${size.width} × ${size.height}`)
    for (const [name, button] of windows) {
      if (['shot', 'velocities', 'shot by X and Y'].includes(name)) await closeSetup(page)
      else await openSetup(page)
      await button.click()
      await expectWhole(page, `${name} at ${size.width} × ${size.height}`)
    }
  }
})

test('Done is in view in a sheet longer than the screen', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  for (const size of [
    { width: 1280, height: 800 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size)
    await openDetails(page)
    const done = page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true })
    await expect(done, `at ${size.width} × ${size.height}`).toBeInViewport({ ratio: 1 })
    await readQuestion(page)
    await done.click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
})

test('Back closes a window and stays on the screen', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  const heading = page.getByRole('heading', { name: 'Group 1', level: 1 })
  const setup = page.getByRole('group', { name: 'Setup' })
  await openValues(page)
  const pick = (label: string) => async () => {
    await openSetup(page)
    await setup.getByRole('button', { name: new RegExp(`^${label}`) }).click()
  }
  const windows: [string, () => Promise<void>][] = [
    ['Cartridge', pick('Cartridge')],
    ['Distance', pick('Distance')],
    ['Rename group', () => groupAction(page, 'Rename group')],
    ['Velocities', () => velocitiesRow(page).click()],
    ['Add by X and Y', () => page.getByRole('button', { name: 'Add by X and Y' }).click()],
  ]
  for (const [name, open] of windows) {
    await open()
    await expect(page.getByRole('dialog', { name })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('dialog', { name })).toHaveCount(0)
    // one Back closes one window: on a phone the setup is still open
    await closeSetup(page)
    await expect(heading).toBeVisible()
  }
  // with no window open, Back leaves the group
  await page.goBack()
  await expect(heading).toHaveCount(0)
})

test('Back closes a question and the calendar, and stays on the screen', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  const heading = page.getByRole('heading', { name: '14 November 2026', level: 1 })
  await expect(heading).toBeVisible()
  await sessionAction(page, '14 November 2026, Club range', 'Delete')
  await expect(page.getByRole('dialog', { name: 'Delete this session?' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(heading).toBeVisible()
  await openDetails(page)
  const date = page.getByRole('button', { name: /^Date: / })
  const calendar = page.locator('[data-dates-dropdown]')
  for (const close of ['Back', 'a day']) {
    await date.click()
    await expect(calendar).toBeVisible()
    if (close === 'Back') await page.goBack()
    else await calendar.getByRole('button', { name: /^14 / }).click()
    await expect(calendar).toHaveCount(0)
    await expect(date).toBeVisible()
    if (close === 'Back') await expect(date).toBeFocused()
  }
  // the sheet they are in on a phone goes with the next one
  if (await page.getByRole('dialog').isVisible()) await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(heading).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
})

test('Forward goes on and closes the window on the way', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: '14 November 2026', level: 1 })).toBeVisible()
  await sessionAction(page, '14 November 2026, Club range', 'Delete')
  await expect(page.getByRole('dialog', { name: 'Delete this session?' })).toBeVisible()
  await page.goForward()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a typed address goes there and closes the window on the way', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await groupAction(page, 'Rename group')
  // by its name: the menu before it can still be closing
  await expect(page.getByRole('dialog', { name: 'Rename group' })).toBeVisible()
  await page.evaluate(() => {
    location.hash = '#/settings'
  })
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('an import asks before it drops its text', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await openVelocities(page)
  await page.getByRole('button', { name: 'Import' }).click()
  const sheet = page.getByRole('dialog', { name: 'Import velocities' })
  const question = page.getByRole('dialog', { name: 'Discard the text?' })
  const text = sheet.getByRole('textbox')
  await text.fill('801')
  const ways = [() => page.goBack(), () => sheet.getByRole('button', { name: 'Close' }).click()]
  for (const close of ways) {
    await close()
    await expect(question).toBeVisible()
    await page.goBack()
    await expect(question).toHaveCount(0)
    await expect(text).toHaveValue('801')
  }
  await page.keyboard.press('Escape')
  // the same key press does not answer the question, the next one does
  await page.waitForTimeout(400)
  await expect(question).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question).toHaveCount(0)
  await page.keyboard.press('Escape')
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(sheet).toHaveCount(0)
  await page.getByRole('button', { name: 'Import' }).click()
  await expect(text).toHaveValue('')
})

test('the window with the name of the group says that it saves as you type, and Done closes them', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await groupAction(page, 'Rename group')
  const sheet = page.getByRole('dialog', { name: 'Rename group' })
  await expect(sheet.getByText('Saved as you type.')).toBeVisible()
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Cold group')
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Cold group', level: 1 })).toBeVisible()
})

// WebKit counts each tap as a first one
test('the second tap of the one that saves a shot does not press the bottom bar @webkit', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await openValues(page)
  for (const wait of [100, 200]) {
    await page.getByRole('button', { name: 'Edit shot 1', exact: true }).click()
    await readQuestion(page)
    const box = await page.getByRole('dialog').getByRole('button', { name: 'Done', exact: true }).boundingBox()
    if (!box) throw new Error('Done has no box')
    const at = [box.x + box.width / 2, box.y + box.height / 2] as const
    // each tap reaches the page some 50 ms late, more on a slow machine, and from 350 ms on the second is meant
    await Promise.all([page.touchscreen.tap(...at), page.waitForTimeout(wait)])
    await page.touchscreen.tap(...at)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await readQuestion(page)
    await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  }
})

test('the window stays above the keyboard of a phone', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a desktop has no keyboard on the screen')
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await groupAction(page, 'Rename group')
  await page.waitForTimeout(400)
  // Playwright shows no keyboard: the visual viewport as a phone reports it with one
  await page.evaluate(() => {
    if (!window.visualViewport) throw new Error('no visual viewport')
    Object.defineProperty(window.visualViewport, 'height', { value: 400 })
    Object.defineProperty(window.visualViewport, 'offsetTop', { value: 60 })
    window.visualViewport.dispatchEvent(new Event('resize'))
  })
  const box = await page.getByRole('dialog', { name: 'Rename group' }).boundingBox()
  expect(box?.y).toBeGreaterThanOrEqual(60)
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(460)
})
