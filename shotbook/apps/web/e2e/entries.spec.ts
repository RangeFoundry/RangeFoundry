import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import {
  closeDetails,
  editEntry,
  fillPlace,
  fixture,
  goTo,
  goToGroup,
  openFile,
  openOldFile,
  openValues,
  openVelocities,
  pick,
  saveFile,
  start,
  startSession,
  typeShots,
  velocitiesRow,
} from './app.ts'

async function newGroup(page: Page, place: string): Promise<void> {
  await startSession(page)
  await fillPlace(page, place)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
}

/** Types a list of velocities, and adds it. */
async function addVelocities(page: Page, text: string): Promise<void> {
  const sheet = await openVelocities(page)
  await sheet.getByRole('textbox', { name: 'Velocities (m/s)' }).fill(text)
  await sheet.getByRole('button', { name: /^Add \d+$/ }).click()
  await closeDetails(page)
}

const card = (page: Page) => page.getByRole('region', { name: 'All values' })

/** The only group of the saved file. */
async function savedGroup(page: Page) {
  await goTo(page, 'Sessions')
  return JSON.parse(await saveFile(page)).sessions[0].groups[0]
}

test('a chronograph string alone: a list of velocities, their statistics, no size', async ({ page }) => {
  await start(page)
  await newGroup(page, 'String')
  await addVelocities(page, '800\n810 850')
  await openValues(page)
  const all = await openVelocities(page)
  await expect(all.locator('tbody tr')).toHaveCount(3)

  // the typing mistake is corrected in place
  await all.getByRole('button', { name: 'Edit velocity 3' }).click()
  const sheet = page.getByRole('dialog', { name: 'Velocity 3' })
  await sheet.getByRole('textbox', { name: 'Velocity (m/s)' }).fill('805')
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
  await editEntry(page, 'velocity 1', 'Delete')
  await expect(all.locator('tbody tr')).toHaveCount(2)
  await all.getByRole('button', { name: 'Undo delete' }).click()
  await expect(all.locator('tbody tr')).toHaveCount(3)
  await closeDetails(page)
  await expect(velocitiesRow(page)).toHaveText(/3 · mean 805 m\/s/)
  await expect(card(page).getByText('805 m/s')).toBeVisible()
  await expect(card(page).getByText('3 velocities')).toBeVisible()
  await expect(card(page).getByText('0.00 mm')).toHaveCount(0)

  const group = await savedGroup(page)
  expect(group.shots).toEqual([])
  expect(group.velocities).toEqual([{ velocity: 800 }, { velocity: 810 }, { velocity: 805 }])
  await expect(page.getByRole('link', { name: /String/ })).toContainText('3 velocities')
})

test('the shot editor has no velocity, and a flyer leaves the velocities alone', async ({ page }) => {
  await start(page)
  await newGroup(page, 'Pair')
  await typeShots(page, ['1', '2'], ['3', '4'])
  await addVelocities(page, '790 812.5')
  await openValues(page)
  await page.getByRole('button', { name: 'Edit shot 1' }).click()
  const sheet = page.getByRole('dialog', { name: 'Shot 1' })
  // X and Y
  await expect(sheet.getByRole('textbox')).toHaveCount(2)
  await sheet.getByRole('checkbox', { name: 'Flyer: shown, not counted' }).check()
  await sheet.getByRole('button', { name: 'Done' }).click()
  await openValues(page)
  await expect(card(page).getByText('1 excluded')).toBeVisible()
  await expect(card(page).getByText('2 velocities')).toBeVisible()
  expect(await savedGroup(page)).toMatchObject({
    shots: [{ x: 0.001, y: 0.002, excluded: true }, { x: 0.003 }],
    velocities: [{ velocity: 790 }, { velocity: 812.5 }],
  })
})

test('the row buttons and Delete are within reach, and the sheet passes axe', async ({ page }, info) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  await addVelocities(page, '801')
  const width = page.viewportSize()?.width ?? 0
  for (const button of await page.getByRole('button', { name: /^Edit / }).all()) {
    const box = await button.boundingBox()
    expect(box && box.x + box.width).toBeLessThanOrEqual(width)
    expect(box?.height).toBeGreaterThanOrEqual(44)
  }
  await page.screenshot({ path: info.outputPath('entries.png'), fullPage: true })
  await openValues(page)
  await page.getByRole('button', { name: 'Edit shot 1' }).click()
  await expect(
    page.getByRole('dialog', { name: 'Shot 1' }).getByRole('button', { name: 'Delete', exact: true }),
  ).toBeInViewport({
    ratio: 1,
  })
  await page.waitForTimeout(300)
  await page.screenshot({ path: info.outputPath('sheet.png') })
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
})

test('Compare takes a chronograph string beside a shot group', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await newGroup(page, 'String')
  await addVelocities(page, '800, 810, 805')
  await goTo(page, 'Compare')
  await pick(page, 'Groups', /Group 3/, [/String/, /Group 1/])
  await expect(page.getByRole('row', { name: /^Shots \d+ 0 ?−\d+$/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Velocity mean \(m\/s\) .*805/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Mean radius .*–$/ })).toBeVisible()
})

/** Opens a file with `groups` on the 50 m rifle face, and the first group. */
async function openGroup(page: Page, info: TestInfo, ...groups: object[]): Promise<void> {
  const path = info.outputPath('groups.shotbook.json')
  const base = { faceId: 'issf-50m-rifle', aim: { x: 0, y: 0 }, shots: [] }
  const full = groups.map((g, i) => ({ id: `g${i}`, name: `Group ${i + 1}`, ...base, ...g }))
  const sessions = [{ id: 's', date: '2026-11-14', distance: 50, groups: full }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
}

const undo = (page: Page) => page.getByRole('button', { name: 'Undo', exact: true })
const shots = [
  { x: 0.001, y: 0.002 },
  { x: 0.003, y: 0.004 },
]

for (const [way, close] of Object.entries({
  X: (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'Close' }).click(),
  Escape: (page: Page) => page.keyboard.press('Escape'),
  Back: (page: Page) => page.goBack(),
}))
  test(`closing the sheet with ${way} keeps the edit, as one step for Undo`, async ({ page }, info) => {
    await start(page)
    await openGroup(page, info, { shots })
    await openValues(page)
    await page.getByRole('button', { name: 'Edit shot 1' }).click()
    const sheet = page.getByRole('dialog', { name: 'Shot 1' })
    await sheet.getByRole('textbox', { name: 'X (mm)' }).fill('5')
    await sheet.getByRole('textbox', { name: 'Y (mm)' }).fill('6')
    await sheet.getByRole('checkbox', { name: 'Flyer: shown, not counted' }).check()
    await close(page)
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
    await expect(page.getByRole('row', { name: /^1 .*5\.00 6\.00 / })).toBeVisible()
    await expect(page.getByRole('checkbox', { name: 'Flyer: do not count shot 1' })).toBeChecked()
    await undo(page).click()
    await expect(page.getByRole('row', { name: /^1 .*1\.00 2\.00 / })).toBeVisible()
    await expect(undo(page)).toBeDisabled()
    // with the sheet closed, Back leaves the group
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeHidden()
  })

for (const way of ['Escape', 'Back'])
  test(`a sheet closed with ${way} before its fields appear changes no shot`, async ({ page }, info) => {
    await start(page)
    await openGroup(page, info, { shots })
    await editEntry(page, 'shot 1', 'Done')
    // a busy app: no frame is drawn between opening the sheet and closing it
    await page.evaluate(async (by) => {
      const draw = window.requestAnimationFrame.bind(window)
      const held: FrameRequestCallback[] = []
      window.requestAnimationFrame = (frame) => held.push(frame)
      document.querySelector<HTMLElement>('[aria-label="Edit shot 2"]')?.click()
      await new Promise((resolve) => setTimeout(resolve, 50))
      if (by === 'Back') history.back()
      else document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 200))
      window.requestAnimationFrame = draw
      for (const frame of held) draw(frame)
    }, way)
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(page.getByRole('row', { name: /^1 .*1\.00 2\.00 / })).toBeVisible()
    await expect(page.getByRole('row', { name: /^2 .*3\.00 4\.00 / })).toBeVisible()
    await expect(undo(page)).toBeDisabled()
  })

test('the focus returns to the row, also after the first sheet', async ({ page }, info) => {
  await start(page)
  await openGroup(page, info, { shots })
  for (const entry of ['shot 2', 'shot 1']) {
    await editEntry(page, entry, 'Done')
    await expect(page.getByRole('button', { name: `Edit ${entry}` })).toBeFocused()
  }
})

test('only a value that cannot be read asks before it is dropped, and the rest is kept', async ({ page }, info) => {
  await start(page)
  await openGroup(page, info, { shots })
  await openValues(page)
  await page.getByRole('button', { name: 'Edit shot 1' }).click()
  const sheet = page.getByRole('dialog', { name: 'Shot 1' })
  const question = page.getByRole('dialog', { name: 'Discard the unreadable value?' })
  await sheet.getByRole('textbox', { name: 'X (mm)' }).fill('1x')
  await sheet.getByRole('textbox', { name: 'Y (mm)' }).fill('6')
  await page.goBack()
  await expect(question).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(question).toBeHidden()
  await expect(sheet.getByRole('textbox', { name: 'X (mm)' })).toHaveValue('1x')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await question.getByRole('button', { name: 'Discard value' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('row', { name: /^1 .*1\.00 6\.00 / })).toBeVisible()
})

test('Done without a change adds no step for Undo, and the sheet keeps its shot while it closes', async ({
  page,
}, info) => {
  await start(page)
  await openGroup(page, info, { shots })
  await openValues(page)
  await page.getByRole('button', { name: 'Edit shot 2' }).click()
  const sheet = page.getByRole('dialog', { name: 'Shot 2' })
  await expect(sheet).toBeVisible()
  // every title and field count the sheet has until it is gone
  const seen = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const states = new Set<string>()
        const look = () => {
          const dialog = document.querySelector('[role="dialog"]')
          if (!dialog) return resolve([...states])
          states.add(
            `${dialog.querySelector('h2')?.textContent}, ${dialog.querySelectorAll('input:not([type="checkbox"])').length} fields`,
          )
          requestAnimationFrame(look)
        }
        look()
      }),
  )
  await sheet.getByRole('button', { name: 'Done' }).click()
  expect(await seen).toEqual(['Shot 2 · 10\u00a0X, 2 fields'])
  await expect(undo(page)).toBeDisabled()
})

test('Delete says so with Undo in view, takes one entry on a double tap, and keeps the focus near', async ({
  page,
}, info) => {
  await start(page)
  const velocities = [800, 810, 820].map((v) => ({ velocity: v }))
  await openGroup(page, info, { shots, velocities }, { velocities })
  const all = await openVelocities(page)
  const rows = all.locator('tbody tr')
  const heading = all.locator('[data-list="velocity"]').getByRole('heading')
  await all.getByRole('button', { name: 'Edit velocity 3' }).click()
  const editor = page.getByRole('dialog', { name: 'Velocity 3' })
  await editor.getByRole('button', { name: 'Delete', exact: true }).dblclick()
  await expect(editor).toHaveCount(0)
  await expect(rows).toHaveCount(2)
  await expect(heading).toBeFocused()
  const notice = all.getByRole('status').filter({ hasText: 'Velocity 3 deleted.' })
  await expect(notice).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: info.outputPath('deleted.png') })
  await notice.getByRole('button', { name: 'Undo delete' }).click()
  await expect(rows).toHaveCount(3)
  await expect(notice).toBeHidden()
  await expect(heading).toBeFocused()

  // so it is while the first hole is set, when on a phone the bar behind the sheet has that button too
  await closeDetails(page)
  await goToGroup(page, 'Group 2')
  await page.getByRole('group', { name: 'Target: tap to place a shot' }).click()
  await expect(page.getByRole('button', { name: 'Edit shot 1' })).toBeVisible()
  await openVelocities(page)
  await editEntry(page, 'velocity 3', 'Delete')
  await expect(rows).toHaveCount(2)
  await notice.getByRole('button', { name: 'Undo delete' }).click()
  await expect(rows).toHaveCount(3)

  await editEntry(page, 'velocity 1', 'Delete')
  await expect(page.getByRole('button', { name: 'Edit velocity 1' })).toBeFocused()
  await editEntry(page, 'velocity 1', 'Delete')
  await editEntry(page, 'velocity 1', 'Delete')
  await expect(rows).toHaveCount(0)
  await expect(heading).toBeFocused()
})

test('at 360 px a wide row shows its whole Edit button, and its score beside it', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await start(page)
  const wide = { x: -0.1205, y: 0.1205 }
  await openGroup(page, info, { shots: [wide, { ...wide, excluded: true, coldBore: true }] })
  await openValues(page)
  const table = page.getByRole('region', { name: 'Shots', exact: true })
  await expect(table.getByRole('columnheader', { name: 'Score' })).toBeVisible()
  await table.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('narrow.png'), fullPage: true })
  for (const name of ['Edit shot 1', 'Edit shot 2']) {
    const button = await page.getByRole('button', { name }).boundingBox()
    expect(button?.width).toBeGreaterThanOrEqual(44)
    expect(button && button.x + button.width).toBeLessThanOrEqual(360)
    const scoreEnd = await page.getByRole('button', { name }).evaluate((e) => {
      const text = document.createRange()
      text.selectNodeContents(e.closest('td')?.previousElementSibling ?? e)
      return text.getBoundingClientRect().right
    })
    expect(scoreEnd).toBeLessThanOrEqual(button?.x ?? 0)
  }
})

test('Compare gives a string without shots on a face no score', async ({ page }, info) => {
  await start(page)
  await openGroup(page, info, { shots }, { velocities: [800, 810, 805].map((v) => ({ velocity: v })) })
  await goTo(page, 'Compare')
  await pick(page, 'Groups', /Group 1/, /Group 2/)
  await expect(page.getByRole('row', { name: /^Points per shot \d+\.\d\d – –$/ })).toBeVisible()
})
