/** Shots that nobody can place, as they went through one torn hole. */
import { writeFileSync } from 'node:fs'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import { openFile, openValues, readQuestion, start } from './app.ts'
import { add, answerAll, expectAxe, giveShots, marks, pick, placesOf, screen, searched } from './photo-screen.ts'
import { type PhotoFile, tornPhoto } from './photos.ts'

/** Opens the photo for a group and answers on all its marks; gives how many of ten shots are missing. `own`: what else is said of the group, with `others` like it that have ten shots. */
async function check(
  page: Page,
  info: TestInfo,
  file: PhotoFile,
  { others = 0, ...own }: { others?: number; disciplineId?: string } = {},
): Promise<number> {
  const path = info.outputPath('torn.shotbook.json')
  const group = {
    id: 'g',
    name: 'Group 1',
    faceId: 'issf-25m-precision-50m-pistol',
    disciplineId: 'dsb-25m-grosskaliber-38',
    cartridgeId: '38-special',
    distance: 25,
    aim: { x: 0, y: 0 },
    shots: [],
    ...own,
  }
  const ten = Array.from({ length: 10 }, (_, i) => ({ x: i / 100, y: 0 }))
  const beside = Array.from({ length: others }, (_, i) => ({ ...group, id: `o${i}`, name: `Other ${i}`, shots: ten }))
  const sessions = [{ id: 's', date: '2026-12-26', name: 'Range day', groups: [group, ...beside] }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 6, sessions }))
  await start(page)
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /26 December 2026/ })).toBeVisible()
  await page.goto('./#/sessions/s/groups/g')
  await expect(page.getByRole('heading', { name: 'Range day', level: 1 })).toBeVisible()
  await pick(page, file)
  await searched(page)
  await answerAll(page)
  return 10 - (await marks(page).count())
}

test('shots missing in one torn hole are added with one press, and saved as shots on one place', async ({
  page,
}, info) => {
  const missing = await check(page, info, await tornPhoto(4, 3))
  expect(missing).toBeGreaterThan(1)
  await expect(screen(page)).not.toContainText('in this hole')
  await giveShots(page, 10)
  await expect(screen(page)).toContainText('Is a hole outside the line? Tap there first.')
  await expect(screen(page)).toContainText(`The other ${missing} score 10 each, wherever they are in this hole.`)
  await expectAxe(page, 'torn hole')

  const together = page.getByRole('button', { name: `${missing} shots in this hole` })
  await readQuestion(page)
  await together.click()
  await expect(marks(page)).toHaveCount(10)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(marks(page)).toHaveCount(10 - missing)
  await readQuestion(page)
  await together.click()
  await expect(screen(page)).toContainText('10 of 10 marked')
  await readQuestion(page)
  await expect(screen(page)).toContainText(`The places of ${missing} shots are estimated.`)
  await add(page).click()
  await expect(screen(page)).toHaveCount(0)
  await expect(await openValues(page)).toContainText(/Score100\s.*Mean radius≈/)
})

test('beside a torn hole the yes to shots that others have more brings the help for them, and adds none', async ({
  page,
}, info) => {
  const missing = await check(page, info, await tornPhoto(4, 3), { others: 3, disciplineId: 'bdmp-lar-2-25m' })
  await expect(screen(page)).toContainText('10 on the others. Several shots in the torn hole?')
  await page.getByRole('button', { name: 'Yes', exact: true }).click()
  await expect(screen(page)).toContainText(`The other ${missing} score 10 each, wherever they are in this hole.`)
  await expect(page.getByRole('button', { name: `${missing} shots in this hole` })).toBeVisible()
  await expect(marks(page)).toHaveCount(10 - missing)
})

test('where a line of the rings runs through the hole, the user says the score of the target', async ({
  page,
}, info) => {
  const found = 10 - (await check(page, info, await tornPhoto(36, 10)))
  await giveShots(page, found + 2)
  const totals = screen(page).getByRole('group', { name: 'Score' }).getByRole('button')
  await expect(totals).toHaveCount(3)
  const [low = 0, middle = 0, high = 0] = (await totals.allInnerTexts()).map(Number)
  expect([middle - low, high - middle]).toEqual([1, 1])
  await readQuestion(page)
  await totals.nth(1).click()
  await expect(marks(page)).toHaveCount(found + 2)
  await readQuestion(page)
  await add(page).click()
  await expect(screen(page)).toHaveCount(0)
  await expect(await openValues(page)).toContainText(`Score${middle} `)
})

const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

for (const [side, x, y] of [
  ['left of the middle', -17, 5],
  ['above the middle', 3, 19],
] as const)
  test(`the lowest score puts no shot outside a hole ${side}`, async ({ page }, info) => {
    const found = 10 - (await check(page, info, await tornPhoto(x, y)))
    const holes = await placesOf(marks(page))
    await giveShots(page, found + 2)
    const lowest = screen(page).getByRole('group', { name: 'Score' }).getByRole('button').first()
    const rings = (await lowest.textContent()) ?? ''
    await readQuestion(page)
    await lowest.click()
    await expect(marks(page)).toHaveCount(found + 2)
    await expect(screen(page)).toContainText('The places of 2 shots are estimated.')
    // 9.03 mm at 5.4 px per mm, as `tornPhoto` draws them
    const bullet = 9.03 * 5.4
    for (const place of (await placesOf(marks(page))).slice(found))
      expect(Math.min(...holes.map((h) => apart(h, place)))).toBeLessThan(0.7 * bullet)
    await readQuestion(page)
    await add(page).click()
    await expect(screen(page)).toHaveCount(0)
    const values = await openValues(page)
    await expect(values).toContainText(`Score${rings} `)
    // the marks lie 18.4 mm apart at most, and a shot half a bullet outside them
    const spread = /Extreme spread≈?\s?([\d.]+)/.exec((await values.textContent()) ?? '')?.[1]
    expect(Number(spread)).toBeGreaterThan(17)
    expect(Number(spread)).toBeLessThan(24)
  })
