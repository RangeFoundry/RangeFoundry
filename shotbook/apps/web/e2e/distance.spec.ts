/** The distance of a session, that of a target of its own, and a discipline that is shot at several. */
import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import { closeSetup, openFile, openSetup, openValues, readQuestion, start } from './app.ts'

const shots = Array.from({ length: 5 }, (_, i) => ({ x: i / 100, y: 0 }))
const group = (n: number, distance: number | undefined, own: object = {}) => ({
  id: `g${n}`,
  name: `Group ${n}`,
  aim: { x: 0, y: 0 },
  shots,
  ...(distance !== undefined && { distance }),
  ...own,
})

/** Opens a file with one session, which is on the screen then. */
async function openSession(page: Page, info: TestInfo, groups: object[], own: object = {}) {
  const session = { id: 's', date: '2026-12-26', name: 'Range day', ...own, groups }
  const path = info.outputPath('one.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [session] }))
  await start(page)
  await openFile(page, path)
  await page.goto('./#/sessions/s')
  await expect(page.getByRole('heading', { name: 'Range day', level: 1 })).toBeVisible()
}

async function expectAxe(page: Page): Promise<void> {
  // the sheet slides in for 250 ms
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

const distance = (page: Page) => page.getByRole('button', { name: /^Distance / })
const goToGroup = (page: Page, n: number) => page.goto(`./#/sessions/s/groups/g${n}`)
const pick = async (page: Page, name: string) => {
  await distance(page).click()
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Distance' }).getByRole('button', { name, exact: true }).click()
}

test('a target keeps its own distance when that of the session changes, until it takes that one', async ({
  page,
}, info) => {
  await openSession(page, info, [group(1, 25), group(2, 25), group(3, 25)], { distance: 25 })
  await goToGroup(page, 3)
  await openSetup(page)
  await expect(distance(page)).toHaveText('Distance 25 m, as the session')
  await pick(page, '10 m')
  await expect(distance(page)).toHaveText('Distance 10 m, this target only')
  await expectAxe(page)
  await closeSetup(page)

  await page.goto('./#/sessions/s')
  await expect(distance(page)).toHaveText('Distance 25 m')
  const list = page.getByRole('region', { name: 'Groups' })
  await expect(list).toContainText('10 m')
  await expect(list).not.toContainText('25 m')
  // on paper too: once above the targets, and beside the one with its own
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  const paper = page.locator('.print-sheet')
  await expect(paper.locator('header')).toHaveText('Range day26 December 2026 · 25 m')
  await expect(paper.getByRole('rowheader', { includeHidden: true })).toHaveText(['Group 1', 'Group 2', 'Group 310 m'])
  await pick(page, '50 m')
  await expect(distance(page)).toHaveText('Distance 50 m')
  await expect(list).toContainText('10 m')
  await page.getByRole('button', { name: 'Undo distance' }).click()
  await expect(distance(page)).toHaveText('Distance 25 m')
  await pick(page, '50 m')
  await expectAxe(page)

  await goToGroup(page, 1)
  await openSetup(page)
  await expect(distance(page)).toHaveText('Distance 50 m, as the session')
  await closeSetup(page)
  await goToGroup(page, 3)
  await openSetup(page)
  await pick(page, 'Use the session’s (50 m)')
  await expect(distance(page)).toHaveText('Distance 50 m, as the session')
})

test('beside a target without a distance the others say theirs, in the list and on paper', async ({ page }, info) => {
  await openSession(page, info, [group(1, 25), group(2, 10), group(3, undefined)], { distance: 25 })
  const list = page.getByRole('region', { name: 'Groups' })
  await expect(list).toContainText('25 m')
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await expect(page.locator('.print-sheet').getByRole('rowheader', { includeHidden: true })).toHaveText([
    'Group 125 m',
    'Group 210 m',
    'Group 3',
  ])
})

test('another distance of the session leaves a target shot at several as it is', async ({ page }, info) => {
  const several = group(2, undefined, { disciplineId: 'bds-1201', leftOpen: ['distance'] })
  await openSession(page, info, [group(1, 25), several, group(3, undefined)], { distance: 25 })
  await pick(page, '50 m')
  await goToGroup(page, 2)
  await openSetup(page)
  await expect(distance(page)).toHaveText('Distance No single distance')
  await closeSetup(page)
  await goToGroup(page, 3)
  await openSetup(page)
  await expect(distance(page)).toHaveText('Distance 50 m, as the session')
})

test('a discipline with several distances offers them at each target, the next stage first', async ({ page }, info) => {
  const own = { disciplineId: 'bds-1201', cartridgeId: '9-mm-luger' }
  await openSession(page, info, [group(1, 5, own), group(2, undefined, own)], { disciplineId: 'bds-1201' })
  await expect(page.getByText('5 to 20 m', { exact: true })).toBeVisible()
  await expect(distance(page)).toHaveCount(0)

  await goToGroup(page, 2)
  await openSetup(page)
  await expect(distance(page)).toHaveText('Distance 10 m From the discipline, not set yet')
  await distance(page).click()
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Distance' })
  await expect(sheet.getByRole('region', { name: 'Distances of the discipline' }).getByRole('button')).toHaveText([
    '10 m',
    '5 m',
    '15 m',
    '20 m',
  ])
  await expectAxe(page)
  await sheet.getByRole('button', { name: 'No single distance' }).press('Enter')
  await expect(distance(page)).toHaveText('Distance No single distance')
  await closeSetup(page)
  const values = await openValues(page)
  await expect(values).toContainText('No angles: this target has no single distance.')
})
