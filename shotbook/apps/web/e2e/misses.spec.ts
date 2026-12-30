/** A shot that missed the paper, which way the hits have to go, and Compare from the menus. */
import { writeFileSync } from 'node:fs'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import { groupAction, openFile, openValues, sessionAction, start } from './app.ts'
import { expectAxe } from './one-session.ts'

const pistol = 'dsb-25m-grosskaliber-38'

/** A group of `n` shots, all left of the centre by about 30 mm, on a face and with a weapon of 0.5 cm at 100 m a click. */
const group = (id: string, n: number, name: string) => ({
  id,
  name,
  faceId: 'issf-25m-precision-50m-pistol',
  disciplineId: pistol,
  cartridgeId: '38-special',
  weaponId: 'w',
  distance: 25,
  aim: { x: 0, y: 0 },
  shots: Array.from({ length: n }, (_, i) => ({ x: -0.03 + (i % 3) / 1000, y: i % 2 === 0 ? 0.002 : -0.002 })),
})

async function open(page: Page, info: TestInfo): Promise<void> {
  const path = info.outputPath('misses.shotbook.json')
  const sessions = [
    { id: 's', date: '2026-12-26', name: 'Range day', groups: [group('a', 5, 'Group 1'), group('b', 4, 'Group 2')] },
  ]
  sessions.push({
    id: 'full',
    date: '2026-12-25',
    name: 'All shot',
    groups: [{ ...group('c', 10, 'Group 1'), disciplineId: 'bdmp-pfg-1' }],
  })
  const weapons = [{ id: 'w', name: 'My revolver', click: 0.00005 }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 6, sessions, weapons }))
  await start(page)
  await openFile(page, path)
  await page.goto('./#/sessions/s')
  await expect(page.getByRole('heading', { name: 'Range day', level: 1 })).toBeVisible()
}

test('a miss counts as a shot of 0, from the session and from the list of shots, and is taken back', async ({
  page,
}, info) => {
  await open(page, info)
  const score = page.getByRole('region', { name: 'Score' })
  await expect(score).toContainText('9 of 40 shots')
  await score.getByRole('button', { name: 'Group 2: Count as a miss' }).click()
  await expect(score).toContainText('10 of 40 shots')
  // both have 5 shots now: nobody knows whose the next one is
  await expect(score.getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(score).toContainText('9 of 40 shots')

  await page.goto('./#/sessions/s/groups/b')
  const values = await openValues(page)
  const shots = values.locator('[data-stat="shots"]')
  await expect(shots).toContainText('4')
  const more = page.getByRole('button', { name: 'More: Missed (scores 0)' })
  const less = page.getByRole('button', { name: 'Take back a miss' })
  await expect(less).toBeDisabled()
  await more.click()
  await expect(page.getByText('1 miss, scores 0').last()).toBeVisible()
  await expect(shots).toContainText('51 miss')
  await expectAxe(page)
  await less.click()
  await expect(shots).not.toContainText('miss')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(shots).toContainText('51 miss')

  // all 10 shots of its discipline are there: none can be missing
  await page.goto('./#/sessions/full/groups/c')
  await expect(shots).toContainText('10')
  await openValues(page)
  await expect(page.getByRole('button', { name: 'Show shot 10 on the target' })).toBeVisible()
  await expect(more).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Flyer: do not count shot 10' }).click()
  await more.click()
  await expect(more).toBeVisible()
  await less.click()
  await expect(more).toBeVisible()
  await page.getByRole('checkbox', { name: 'Flyer: do not count shot 10' }).click()
  await expect(more).toHaveCount(0)
})

test('the values say which way the hits have to go, in clicks of the weapon', async ({ page }, info) => {
  await open(page, info)
  await page.goto('./#/sessions/s/groups/a')
  const values = await openValues(page)
  // 29 mm at 25 m is 1.16 mrad, 23 clicks of 0.05 mrad; the height may be chance
  await expect(values).toContainText('Move the hits: 23 clicks right')
  await expect(values).not.toContainText('clicks right,')
  // 4 shots are too few to say anything
  await page.goto('./#/sessions/s/groups/b')
  await expect(await openValues(page)).not.toContainText(/Move the hits|chance/)
})

test('Compare from the menus has what it was opened from as its only pick, with its setup or its score', async ({
  page,
}, info) => {
  await open(page, info)
  await page.goto('./#/sessions/s/groups/b')
  await groupAction(page, 'Compare')
  const setup = '38 Special · 25 m · My revolver · 25m Precision and 50m Pistol Target'
  const picks = page.getByRole('main').getByRole('listitem')
  await expect(picks).toHaveCount(1)
  await expect(picks).toContainText('Group 2')
  await expect(picks).toContainText(setup)
  await page.goto('./#/sessions/s')
  await sessionAction(page, '26 December 2026, Range day', 'Compare')
  await expect(picks).toHaveCount(1)
  await expect(picks).toContainText('Range day')
  await expect(picks).toContainText('86 of 400')
})
