/** Several photos chosen together: searched ahead, reached by their small pictures, and asked about once. */
import { writeFileSync } from 'node:fs'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import type { Session } from '@rangefoundry/session-model'
import { closeSetup, goTo, openFile, openSetup, readQuestion, saveFile, start } from './app.ts'
import { addMarked, choose, expectAxe, leaving, marks, openFaces, searched } from './photo-screen.ts'
import { takenPhoto } from './photos.ts'

const taken = (n: number) => takenPhoto(`${n}.jpg`, `2025:08:03 1${n}:00:00`)
const at = (page: Page, n: number) => page.getByRole('heading', { name: `Photo ${n} of 3`, level: 1 })
const strip = (page: Page) => page.getByRole('navigation', { name: 'Photos' }).getByRole('button')
const states = (page: Page) => strip(page).locator('.mantine-Text-root').allTextContents()
const saved = async (page: Page): Promise<Session[]> => JSON.parse(await saveFile(page)).sessions

/** What the browser says of the memory of the device, GB. */
const hasMemory = (page: Page, value: number | undefined) =>
  page.addInitScript((gb) => Object.defineProperty(navigator, 'deviceMemory', { value: gb }), value)

/** Opens a file with these sessions. */
async function openSessions(page: Page, info: TestInfo, ...sessions: object[]) {
  const path = info.outputPath('some.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions }))
  await start(page)
  await openFile(page, path)
}
const target = (n: number, own: object) => ({
  id: `g${n}`,
  name: `Group ${n}`,
  aim: { x: 0, y: 0 },
  shots: Array.from({ length: 5 }, () => ({ x: 0, y: 0 })),
  ...own,
})

/** Notes what the page asks its photo workers for. */
const noteRequests = (page: Page) =>
  page.addInitScript(() => {
    const asked: string[] = []
    Object.assign(window, { asked })
    const Real = Worker
    window.Worker = class extends Real {
      override postMessage(data: { request: object }) {
        asked.push(...Object.keys(data.request))
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
        super.postMessage(data)
      }
    }
  })
const searches = (page: Page) =>
  page.evaluate((): number => Reflect.get(window, 'asked').filter((what: string) => what === 'detect').length)

test('the other photos are searched while the first is checked, and open without another search', async ({ page }) => {
  test.slow()
  await hasMemory(page, 8)
  await noteRequests(page)
  await start(page)
  await choose(page, [await taken(0), await taken(1), await taken(2)], true)
  await searched(page)
  // not before the user has said what holds for all of them
  expect(await searches(page)).toBe(1)
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect.poll(() => searches(page), { timeout: 60_000 }).toBe(3)
  await expect.poll(() => states(page), { timeout: 60_000 }).toEqual(['To check', 'To check', 'To check'])
  // nothing of them is kept but what was found
  await expect.poll(() => page.workers().length, { timeout: 2000 }).toBe(1)
  for (const n of [2, 3]) {
    await addMarked(page)
    await expect(at(page, n)).toBeVisible()
    await searched(page)
    await expect(marks(page)).toHaveCount(6)
  }
  expect(await searches(page)).toBe(3)
})

for (const [name, memory, saveData] of [
  ['with a data saver on', 8, true],
  ['with less memory', 4, false],
  ['where the browser does not say the memory, as on an iPhone,', undefined, false],
] as const)
  test(`${name} no photo is searched ahead`, async ({ page }) => {
    await hasMemory(page, memory)
    await page.addInitScript(
      (value) => Object.defineProperty(navigator, 'connection', { value: { saveData: value } }),
      saveData,
    )
    await noteRequests(page)
    await start(page)
    await choose(page, [await taken(0), await taken(1)])
    await searched(page)
    await page.waitForTimeout(1000)
    expect(await searches(page)).toBe(1)
  })

test('a small picture leads to its photo, a saved one to its group, and the way back asks for those not checked', async ({
  page,
}, info) => {
  test.slow()
  await start(page)
  // chosen in another order than they were taken
  await choose(page, [await taken(2), await taken(0), await taken(1)])
  await searched(page)
  await expectAxe(page, 'batch')
  // one line in the head, also on a wide screen
  expect((await page.getByRole('navigation', { name: 'Photos' }).boundingBox())?.height).toBeLessThan(60)
  await strip(page).nth(2).press('Enter')
  await expect(at(page, 3)).toBeVisible()
  await expect(page.getByRole('heading', { name: /3 Aug, 12:00/, level: 1 })).toBeVisible()
  await expect(strip(page).nth(2)).toHaveAttribute('aria-current', 'true')
  await expect(strip(page).nth(2)).toBeInViewport({ ratio: 1 })
  await searched(page)
  await addMarked(page)
  // on from the last one with the first, which was left unchecked
  await expect(at(page, 1)).toBeVisible()
  await searched(page)
  await page.getByRole('button', { name: 'Skip photo' }).click()
  await expect(at(page, 2)).toBeVisible()
  await searched(page)
  await expect.poll(() => states(page)).toEqual(['Skipped', 'To check', 'Saved'])
  // corrected marks are asked about, and who stays is still there
  await marks(page).first().click()
  await page.getByRole('button', { name: 'Delete mark' }).click()
  await strip(page).nth(0).click()
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Keep editing' }).click()
  await expect(at(page, 2)).toBeVisible()
  await strip(page).nth(2).click()
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByRole('heading', { name: '3 August 2025 Group 1', level: 1 })).toBeVisible()
  await expectAxe(page, 'saved one of a batch')
  await page.screenshot({ path: info.outputPath('saved.png') })
  // its photo, open again, asks before corrections go, on each way out
  const search = (await openFaces(page)).getByRole('searchbox')
  await search.fill('10m air rifle')
  await search.press('Enter')
  await readQuestion(page)
  await page.getByRole('button', { name: 'Measure again on the photo' }).click()
  await searched(page)
  await page.getByRole('button', { name: 'Keep 10m Air Rifle Target' }).click()
  await searched(page)
  await marks(page).first().click()
  await page.getByRole('button', { name: 'Delete mark' }).click()
  await strip(page).nth(1).click()
  await expect(leaving(page)).toBeVisible()
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Keep editing' }).click()
  await page.goBack()
  await expect(leaving(page)).toContainText('1 more photo is not checked yet.')
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Keep editing' }).click()
  await strip(page).nth(1).click()
  await readQuestion(page)
  await addMarked(page, leaving(page).getByRole('button', { name: 'Replace with 5 shots' }))
  await expect(at(page, 2)).toBeVisible()
  await searched(page)
  expect(await states(page)).toEqual(['Skipped', 'To check', 'Saved'])
  await strip(page).nth(2).click()
  await expect(page.getByRole('heading', { name: '3 August 2025 Group 1', level: 1 })).toBeVisible()
  await page.goBack()
  const question = page.getByRole('dialog', { name: 'Leave the photos?' })
  await expect(question).toContainText('1 more photo is not checked yet.')
  await readQuestion(page)
  await question.getByRole('button', { name: 'Cancel' }).click()
  await strip(page).nth(1).click()
  await expect(at(page, 2)).toBeVisible()
  await searched(page)
  await addMarked(page)
  await expect(page.getByRole('heading', { name: '3 August 2025 Group 2', level: 1 })).toBeVisible()
  // nothing is left to check, but the skipped one can still be reached
  await strip(page).first().click()
  await expect(at(page, 1)).toBeVisible()
  await searched(page)
  await addMarked(page)
  // after the last one the session, with all of them
  await expect(page.getByRole('heading', { name: '3 August 2025', level: 1, exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Photos' })).toHaveCount(0)
  await goTo(page, 'Sessions')
  expect((await saved(page)).map((s) => s.groups.length)).toEqual([3])
})

test('discipline, cartridge and distance are asked once and hold for all photos', async ({ page }) => {
  test.slow()
  await start(page)
  await choose(page, [await taken(0), await taken(1), await taken(2)], true)
  const sheet = page.getByRole('dialog', { name: 'For all photos' })
  const distance = async (typed: string) => {
    await readQuestion(page)
    await page.getByRole('dialog', { name: 'Distance' }).getByRole('textbox').fill(typed)
    await page.keyboard.press('Enter')
  }
  await searched(page)
  // it opened by itself, before the photo was there
  await expect(sheet.locator(':focus')).toHaveCount(1)
  await readQuestion(page)
  await expectAxe(page, 'for all photos')
  await sheet.getByRole('button', { name: /^Cartridge/ }).click()
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Cartridge' }).getByRole('searchbox').fill('22 long rifle')
  await page.getByRole('dialog', { name: 'Cartridge' }).getByRole('searchbox').press('Enter')
  await sheet.getByRole('button', { name: /^Distance/ }).click()
  await distance('50')
  await expect(sheet.getByRole('button', { name: /^Distance/ })).toContainText('50 m')
  const ammunition = async (query: string) => {
    await page
      .getByRole('group', { name: 'Setup' })
      .getByRole('button', { name: /^Ammunition/ })
      .click()
    const list = page.getByRole('dialog', { name: 'Ammunition', exact: true })
    await list.getByRole('searchbox').fill(query)
    await expect(list.getByRole('listitem').first()).toContainText(/ELEY/)
    await list.getByRole('searchbox').press('Enter')
    await expect(list).toHaveCount(0)
  }
  const lot = page.getByRole('combobox', { name: 'Lot' })
  await ammunition('eley tenex pistol')
  await lot.fill('B1')
  await readQuestion(page)
  await sheet.getByRole('button', { name: 'Done' }).press('Enter')
  // the photo to check stays in view
  await expect(page.locator('main h1')).toBeFocused()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  // it was said for all: no question that something set for this photo is lost
  await page.getByRole('button', { name: 'Skip photo' }).click()
  for (const n of [2, 3]) {
    await expect(at(page, n)).toBeVisible()
    await searched(page)
    if (n === 2) {
      await openSetup(page)
      await page
        .getByRole('group', { name: 'Setup' })
        .getByRole('button', { name: /^Distance/ })
        .click()
      await distance('25')
      await ammunition('eley match')
      await closeSetup(page)
      // another lot for all is none of the ammunition of this photo; a space at its end is none of the lot
      await page.getByRole('button', { name: /^For all photos/ }).click()
      await readQuestion(page)
      await lot.fill('B2 ')
      await sheet.getByRole('button', { name: 'Done' }).click()
    }
    await addMarked(page)
  }
  await expect(page.getByRole('heading', { name: '3 August 2025 Group 2', level: 1 })).toBeVisible()
  await goTo(page, 'Sessions')
  const [session] = await saved(page)
  expect(session?.groups.map((g) => [g.cartridgeId, g.distance])).toEqual([
    ['22-long-rifle', 25],
    ['22-long-rifle', 50],
  ])
  expect(session?.groups.map((g) => g.lot)).toEqual([undefined, 'B2'])
  expect(session?.groups[0]?.ammunitionId).toContain('eley-match')
  expect(session?.distance).toBe(50)
})

test('beside older targets of the session the one question leaves out the discipline, which holds for them too', async ({
  page,
}, info) => {
  const before = { disciplineId: 'issf-50m-rifle-prone', cartridgeId: '22-long-rifle', distance: 50 }
  await openSessions(
    page,
    info,
    { id: 'before', date: '2025-08-02', ...before, groups: [target(1, before)] },
    { id: 's', date: '2025-08-03', groups: [target(2, {})] },
  )
  await choose(page, [await taken(0), await taken(1)], true)
  const sheet = page.getByRole('dialog', { name: 'For all photos' })
  await expect(sheet.getByRole('button', { name: /^Cartridge/ })).toBeVisible()
  await expect(sheet.getByRole('button', { name: /^Discipline/ })).toHaveCount(0)
  // nor does the button for all that is suggested set it unseen
  await searched(page)
  await readQuestion(page)
  await sheet.getByRole('button', { name: 'Use all suggestions' }).click()
  await expect(sheet.getByRole('button', { name: /^Cartridge/ })).toContainText('22 Long Rifle')
  await sheet.getByRole('button', { name: 'Done' }).click()
  await addMarked(page)
  await expect(page.getByRole('heading', { name: 'Photo 2 of 2', level: 1 })).toBeVisible()
  await searched(page)
  await addMarked(page)
  await goTo(page, 'Sessions')
  const session = (await saved(page)).find((s) => s.id === 's')
  expect(session?.disciplineId).toBeUndefined()
  expect(session?.groups.map((g) => [g.disciplineId, g.cartridgeId])).toEqual([
    [undefined, undefined],
    [undefined, '22-long-rifle'],
    [undefined, '22-long-rifle'],
  ])
})

test('what is open on the targets is confirmed at once, says what it sets and leaves out what does not fit', async ({
  page,
}, info) => {
  const [precision, rapid] = ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol']
  const own = { disciplineId: 'dsb-25m-grosskaliber-38', cartridgeId: '38-special', distance: 25 }
  const done = [1, 2].map((n) => target(n, { ...own, faceId: precision }))
  const found = [3, 4].map((n) => target(n, { disciplineId: own.disciplineId, suggestedFaceId: rapid }))
  // not of the discipline, and one the user has cleared
  const other = target(5, { ...own, suggestedFaceId: 'issf-10m-air-rifle' })
  const cleared = target(6, { ...own, suggestedFaceId: precision, leftOpen: ['faceId'] })
  await openSessions(page, info, { id: 's', date: '2025-08-03', ...own, groups: [...done, ...found, other, cleared] })
  const link = page.getByRole('main').getByRole('link', { name: /3 August 2025/ })
  await expect(link).toContainText('Sum so far from 2 of 5 targets')
  await expect(link).not.toContainText(/of 400|missing/)
  await page.goto('./#/sessions/s')
  const box = page.getByRole('region', { name: 'Still open' })
  await expect(box).toContainText('Group 3 and Group 4')
  await expect(box).toContainText(/38 Special · 25 m.*From the target before, not set yet/)
  await expect(box.getByRole('link')).toHaveText(['Group 5', 'Group 6'])
  await expectAxe(page, 'open values')
  const confirm = box.getByRole('button', { name: 'Confirm for 2 targets' })
  await confirm.press('Enter')
  await expect(page.getByRole('status').getByText('Set for 2 targets.')).toBeVisible()
  await expect(confirm).toHaveCount(0)
  await expect(page.locator('main h1')).toBeFocused()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await confirm.click()
  await box.getByRole('link', { name: 'Group 5' }).click()
  await expect(page.getByRole('heading', { name: /Group 5/, level: 1 })).toBeVisible()
  await goTo(page, 'Sessions')
  const [session] = await saved(page)
  expect(session?.groups.map((g) => [g.faceId, g.cartridgeId, g.distance])).toEqual([
    ...[precision, precision, rapid, rapid].map((id) => [id, '38-special', 25]),
    ...[5, 6].map(() => [undefined, '38-special', 25]),
  ])
})

test('a complete match stays complete beside a target that is still open: on the session, in the list and the results', async ({
  page,
}, info) => {
  const own = { disciplineId: 'dsb-25m-grosskaliber-38', cartridgeId: '38-special', distance: 25 }
  const match = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    target(n, { ...own, faceId: n > 4 ? 'issf-25m-rapid-fire-pistol' : 'issf-25m-precision-50m-pistol' }),
  )
  await openSessions(page, info, { id: 's', date: '2025-08-03', ...own, groups: [...match, target(9, own)] })
  const link = page.getByRole('main').getByRole('link', { name: /3 August 2025/ })
  await expect(link).toContainText('400 of 400')
  await expect(link).toContainText('in 8 of 9 groups')
  await expect(link).not.toContainText('so far')
  await page.goto('./#/sessions/s')
  await expect(page.getByRole('region', { name: 'Still open' })).toContainText('Group 9')
  await expect(page.getByRole('region', { name: 'Score' })).toContainText('400 of 400')
  await expect(page.getByRole('region', { name: 'Score' })).not.toContainText('so far')
  await page.goto('./#/sessions/results')
  await expect(page.getByRole('list', { name: 'Disciplines' })).toContainText('400 of 400')
  await expect(page.getByRole('main')).not.toContainText(/incomplete|so far/i)
})

test('a cartridge that the holes on the photos speak against is set on none of their targets', async ({ page }) => {
  test.slow()
  await start(page)
  await choose(page, [await taken(0), await taken(1)])
  await searched(page)
  // the scale is a guess, of which nothing is kept until the user says yes
  await addMarked(page)
  await expect(page.getByRole('heading', { name: 'Photo 2 of 2', level: 1 })).toBeVisible()
  await searched(page)
  await addMarked(page)
  const box = page.getByRole('region', { name: 'Still open' })
  await box.getByRole('button', { name: 'Set distance' }).click()
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Distance' }).getByRole('textbox').fill('50')
  await page.keyboard.press('Enter')
  await box.getByRole('button', { name: 'Choose cartridge' }).click()
  await readQuestion(page)
  const search = page.getByRole('dialog', { name: 'Cartridge' }).getByRole('searchbox')
  await search.fill('45 Auto')
  await search.press('Enter')
  const none = 'Set for no target: the holes do not fit this cartridge.'
  await expect(page.getByRole('status').getByText(none)).toBeVisible()
  await expect(box.getByText('The holes look smaller than 45 Auto, about 8 mm.')).toHaveCount(2)
  await goTo(page, 'Sessions')
  const [session] = await saved(page)
  expect(session?.groups.map((g) => [g.cartridgeId, g.distance])).toEqual([1, 2].map(() => [undefined, 50]))
})
