import { expect, type Page, test } from '@playwright/test'
import { dayText } from '@rangefoundry/locale-format'
import {
  addGroup,
  chooseTool,
  fillPlace,
  goTo,
  groupAction,
  openFile,
  pick,
  saveFile,
  sessionAction,
  start,
  startSession,
  typeShots,
} from './app.ts'

async function newSessionWithGroup(page: Page, place: string): Promise<void> {
  await startSession(page)
  await fillPlace(page, place)
  await addGroup(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
}

const strip = (page: Page) => page.getByRole('region', { name: 'Pinned statistics' })

test('create a session, enter shots by X and Y and by tap, save, reopen and compare', async ({ page }) => {
  await start(page)
  await newSessionWithGroup(page, 'North range')

  await typeShots(page, ['3', '2'], ['-4', '1.5'], ['1', '-5'])
  await expect(strip(page).getByText('3', { exact: true })).toBeVisible()

  await chooseTool(page, 'Add')
  const target = page.getByRole('group', { name: 'Target: tap to place a shot' })
  const box = await target.boundingBox()
  if (!box) throw new Error('the target has no box')
  await target.click({ position: { x: box.width * 0.55, y: box.height * 0.45 } })
  await target.click({ position: { x: box.width * 0.47, y: box.height * 0.52 } })

  await expect(strip(page).getByText('5', { exact: true })).toBeVisible()
  await expect(page.getByText('Under 5 shots: sizes are rough.')).toHaveCount(0)
  await expect(
    strip(page)
      .getByText(/^\d+\.\d\d mm$/)
      .first(),
  ).toBeVisible()
  await expect(page.getByRole('row', { name: /^5 / })).toBeVisible()

  await goTo(page, 'Sessions')
  const saved = JSON.parse(await saveFile(page))
  expect(saved.sessions[0].groups[0].shots).toHaveLength(5)
  expect(saved.sessions[0].place).toBe('North range')

  // delete it here, then open the saved file again
  await page.getByRole('link', { name: /North range/ }).click()
  // the card of a session with one group opens that group
  await expect(page.getByRole('heading', { name: / Group 1$/, level: 1 })).toBeVisible()
  await groupAction(page, 'Show session')
  await expect(page.getByRole('button', { name: 'Add group' })).toBeVisible()
  await sessionAction(page, `${dayText(saved.sessions[0].date, 'en')}, North range`, 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Photo of a target')).toBeVisible()
  const path = test.info().outputPath('saved.shotbook.json')
  const { writeFileSync } = await import('node:fs')
  writeFileSync(path, JSON.stringify(saved))
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /North range/ })).toBeVisible()
  // a file of one session does not become the file of all
  await expect(page.getByText(/^Saved to/)).toHaveCount(0)

  // a second session to compare against
  await newSessionWithGroup(page, 'South range')
  await typeShots(page, ['8', '8'], ['-8', '-6'], ['6', '-9'])

  await goTo(page, 'Compare')
  await pick(page, 'Sessions', /North range/, /South range/)
  await expect(page.getByRole('columnheader', { name: 'A (baseline)' })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Mean radius/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^A: .*North range: 5 shots$/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^B: .*South range: 3 shots$/ })).toBeVisible()
})
