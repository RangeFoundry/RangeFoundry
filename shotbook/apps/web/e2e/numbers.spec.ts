import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import {
  closeDetails,
  fillPlace,
  fixture,
  goTo,
  groupAction,
  openDetails,
  openFile,
  openOldFile,
  openValues,
  pick,
  readQuestion,
  saveFile,
  start,
  startSession,
} from './app.ts'

async function newSession(page: Page): Promise<void> {
  await start(page)
  await startSession(page)
}

/** The first session, as a saved file has it. */
async function savedSession(page: Page) {
  await goTo(page, 'Sessions')
  return JSON.parse(await saveFile(page)).sessions[0]
}

test('an ambiguous distance is asked about, and to discard it sets none', async ({ page }) => {
  await newSession(page)
  await fillPlace(page, 'North range')
  await groupAction(page, 'Show session')
  await openDetails(page, 'next')
  const distance = page.getByRole('button', { name: /^Distance/ })
  const typed = page.getByRole('textbox', { name: 'Another distance (m)' })
  await distance.click()
  await typed.pressSequentially('1,000')
  await expect(page.getByText('Type 1000 or 1.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Set', exact: true })).toBeDisabled()
  await page.keyboard.press('Escape')
  await readQuestion(page)
  await page.getByRole('button', { name: 'Discard value' }).click()
  await expect(typed).toHaveCount(0)
  await closeDetails(page)
  expect(await savedSession(page)).not.toHaveProperty('distance')

  await page.getByRole('link', { name: /1 group/ }).click()
  await groupAction(page, 'Show session')
  await openDetails(page, 'next')
  await distance.click()
  await typed.fill('20000')
  await expect(page.getByText('Enter a number up to 10000.')).toBeVisible()
  await typed.fill('1000')
  await expect(page.getByText(/^Type 1000/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Set', exact: true }).click()
  await expect(typed).toHaveCount(0)
  await closeDetails(page)
  expect((await savedSession(page)).distance).toBe(1000)
})

test('a temperature of 0 degrees and below is kept, one that no air has is not', async ({ page }) => {
  await newSession(page)
  await openDetails(page)
  const temperature = page.getByRole('textbox', { name: 'Temperature (°C)' })
  await temperature.fill('-300')
  await expect(page.getByText('Enter a number from −60 to 60.')).toBeVisible()
  await temperature.fill('1000')
  await expect(page.getByText('Enter a number from −60 to 60.')).toBeVisible()
  await temperature.fill('0')
  await expect(page.getByText(/^Enter a number/)).toHaveCount(0)
  await temperature.fill('')
  await temperature.pressSequentially('-5')
  await expect(page.getByText(/^Enter a number/)).toHaveCount(0)
  await closeDetails(page)
  expect((await savedSession(page)).conditions.temperature).toBeCloseTo(268.15, 9)
})

test('a temperature is shown with the tenth it was typed with', async ({ page }) => {
  await newSession(page)
  for (const [typed, shown] of [
    ['-3.5', '−3.5 °C'],
    ['-4', '−4 °C'],
  ] as const) {
    await openDetails(page)
    await page.getByRole('textbox', { name: 'Temperature (°C)' }).fill(typed)
    await closeDetails(page)
    await expect(page.getByRole('button', { name: /^Place and weather/ })).toHaveText(new RegExp(`${shown}$`))
  }
})

test('a session says that its SD is within groups, and Compare what it cannot tell', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByText(/^The SD is within groups/)).toBeVisible()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await openValues(page)
  await expect(page.getByText(/^Scored with a hole of \d/)).toBeVisible()
  await goTo(page, 'Compare')
  await pick(page, 'Groups', [/14 November/, /Group 1/], [/14 November/, /Group 2/])
  await expect(page.getByText(/^Too few shots to tell B apart from A/)).toBeInViewport()
  await page.getByText('How this is worked out').click()
  await expect(page.getByText(/^Too few shots or velocities to tell: CEP/)).toBeVisible()
  await expect(page.getByText(/^Not tested, so no result either way: .*Extreme spread/)).toBeVisible()
})

test('a tall group has the same CEP on its own screen and in Compare, for groups and sessions', async ({
  page,
}, info) => {
  const file = JSON.parse(readFileSync(fixture, 'utf8'))
  const [session] = file.sessions
  const shots = [
    [0.5, -20],
    [-0.4, -11],
    [0.2, 1],
    [-0.3, 9],
    [0.1, 21],
  ].map(([x = 0, y = 0]) => ({ x: x / 1000, y: y / 1000 }))
  const { velocities: _, faceId: __, distance: ___, ...group } = session.groups[0]
  const { faceId: ____, ...rest } = session
  const tall = info.outputPath('tall.shotbook.json')
  const sessions = ['s1', 's2'].map((id) => ({
    ...rest,
    id,
    date: id === 's1' ? '2026-11-14' : '2026-11-15',
    distance: 100,
    groups: ['a', 'b'].map((g, i) => ({ ...group, id: `${id}${g}`, name: `Group ${i + 1}`, shots })),
  }))
  writeFileSync(tall, JSON.stringify({ ...file, sessions }))
  await start(page)
  await openFile(page, tall)
  await page
    .getByRole('link', { name: /14 November 2026/ })
    .first()
    .click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  const card = await openValues(page)
  await expect(card.getByText('10.90 mm', { exact: true }).first()).toBeVisible()
  await expect(card.getByText(/^CEP: about half of the shots land within this distance/)).toBeVisible()
  await expect(card.getByText(/^With 3 to 5 shots, mean radius and CEP read low/)).toBeVisible()
  await card.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('reads-low.png') })
  await goTo(page, 'Compare')
  const row = page.getByRole('row', { name: /^CEP \(mm\)/ })
  await pick(page, 'Groups', [/14 November/, /Group 1/], [/14 November/, /Group 2/])
  await expect(row.getByRole('cell').first()).toHaveText('10.90')
  await page.reload()
  await pick(page, 'Sessions', /14 November/, /15 November/)
  await expect(row.getByRole('cell').first()).toHaveText('10.90')
  // 10 shots, but in groups of 5
  await page.getByText('How this is worked out').click()
  await expect(page.getByText(/^In groups of 3 to 5 shots, the mean radius reads low/)).toBeVisible()
})
