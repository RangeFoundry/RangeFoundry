/** The session cards, their actions, and one session as a file. */
import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { de } from '../../../packages/texts/src/text-de.ts'
import { fileAction, fixture, openFile, openOldFile, saveFile, sessionAction, start } from './app.ts'

const card = (page: Page, name: RegExp) => page.getByRole('link', { name })
const novemberCard = (page: Page) => card(page, /14 November 2026/)

const label = '14 November 2026, Club range'
const choose = (page: Page, action: Parameters<typeof sessionAction>[2]) => sessionAction(page, label, action)

/** Saves the session of 14 November as a file; its path and name. */
async function saveOne(page: Page): Promise<{ path: string; name: string }> {
  const download = page.waitForEvent('download')
  await choose(page, 'Save as file')
  const file = await download
  const path = test.info().outputPath('one.shotbook.json')
  await file.saveAs(path)
  return { path, name: file.suggestedFilename() }
}

for (const colorScheme of ['light', 'dark'] as const)
  test(`a card shows its hover, press and focus (${colorScheme})`, async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'a finger does not hover')
    await page.emulateMedia({ colorScheme })
    await start(page)
    await openOldFile(page, fixture)
    const link = novemberCard(page)
    // the discipline and faces are loaded, so the card has its height
    await expect(link.getByText(/\d\sin tenths/)).toBeVisible()
    const look = () =>
      link.evaluate((e) => {
        const { backgroundColor, borderTopColor, outlineStyle, cursor } = getComputedStyle(e)
        return { backgroundColor, borderTopColor, outlineStyle, cursor }
      })
    // the last click may have left the pointer on the card
    await page.mouse.move(0, 0)
    const rest = await look()
    await link.hover()
    const hover = await look()
    expect(hover.cursor).toBe('pointer')
    expect(hover.backgroundColor).not.toBe(rest.backgroundColor)
    expect(hover.borderTopColor).not.toBe(rest.borderTopColor)
    await page.screenshot({ path: info.outputPath(`hover-${colorScheme}.png`) })
    await page.mouse.down()
    expect((await look()).backgroundColor).not.toBe(hover.backgroundColor)
    // let go elsewhere: no click
    await page.mouse.move(0, 0)
    await page.mouse.up()

    await page.getByRole('button', { name: 'Save file' }).focus()
    for (let i = 0; i < 9 && !(await link.evaluate((e) => e === document.activeElement)); i++)
      await page.keyboard.press('Tab')
    expect(rest.outlineStyle).toBe('none')
    expect((await look()).outlineStyle).toBe('solid')
    await page.screenshot({ path: info.outputPath(`focus-${colorScheme}.png`) })
    await page.keyboard.press('Enter')
    await expect(page.getByRole('heading', { name: '14 November 2026', level: 1 })).toBeVisible()
  })

test('the actions are on the card, beside its link, 44 px high, and pass axe', async ({ page }, info) => {
  await start(page)
  await openOldFile(page, fixture)
  const phone = info.project.name === 'phone'
  const item = page.getByRole('listitem').filter({ has: novemberCard(page) })
  await expect(novemberCard(page).getByRole('button')).toHaveCount(0)
  const buttons = item.getByRole('button')
  await expect(buttons).toHaveCount(phone ? 1 : 2)
  for (const button of await buttons.all()) {
    await expect(button).toBeInViewport()
    const box = await button.boundingBox()
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44)
  }
  // no text of the card lies under them
  const left = (await buttons.first().boundingBox())?.x ?? 0
  const ends = await novemberCard(page)
    .locator('p')
    .evaluateAll((lines) => lines.map((e) => e.getBoundingClientRect().right))
  expect(Math.max(...ends)).toBeLessThanOrEqual(left)
  // by keyboard: the card, then its actions
  await novemberCard(page).focus()
  await page.keyboard.press('Tab')
  await expect(buttons.first()).toBeFocused()
  if (!phone) await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  await page.screenshot({ path: info.outputPath('actions.png') })
  await expect(page.getByRole('dialog', { name: label }).getByRole('button')).toHaveText([
    '',
    // a button of its own where there is room
    ...(phone ? ['Compare'] : []),
    'Save as file',
    'Save shots as CSV',
    'Duplicate',
    'Delete',
  ])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('duplicate and delete, each with an Undo', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  const onList = () => expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  await choose(page, 'Duplicate')
  await expect(novemberCard(page)).toHaveCount(2)
  await onList()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(novemberCard(page)).toHaveCount(1)

  await choose(page, 'Delete')
  const dialog = page.getByRole('dialog', { name: 'Delete this session?' })
  await expect(dialog).toContainText(label)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await onList()
  await expect(novemberCard(page)).toHaveCount(1)
  await choose(page, 'Delete')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Session deleted.')).toBeVisible()
  await expect(novemberCard(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(novemberCard(page)).toHaveCount(1)

  // from the session itself: the list shows the Undo
  await novemberCard(page).click()
  await expect(page.getByRole('heading', { name: '14 November 2026', level: 1 })).toBeVisible()
  await choose(page, 'Delete')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeFocused()
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(novemberCard(page)).toHaveCount(1)
})

test('after Cancel in the delete question the focus is on the button that asked', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  const item = page.getByRole('listitem').filter({ has: novemberCard(page) })
  const dialog = page.getByRole('dialog', { name: 'Delete this session?' })
  for (const cancel of [
    () => page.keyboard.press('Escape'),
    () => dialog.getByRole('button', { name: 'Cancel' }).click(),
  ]) {
    await choose(page, 'Delete')
    await expect(dialog).toBeVisible()
    // the sheet it came from is gone
    await expect(page.getByRole('dialog')).toHaveCount(1)
    await cancel()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(100)
    await expect(item.getByRole('button', { name: `Actions: ${label}`, exact: true })).toBeFocused()
  }
})

test('one session goes to a file, and into a list that has other sessions', async ({ page }, info) => {
  await start(page)
  await openOldFile(page, fixture)
  const { path, name } = await saveOne(page)
  // an action does not open the session
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  expect(name).toBe('2026-11-14 Club range s1.shotbook.json')
  // the same as in the file of all sessions
  const all = JSON.parse(await saveFile(page))
  expect(all.sessions).toHaveLength(2)
  expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ ...all, sessions: [all.sessions[0]] })
  // the file of all sessions stays the one it was
  await expect(page.getByText('Saved to two-sessions.shotbook.json')).toBeVisible()

  // it is here already: nothing changes without an answer
  const dialog = page.getByRole('dialog', { name: 'This session is already on this device' })
  await openFile(page, path)
  await expect(dialog).toContainText('14 November 2026, Club range')
  await page.waitForTimeout(300)
  await page.screenshot({ path: info.outputPath('same.png') })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  const opener = info.project.name === 'phone' ? 'Actions: Sessions' : 'Open file'
  await expect(page.getByRole('button', { name: opener, exact: true })).toBeFocused()
  await expect(novemberCard(page)).toHaveCount(1)
  // what differs is said in numbers
  const fewer = info.outputPath('fewer.shotbook.json')
  const [{ groups }] = all.sessions
  writeFileSync(fewer, JSON.stringify({ ...all, sessions: [{ ...all.sessions[0], groups: groups.slice(1) }] }))
  await openFile(page, fewer)
  await expect(dialog).toContainText('In the file: 2 groups, 10 shots')
  await expect(dialog).toContainText('Here: 3 groups, 15 shots')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await openFile(page, path)
  await dialog.getByRole('button', { name: 'Keep both' }).click()
  await expect(novemberCard(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(novemberCard(page)).toHaveCount(1)
  await openFile(page, path)
  await dialog.getByRole('button', { name: 'Replace' }).click()
  await expect(page.getByText('Session replaced with the one from the file.')).toBeVisible()
  await expect(novemberCard(page)).toHaveCount(1)

  // it is not here: it is added, and the others stay
  await choose(page, 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(novemberCard(page)).toHaveCount(0)
  await openFile(page, path)
  await expect(page.getByText('Session added from the file.')).toBeVisible()
  await expect(novemberCard(page)).toHaveCount(1)
  await expect(card(page, /5 December 2026/)).toHaveCount(1)
})

test('the shots of one session, and of all, as a CSV file for a spreadsheet', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  const rowsOf = async (press: () => Promise<void>) => {
    const download = page.waitForEvent('download')
    await press()
    const file = await download
    const bytes = readFileSync(await file.path())
    // the byte-order mark, by which a spreadsheet reads umlauts
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    const rows = bytes.toString('utf8').trimEnd().split('\r\n').slice(1)
    return { name: file.suggestedFilename(), rows }
  }
  const one = await rowsOf(() => choose(page, 'Save shots as CSV'))
  expect(one.name).toBe('2026-11-14 Club range s1.csv')
  expect(new Set(one.rows.map((r) => r.split(',')[1]))).toEqual(new Set(['2026-11-14']))
  const all = await rowsOf(() => fileAction(page, 'Save shots as CSV'))
  expect(all.name).toMatch(/^shotbook-\d{4}-\d\d-\d\d\.csv$/)
  expect(all.rows.length).toBeGreaterThan(one.rows.length)
  expect(all.rows).toEqual(expect.arrayContaining(one.rows))

  // a German spreadsheet parts cells at semicolons and reads decimal commas
  await page.evaluate(() => localStorage.setItem('shotbook.language', 'de'))
  await page.reload()
  const german = await rowsOf(() => fileAction(page, de['file.csv'], 'Aktionen: Sitzungen'))
  const cells = german.rows.map((r) => r.split(';'))
  expect(new Set(cells.map((c) => c.length))).toEqual(new Set([26]))
  expect(cells.map((c) => c[9]?.replace(',', '.'))).toEqual(all.rows.map((r) => r.split(',')[9]))
  expect(german.rows.join()).toMatch(/;-?\d+,\d+;/)
})
