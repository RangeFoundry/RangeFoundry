/** A fresh session: what it takes over from the last one, and its controls. */
import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { monthText } from '@rangefoundry/locale-format'
import {
  closeDetails,
  doubleText,
  fileAction,
  fixture,
  goTo,
  openDetails,
  openOldFile,
  pickList,
  readQuestion,
  saveFile,
  start,
  startSession,
} from './app.ts'

const december = monthText(11, 'de')
const setup = (page: Page, label: string) =>
  page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: new RegExp(`^${label}`) })
const chip = (page: Page, group: string, name: string) =>
  page.getByRole('radiogroup', { name: group, exact: true }).getByText(name, { exact: true })
const radio = (page: Page, group: string, name: string) =>
  page.getByRole('radiogroup', { name: group, exact: true }).getByRole('radio', { name, exact: true })
const temperature = (page: Page) => page.getByRole('textbox', { name: 'Temperature (°C)' })
const unreadable = (page: Page) => page.getByRole('dialog', { name: 'Discard the unreadable value?' })

/** The saved session made last. */
async function savedSession(page: Page) {
  await goTo(page, 'Sessions')
  return JSON.parse(await saveFile(page)).sessions.at(-1)
}

async function expectAxe(page: Page): Promise<void> {
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

/** The buttons, fields and chips on the screen under 44 px high or wide. */
const small = (page: Page) =>
  page
    .locator(
      'main button:visible, main input[type="text"]:visible, main .mantine-Chip-label:visible, [data-dates-dropdown] button:visible',
    )
    .evaluateAll((all) =>
      all
        .map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, box: e.getBoundingClientRect() }))
        .filter(({ box }) => box.height < 43.5 || box.width < 43.5)
        .map(({ name, box }) => `${name}: ${box.width} × ${box.height}`),
    )

test('a session without velocities shows no card for them', async ({ page }) => {
  await start(page)
  await startSession(page)
  await expect(page.getByRole('heading', { name: 'Groups' })).toBeVisible()
  await expect(page.getByText('All velocities')).toHaveCount(0)
})

test('minus and plus, chips and the calendar fill in a session, all 44 px and by keyboard', async ({ page }) => {
  await start(page)
  await startSession(page)
  await openDetails(page)
  await page.getByRole('button', { name: 'More: Temperature (°C)' }).click()
  await expect(temperature(page)).toHaveValue('15')
  await page.getByRole('button', { name: 'Less: Temperature (°C)' }).click()
  await page.getByRole('button', { name: 'Less: Temperature (°C)' }).click()
  await expect(temperature(page)).toHaveValue('13')
  await temperature(page).press('ArrowUp')
  await expect(temperature(page)).toHaveValue('14')

  await expect(page.getByRole('radiogroup', { name: 'Wind from' })).toHaveCount(0)
  await chip(page, 'Wind', 'Strong').click()
  await chip(page, 'Wind from', 'NE').click()
  // a note that is one of the choices stays a note
  await page.getByRole('textbox', { name: 'Wind note' }).pressSequentially('calm at noon')
  await expect(radio(page, 'Wind', 'Strong')).toBeChecked()
  await chip(page, 'Light', 'Sunny').click()
  await chip(page, 'Light', 'Sunny').click()
  await expect(radio(page, 'Light', 'Sunny')).not.toBeChecked()
  await radio(page, 'Light', 'Sunny').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await expect(radio(page, 'Light', 'Overcast')).toBeChecked()
  await page.keyboard.press('Space')
  await expect(radio(page, 'Light', 'Overcast')).not.toBeChecked()
  await page.keyboard.press('Space')
  await expectAxe(page)
  expect(await small(page)).toEqual([])

  await page.getByRole('button', { name: /^Date: / }).click()
  await page.getByRole('button', { name: 'Previous month' }).click()
  await expectAxe(page)
  expect(await small(page)).toEqual([])
  // at 320 px the calendar still fits (WCAG 1.4.10)
  if ((page.viewportSize()?.width ?? 0) < 600) await page.setViewportSize({ width: 320, height: 844 })
  await page.waitForTimeout(300)
  const [right, sunday] = await page
    .locator('[data-dates-dropdown]')
    .evaluate((e) => [
      e.getBoundingClientRect().right,
      Math.max(...[...e.querySelectorAll('td')].map((day) => day.getBoundingClientRect().right)),
    ])
  expect(right).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0)
  expect(sunday).toBeLessThanOrEqual(right ?? 0)
  // on a phone that low all of a month shows; in a year one has six weeks
  if ((page.viewportSize()?.width ?? 0) < 600) {
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 320, height: 568 })
    await page.getByRole('button', { name: /^Date: / }).click()
    const month = page.locator('[data-dates-dropdown]')
    for (let n = 0; n < 12; n++) {
      await month.getByRole('button', { name: 'Previous month' }).click()
      await expect
        .poll(() =>
          month.evaluate((e) => {
            const days = [...e.querySelectorAll('td button')].filter((d) =>
              d.checkVisibility({ visibilityProperty: true }),
            )
            const at = days.map((d) => d.getBoundingClientRect())
            return days.length > 27 && at.every((d) => d.top >= 0 && d.bottom <= innerHeight)
          }),
        )
        .toBe(true)
    }
  }
  await page.getByRole('button', { name: /^15 / }).click()
  await closeDetails(page)
  const saved = await savedSession(page)
  expect(saved.date).toMatch(/^\d{4}-\d{2}-15$/)
  expect(saved.conditions).toEqual({ temperature: 287.15, wind: 'strong from NE; calm at noon', light: 'overcast' })
})

test('the distance is stepped to or typed, the one of the discipline comes first', async ({ page }) => {
  await start(page)
  await startSession(page)
  await openDetails(page, 'next')
  await setup(page, 'Discipline').click()
  await page.getByRole('searchbox').fill('m1 carbine 25m')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Use it' }).click()
  await setup(page, 'Distance').click()
  const sheet = page.getByRole('dialog', { name: 'Distance' })
  await expect(sheet.getByRole('region', { name: /^Fits / }).getByRole('button')).toHaveText(['25 m'])
  const field = sheet.getByRole('textbox', { name: 'Another distance (m)' })
  await expect(field).toHaveValue('25')
  await expect(sheet.getByRole('button', { name: 'Set', exact: true })).toBeDisabled()
  const more = sheet.getByRole('button', { name: 'More: Another distance (m)' })
  await more.click()
  await more.click()
  await expect(field).toHaveValue('75')
  await sheet.getByRole('button', { name: 'Less: Another distance (m)' }).click()
  await expectAxe(page)
  await sheet.getByRole('button', { name: 'Set', exact: true }).click()
  await expect(setup(page, 'Distance')).toHaveText(/50 m/)
})

test('a typed distance is kept when its sheet closes, and one that cannot be read asks first', async ({ page }) => {
  await start(page)
  await startSession(page)
  await openDetails(page, 'next')
  await setup(page, 'Distance').click()
  const sheet = page.getByRole('dialog', { name: 'Distance' })
  const field = sheet.getByRole('textbox', { name: 'Another distance (m)' })
  await field.fill('137')
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(setup(page, 'Distance')).toHaveText(/137 m/)

  await setup(page, 'Distance').click()
  await field.fill('13x')
  await page.keyboard.press('Escape')
  await expect(unreadable(page)).toBeVisible()
  await readQuestion(page)
  await unreadable(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(field).toHaveValue('13x')
  await readQuestion(page)
  await page.keyboard.press('Escape')
  await readQuestion(page)
  await unreadable(page).getByRole('button', { name: 'Discard value' }).click()
  await expect(sheet).toHaveCount(0)
  await expect(setup(page, 'Distance')).toHaveText(/137 m/)
})

test('a distance may be typed with its unit, and a text that is none asks also where none was set', async ({
  page,
}) => {
  await start(page)
  await startSession(page)
  await openDetails(page, 'next')
  await setup(page, 'Distance').click()
  const sheet = page.getByRole('dialog', { name: 'Distance' })
  const field = sheet.getByRole('textbox', { name: 'Another distance (m)' })
  await field.fill('abc')
  await page.keyboard.press('Escape')
  await expect(unreadable(page)).toBeVisible()
  await readQuestion(page)
  await unreadable(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(field).toHaveValue('abc')

  // minus and plus go on from a text with a unit
  await field.fill('100 m')
  await sheet.getByRole('button', { name: 'More: Another distance (m)' }).click()
  await expect(field).toHaveValue('125')
  for (const [typed, shown] of [
    ['100 m', /100 m/],
    ['50yd', /45\.7 m/],
    ['50 ft', /15\.2 m/],
  ] as const) {
    if (!(await sheet.isVisible())) await setup(page, 'Distance').click()
    await field.fill(typed)
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await expect(setup(page, 'Distance')).toHaveText(shown)
  }
})

test('an unreadable temperature asks before it is dropped', async ({ page }) => {
  await start(page)
  await startSession(page)
  await openDetails(page)
  await temperature(page).fill('1x')
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect(unreadable(page)).toBeVisible()
  await readQuestion(page)
  await unreadable(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(temperature(page)).toHaveValue('1x')
  await temperature(page).fill('12')
  await closeDetails(page)
  expect((await savedSession(page)).conditions.temperature).toBeCloseTo(285.15, 2)
})

test('the free text of an older session is shown, kept and edited', async ({ page }) => {
  const path = test.info().outputPath('old.shotbook.json')
  const file = JSON.parse(readFileSync(fixture, 'utf8'))
  file.sessions = [file.sessions[0]]
  file.sessions[0].conditions = { temperature: 281.183, wind: 'light, from the left', light: 'low sun' }
  writeFileSync(path, JSON.stringify(file))
  await start(page)
  await openOldFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByRole('heading', { name: 'All velocities' })).toBeVisible()
  await openDetails(page)
  const wind = page.getByRole('textbox', { name: 'Wind note' })
  const light = page.getByRole('textbox', { name: 'Light note' })
  await expect(wind).toHaveValue('light, from the left')
  await expect(light).toHaveValue('low sun')
  // passing through the fields changes nothing
  for (const field of [temperature(page), wind, light]) await field.focus()
  await closeDetails(page)
  await openDetails(page, 'note')
  await page.getByRole('textbox', { name: 'Session note', exact: true }).focus()
  await closeDetails(page)
  const kept = await savedSession(page)
  expect(kept.conditions).toEqual(file.sessions[0].conditions)

  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await openDetails(page)
  await chip(page, 'Wind', 'Light').click()
  await light.fill('')
  await light.pressSequentially('dusk')
  await closeDetails(page)
  expect((await savedSession(page)).conditions).toEqual({
    temperature: 281.183,
    wind: 'light; light, from the left',
    light: 'dusk',
  })
})

test('a session is named at its title: saved as typed, Escape brings the earlier name back, empty is the date again', async ({
  page,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  const title = page.getByRole('heading', { level: 1 })
  const rename = page.getByRole('button', { name: 'Rename session' })
  const field = page.getByRole('textbox', { name: 'Name', exact: true })
  await expect(title).toHaveText('14 November 2026')
  await rename.click()
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('')
  await expectAxe(page)
  await field.fill('  Club final ')
  await field.press('Enter')
  await expect(title).toHaveText('Club final')
  await expect(rename).toBeFocused()
  await expect(page).toHaveTitle('Club final, Shotbook by RangeFoundry')
  await expect(page.getByRole('main').getByText('14 November 2026', { exact: true }).first()).toBeVisible()

  await title.click()
  await field.fill('Wrong')
  await field.press('Escape')
  await expect(title).toHaveText('Club final')
  await rename.click()
  await field.fill('County final')
  // a tap that leaves the field must find its button where it was pressed
  const add = page.getByRole('button', { name: 'Add group' })
  const before = await add.boundingBox()
  await page.getByRole('heading', { name: 'Groups' }).click()
  await expect(title).toHaveText('County final')
  expect((await add.boundingBox())?.y).toBe(before?.y)
  await rename.click()
  await field.fill('')
  await field.press('Escape')
  await expect(title).toHaveText('County final')
  await goTo(page, 'Sessions')
  const named = JSON.parse(await saveFile(page))
  expect([named.version, named.sessions[0].name]).toEqual([5, 'County final'])

  await page.getByRole('link', { name: /County final/ }).click()
  await rename.click()
  // a zero-width space is no name
  await field.fill(' \u200B')
  // one tap leaves the field and adds the group
  await page.getByRole('button', { name: 'Add group' }).click()
  await expect(title).toHaveText(/ Group 4$/)
  await goTo(page, 'Sessions')
  const unnamed = JSON.parse(await saveFile(page))
  expect(unnamed.sessions[0]).not.toHaveProperty('name')
})

/** The names in the copy the browser keeps. */
const storedNames = (page: Page) =>
  page.evaluate(async () => {
    const [info] = await indexedDB.databases()
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(info?.name ?? '')
      request.addEventListener('success', () => resolve(request.result))
      request.addEventListener('error', () => reject(request.error))
    })
    const store = db.objectStoreNames[0] ?? ''
    const all = await new Promise<unknown[]>((resolve, reject) => {
      const request = db.transaction(store).objectStore(store).getAll()
      request.addEventListener('success', () => resolve(request.result))
      request.addEventListener('error', () => reject(request.error))
    })
    db.close()
    return JSON.stringify(all)
  })

for (const way of ['Back', 'a reload', 'a hidden page'] as const)
  test(`a name that is still being typed survives ${way}`, async ({ page }) => {
    await start(page)
    await startSession(page)
    await page.getByRole('button', { name: 'Rename session' }).click()
    const field = page.getByRole('textbox', { name: 'Name', exact: true })
    await field.pressSequentially('Club final')
    if (way === 'Back') {
      await page.goBack()
      await page.getByRole('link', { name: /Club final/ }).click()
    } else {
      // the field keeps the focus: what is stored was stored while it was typed
      await expect(field).toBeFocused()
      await expect.poll(() => storedNames(page)).toContain('Club final')
      if (way === 'a hidden page') {
        await page.evaluate(() => {
          Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
          document.dispatchEvent(new Event('visibilitychange'))
        })
        // the phone ends the app: a new page has only what the browser stored
        const { context, url } = { context: page.context(), url: page.url() }
        await page.close()
        const again = await context.newPage()
        await again.goto(url)
        await expect(again.getByRole('heading', { level: 1 })).toHaveText('Club final')
        return
      }
      await page.reload()
    }
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Club final')
  })

test('a name shows in the list, the group, Compare and beside its date, a long one of a file shortened', async ({
  page,
}) => {
  const path = test.info().outputPath('named.shotbook.json')
  const file = JSON.parse(readFileSync(fixture, 'utf8'))
  const long = 'n'.repeat(3000)
  file.version = 3
  file.sessions[0].name = long
  file.sessions[1].name = 'Club final'
  writeFileSync(path, JSON.stringify(file))
  await start(page)
  await openOldFile(page, path)
  const short = `${'n'.repeat(100)}…`
  await expect(page.getByText(short, { exact: true })).toBeVisible()
  await page.getByRole('link', { name: new RegExp(short) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(short)
  await page.getByRole('button', { name: 'Rename session' }).click()
  const field = page.getByRole('textbox', { name: 'Name', exact: true })
  await expect(field).toHaveValue(long)
  await field.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByRole('region', { name: 'Groups' }).getByRole('link').first().click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText(`${short} Group 1`)
  await goTo(page, 'Compare')
  const list = await pickList(page)
  await expect(list.getByRole('group', { name: /^Club final · 5 December 2026 · / })).toBeVisible()
  await list.getByText('Sessions', { exact: true }).click()
  await expect(list.getByRole('checkbox', { name: /^Club final 5 December 2026 · / })).toBeVisible()
  await expect(list.getByRole('checkbox', { name: new RegExp(`^${short}`) })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(await list.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
  await page.keyboard.press('Escape')
  await goTo(page, 'Sessions')
  expect(JSON.parse(await saveFile(page)).sessions[0].name).toBe(long)
  await startSession(page)
  await page.getByRole('button', { name: 'Rename session' }).click()
  await field.pressSequentially('m'.repeat(105))
  await expect(field).toHaveValue('m'.repeat(100))
})

/** What a field cannot show of its text, px. */
const cut = (field: Locator) =>
  field.evaluate((e: HTMLInputElement) => {
    const style = getComputedStyle(e)
    const canvas = document.createElement('canvas').getContext('2d')
    if (!canvas) throw new Error('no canvas')
    canvas.font = style.font
    const room =
      e.getBoundingClientRect().width - 2 - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight)
    return Math.max(0, canvas.measureText(e.value).width - room)
  })

/** How far an element ends outside the window, px. */
const beyond = (what: Locator) =>
  what.evaluate((e) => Math.max(0, e.getBoundingClientRect().right - document.documentElement.clientWidth))

test('at 200 % text size the numbers between minus and plus are read, and nothing is wider than a phone', async ({
  page,
}) => {
  await start(page)
  await doubleText(page)
  await startSession(page)
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    await openDetails(page)
    await temperature(page).fill('-12.5')
    expect(await cut(temperature(page))).toBe(0)
    await closeDetails(page)
    await openDetails(page, 'next')
    await setup(page, 'Distance').click()
    const sheet = page.getByRole('dialog', { name: 'Distance' })
    const distance = sheet.getByRole('textbox', { name: 'Another distance (m)' })
    await distance.fill('1450')
    const set = sheet.getByRole('button', { name: 'Set', exact: true })
    await set.scrollIntoViewIfNeeded()
    expect([await cut(distance), await beyond(set)]).toEqual([0, 0])
    await page.keyboard.press('Escape')
    await expect(sheet).toHaveCount(0)
    await closeDetails(page)
    await openDetails(page)
    await page.getByRole('button', { name: /^Date: / }).click()
    await page.waitForTimeout(300)
    expect(await beyond(page.getByRole('button', { name: 'Next month' }))).toBe(0)
    expect(await beyond(page.locator('[data-dates-dropdown]'))).toBe(0)
    await expect(page.locator('[data-dates-dropdown] button[aria-pressed="true"]')).toHaveCount(1)
    await page.keyboard.press('Escape')
    await closeDetails(page)
  }
})

test.describe('in German, on a browser in US English', () => {
  test.use({ locale: 'en-US' })
  test('the date and its calendar are in the language of the app', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('shotbook.language', 'de'))
    await page.goto('./')
    await openFileIn(page)
    await page.getByRole('link', { name: /14\. November 2026/ }).click()
    await page.getByRole('button', { name: /^Ort und Wetter / }).click()
    const date = page.getByRole('button', { name: 'Datum: 14. November 2026' })
    await expect(date).toHaveText('14. November 2026')
    await date.click()
    const calendar = page.locator('[data-dates-dropdown]')
    await expect(calendar.getByRole('columnheader').first()).toHaveText('Mo')
    await calendar.getByRole('button', { name: 'Nächster Monat' }).click()
    await expect(calendar.getByText(`${december} 2026`)).toBeVisible()
    await calendar.getByRole('button', { name: `1 ${december} 2026`, exact: true }).click()
    await expect(page.getByRole('button', { name: `Datum: 1. ${december} 2026` })).toBeVisible()
  })
})

/** Opens the fixture in German. */
async function openFileIn(page: Page): Promise<void> {
  await page.evaluate(() => Object.defineProperty(window, 'showOpenFilePicker', { value: undefined }))
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Datei öffnen', 'Aktionen: Sitzungen')
  await (await chooser).setFiles(fixture)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
}
