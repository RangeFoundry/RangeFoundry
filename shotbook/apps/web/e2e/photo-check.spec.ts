/** The screen that checks a photo: what fits on it, the part of the photo it starts with, and its hints. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { closeSetup, fixture, goTo, openOldFile, openSetup, readQuestion, saveFile, sideways, start } from './app.ts'
import { fingersOf, middleOf } from './fingers.ts'
import { openSession, group as target } from './one-session.ts'
import {
  add,
  addMarked,
  answerAll,
  expectAxe,
  expectScale,
  marks,
  onScreen,
  openPhoto,
  openScale,
  photo,
  pick,
  scaleRow,
  screen,
  searched,
  setScaleByHand,
  tap,
  written,
} from './photo-screen.ts'
import {
  airRiflePhoto,
  coinPhoto,
  cutOffPhoto,
  darkPhoto,
  drawnHoles,
  facePhoto,
  farPhoto,
  fiveBullsPhoto,
  onPhoto,
  type PhotoFile,
  plainCoinPhoto,
  softPhoto,
} from './photos.ts'

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 600
const boxOf = async (part: Locator) => {
  const box = await part.boundingBox()
  if (!box) throw new Error('no box')
  return { ...box, right: box.x + box.width, bottom: box.y + box.height }
}
/** The controls to judge a photo by: its buttons, the panel with what is saved, and Add. */
const parts = (page: Page) => [
  page.getByRole('button', { name: 'Zoom in' }),
  page.getByRole('button', { name: 'Whole target' }),
  page.locator('.photo-check-panel'),
  add(page),
]

async function check(page: Page, file: PhotoFile, book = fixture): Promise<void> {
  await start(page)
  await openOldFile(page, book)
  await openPhoto(page)
  await pick(page, file)
  await searched(page)
}

test('photo, panel and Add are on one screen without scrolling', async ({ page }, info) => {
  await check(page, await facePhoto())
  const sizes = isPhone(page)
    ? [
        { width: 390, height: 844 },
        { width: 390, height: 760 },
      ]
    : [{ width: 1280, height: 800 }]
  for (const size of sizes) {
    await page.setViewportSize(size)
    for (const part of parts(page)) await expect(part).toBeInViewport({ ratio: 1 })
    const view = await boxOf(photo(page))
    expect(view.y).toBeGreaterThanOrEqual(0)
    // under the line that says what it replaces
    expect(view.height).toBeGreaterThanOrEqual(208)
    const side = await boxOf(written(page))
    // below the photo on a phone, right of it on a wide screen
    if (isPhone(page)) expect(side.y).toBeGreaterThan(view.bottom)
    else expect(side.x).toBeGreaterThan(view.right)
    await page.screenshot({ path: info.outputPath(`check-${size.height}.png`) })
  }
  const heights = await page
    .locator('.photo-check-bar button')
    .evaluateAll((all) => all.map((e) => e.getBoundingClientRect().height))
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(isPhone(page) ? 50 : 44)
})

test('the photo starts at the marks, and a button shows the whole face', async ({ page }) => {
  await check(page, await facePhoto())
  const picture = photo(page).locator('image')
  const [view, whole] = [await boxOf(photo(page)), await boxOf(picture)]
  expect(Math.max(whole.width / view.width, whole.height / view.height)).toBeGreaterThan(1.05)
  for (const hole of drawnHoles) {
    const at = await onScreen(page, onPhoto(hole))
    expect(at.x).toBeGreaterThan(view.x)
    expect(at.x).toBeLessThan(view.right)
  }
  await page.getByRole('button', { name: 'Whole target' }).click()
  await expect(page.getByRole('button', { name: 'Whole target' })).toBeDisabled()
  expect((await boxOf(picture)).width).toBeLessThan(whole.width)
})

test('what to do with a selected mark is in view, in place of what is saved', async ({ page }) => {
  await check(page, await facePhoto())
  const count = await marks(page).count()
  await tap(page, onPhoto(drawnHoles[0]))
  for (const name of ['Move', 'Delete mark', 'Done'])
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 })
  await expect(add(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(add(page)).toBeInViewport({ ratio: 1 })
  await expect(marks(page)).toHaveCount(count)
})

test('a poor photo says what helps, offers another one, and still adds its shots', async ({ page }, info) => {
  await check(page, await darkPhoto())
  const hint = page.getByText('The black area hardly stands out from the paper. Use more light.')
  await expect(hint).toBeVisible()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.waitForTimeout(300)
    await expectAxe(page, `hints, ${colorScheme}`)
    await page.screenshot({ path: info.outputPath(`hints-${colorScheme}.png`) })
  }
  await page.getByRole('button', { name: 'Take another photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'Change photo' })
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await addMarked(page)
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toBeVisible()
})

test('a good photo gets no hint, and passes axe with its scale open in both color schemes', async ({ page }) => {
  await check(page, await facePhoto())
  await expect(page.getByRole('button', { name: 'Take another photo' })).toHaveCount(0)
  await openScale(page)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.waitForTimeout(600)
    await expectAxe(page, `the scale, ${colorScheme}`)
  }
})

/** The file of the tests with Group 1 changed by `more`. */
function withGroup(path: string, more: object): string {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  Object.assign(book.sessions[0].groups[0], more)
  writeFileSync(path, JSON.stringify(book))
  return path
}

for (const [what, file] of [
  ['a good photo', facePhoto],
  ['the question about the face', airRiflePhoto],
] as const)
  test(`a phone held sideways has the photo left and Add in view, and the rest scrolls, with ${what}`, async ({
    page,
  }, info) => {
    test.skip(!isPhone(page), 'a phone')
    await check(page, await file())
    const touch = await fingersOf(page)
    const last = page.getByText('All else stays.')
    for (const size of [
      { width: 844, height: 390 },
      { width: 667, height: 375 },
      { width: 568, height: 320 },
    ]) {
      await page.setViewportSize(size)
      await page.evaluate(() => scrollTo(0, 0))
      for (const part of [page.getByRole('button', { name: 'Zoom in' }), photo(page), add(page)])
        await expect(part).toBeInViewport({ ratio: 1 })
      const view = await boxOf(photo(page))
      expect(view.height).toBeGreaterThan(140)
      expect((await boxOf(add(page))).x).toBeGreaterThan(view.right)
      await page.screenshot({ path: info.outputPath(`side-${size.width}.png`) })
      const from = await middleOf(page.locator('.photo-check-panel'))
      await touch('touchStart', [from])
      for (const up of [20, 40, 60, 80]) await touch('touchMove', [{ x: from.x, y: from.y - up }])
      await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20)
      // a finger that rests before it lifts leaves no momentum, which would scroll on in the next size
      await page.waitForTimeout(200)
      await touch('touchEnd', [])
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
      await expect(last).toBeInViewport({ ratio: 1 })
      // the photo and Save stay
      await expect(photo(page)).toBeInViewport({ ratio: 1 })
      await expect(add(page)).toBeInViewport({ ratio: 1 })
      expect((await boxOf(last)).bottom).toBeLessThanOrEqual((await boxOf(page.locator('.photo-check-bar'))).y)
    }
  })

test('on a small phone the photo and Save are in view, and a swipe over the photo brings the rest', async ({
  page,
}, info) => {
  test.skip(!isPhone(page), 'a phone')
  await page.setViewportSize({ width: 320, height: 568 })
  // the page was scrolled down to New photo: the photo comes into view by itself, clear of the header and the bar
  await check(page, await facePhoto())
  const bar = await boxOf(page.locator('.photo-check-bar'))
  const view = await boxOf(photo(page))
  expect(view.bottom).toBeLessThanOrEqual(bar.y)
  // the result is never out of view beside the button that saves it
  const says = page.locator('.photo-check-result')
  await expect(says).toBeInViewport({ ratio: 1 })
  expect((await boxOf(says)).y).toBeGreaterThanOrEqual(view.bottom)
  expect((await boxOf(says)).bottom).toBeLessThanOrEqual(bar.y)
  await page.screenshot({ path: info.outputPath('small.png') })
  const touch = await fingersOf(page)
  const from = await middleOf(says)
  await touch('touchStart', [from])
  for (const up of [30, 60, 90, 120]) await touch('touchMove', [{ x: from.x, y: from.y - up }])
  await touch('touchEnd', [])
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20)
  const last = page.getByText(/^Nothing is saved yet\./)
  // the swipe may still run on
  await expect(async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    await expect(last).toBeInViewport({ ratio: 1, timeout: 500 })
    expect((await boxOf(last)).bottom).toBeLessThanOrEqual(bar.y)
  }).toPass({ timeout: 10_000 })
})

test('Undo of the face is reached by keyboard on the photo screen', async ({ page }) => {
  await check(page, await airRiflePhoto())
  await page.getByRole('button', { name: 'Use 10m Air Rifle Target' }).press('Enter')
  await readQuestion(page)
  await page.getByRole('button', { name: 'Change face' }).press('Enter')
  const undo = page.getByRole('button', { name: 'Undo face' })
  await expect(undo).toBeVisible()
  await searched(page)
  // the line stays until the next action, and so does the page below it
  const before = await undo.boundingBox()
  await page.waitForTimeout(8500)
  expect(await undo.boundingBox()).toEqual(before)
  const ofGroup = page.getByRole('button', { name: 'Undo', exact: true })
  for (let i = 0; i < 25 && !(await ofGroup.evaluate((e) => e === document.activeElement)); i++)
    await page.keyboard.press('Shift+Tab')
  await expect(ofGroup).toBeFocused()
  await page.keyboard.press('Enter')
  await searched(page)
  await expect(page.getByText(/^This looks like the 10m Air Rifle Target/)).toBeVisible()
})

for (const [group, faceId] of [
  ['on a face with a black area', 'issf-50m-rifle'],
  ['without a face', undefined],
] as const)
  test(`a pale sheet with a coin is not told about a black area, in a group ${group}`, async ({ page }, info) => {
    await check(page, await coinPhoto(), withGroup(info.outputPath('coin.shotbook.json'), { faceId }))
    await expectScale(page, '1 €')
    await expect(page.getByRole('button', { name: 'Take another photo' })).toHaveCount(0)
  })

test('a scale from a coin that is only guessed asks to check', async ({ page }) => {
  await check(page, await plainCoinPhoto())
  await expect(scaleRow(page)).toContainText('check')
  await expect((await openScale(page)).getByText(/^Scale: a guess, from what looks like a /)).toBeVisible()
})

test('while the scale is set by hand its button stands in place of Save, which then saves with that scale', async ({
  page,
}) => {
  await check(page, await facePhoto())
  await setScaleByHand(page)
  await expect(add(page)).toHaveCount(0)
  const bar = page.locator('.photo-check-bar')
  // the marks lie by the scale to be replaced: the way out does not save them either
  await page.goBack()
  await readQuestion(page)
  const ask = page.getByRole('dialog', { name: 'Discard this photo?' })
  await expect(ask.getByRole('button')).toHaveText(['', 'Keep editing', 'Discard'])
  await ask.getByRole('button', { name: 'Keep editing' }).click()
  await expect(ask).toHaveCount(0)
  // the buttons that save and that leave come where the way back was: the second tap of a double tap is on neither
  await bar.getByRole('button', { name: 'Back to the marks' }).dblclick()
  await expect(add(page)).toBeVisible()
  await page.waitForTimeout(600)
  await expect(photo(page)).toBeVisible()
  await setScaleByHand(page)
  await expect(bar.getByRole('button')).toHaveText(['Use this scale', 'Back to the marks'])
  // the photo stays for a scale by the face
  const by = page.getByRole('radiogroup', { name: 'Set the scale by' })
  await by.getByText('Target face').click()
  await expect(bar.getByRole('button').first()).toHaveText('Fit this face')
  await expect(photo(page)).toBeInViewport({ ratio: 1 })
  await by.getByText('Two points').click()
  for (const x of [0.1, 0.9, 0.5]) await tap(page, { x, y: 0.5 })
  const length = page.getByRole('textbox', { name: 'Distance between the points (mm)' })
  await expect(length).toBeInViewport({ ratio: 1 })
  await length.fill('200')
  await bar.getByRole('button', { name: 'Use this scale' }).click()
  await searched(page)
  await expectScale(page, 'Two points')
  await addMarked(page)
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toBeVisible()
})

/** The holes that the buttons of the photo cover. */
async function covered(page: Page): Promise<number> {
  const [own, holes] = await Promise.all([
    boxOf(page.locator('.photo-tools')),
    marks(page).evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON())),
  ])
  expect(holes.length).toBeGreaterThan(3)
  return holes.filter((h) => h.left < own.right && h.right > own.x && h.top < own.bottom && h.bottom > own.y).length
}

test('the buttons of the photo cover no hole either once a warning has made it lower', async ({ page }) => {
  test.skip(!isPhone(page), 'a phone')
  await page.setViewportSize({ width: 390, height: 844 })
  await start(page)
  await pick(page, await cutOffPhoto())
  await searched(page)
  await expect(page.getByText(/cut off/)).toBeVisible()
  expect(await covered(page)).toBe(0)
})

test('the buttons of the photo stand on it, where they cover no hole', async ({ page }) => {
  test.skip(!isPhone(page), 'a phone')
  await page.setViewportSize({ width: 320, height: 640 })
  await check(page, await facePhoto())
  const tools = page.locator('.photo-tools')
  const [own, on] = [await boxOf(tools), await boxOf(photo(page))]
  expect(own.x >= on.x && own.y >= on.y && own.right <= on.right && own.bottom <= on.bottom).toBe(true)
  expect(await covered(page)).toBe(0)
  const [before, n] = [await boxOf(tools), await marks(page).count()]
  const zoomIn = await boxOf(page.getByRole('button', { name: 'Zoom in' }))
  // the second tap is on the same place, the third just beside the button
  for (const y of [zoomIn.y + 20, zoomIn.y + 20, zoomIn.y - 4]) {
    await page.touchscreen.tap(zoomIn.x + 20, y)
    await page.waitForTimeout(600)
  }
  expect(await boxOf(tools)).toEqual(before)
  await expect(marks(page)).toHaveCount(n)
  await page.setViewportSize({ width: 280, height: 640 })
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

test('saving a blurred photo does not set the face it looks like, though the target before has it', async ({
  page,
}, info) => {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  const [group] = book.sessions[0].groups
  delete group.distance
  book.sessions[0].groups = [
    { ...group, id: 'before', name: 'Before' },
    { ...group, shots: [], faceId: undefined },
  ]
  const path = info.outputPath('soft.shotbook.json')
  writeFileSync(path, JSON.stringify(book))
  await check(page, await softPhoto(3), path)
  await expect(page.getByText(/^The photo is blurred\./)).toBeVisible()
  await answerAll(page)
  const values = page.locator('.photo-check-values')
  const faces = values.getByRole('group', { name: 'Which target face?' }).getByRole('button')
  await expect(faces.first()).toHaveAccessibleName('50m Rifle Target')
  // the user says which it is, where a sharp photo would be saved at once
  await expect(add(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Choose target', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Target face' })).toBeVisible()
})

test('a blurred photo says so also when the face is not sure', async ({ page }) => {
  await check(page, await softPhoto(10))
  await expect(page.getByText('The photo is blurred. Hold still, and tap the target to focus.')).toBeVisible()
})

test('small holes are told by their size on the photo itself, not on the smaller copy that is searched', async ({
  page,
}, info) => {
  const group = { faceId: 'bdmp-bisley-400yd', shots: [] }
  await check(page, await farPhoto(), withGroup(info.outputPath('far.shotbook.json'), group))
  await expect(page.getByText('The holes are only about 5 px wide. Go closer.')).toBeVisible()
})

/** Opens the photo of five bulls as a new group, and says that all its marks are holes. */
async function openBulls(page: Page): Promise<Locator> {
  test.slow()
  await start(page)
  await pick(page, await fiveBullsPhoto())
  await searched(page)
  await answerAll(page)
  // the sheet for 100 m has the same rings at another size, on which the holes would fit too: the app asks which it is
  await expect(add(page)).toHaveCount(0)
  await page.getByRole('group', { name: 'Which target face?' }).getByRole('button').first().click()
  return page.getByRole('button', { name: 'One group per bull' })
}

test('one tap makes a group of each bull, which keeps the face and has its bull as point of aim', async ({ page }) => {
  await (await openBulls(page)).click()
  await expect(page.getByRole('group', { name: 'Points of aim' }).getByRole('button')).toHaveCount(5)
  await expectAxe(page, 'a group for each bull')
  await readQuestion(page)
  await page.getByRole('button', { name: /^Save 5\sgroups$/ }).click()
  await expect(page.getByRole('main').getByRole('link', { name: /^Group \d/ })).toHaveCount(5)
  await goTo(page, 'Sessions')
  type Saved = { faceId: string; aim: { x: number; y: number }; shots: { x: number; y: number }[] }
  const groups: Saved[] = JSON.parse(await saveFile(page)).sessions[0].groups
  // in metres, left to right, top to bottom
  expect(groups.map(({ faceId, aim }) => [faceId, aim.x, aim.y])).toEqual(
    [
      [-0.1365, 0.1365],
      [0.1365, 0.1365],
      [0, 0],
      [-0.1365, -0.1365],
      [0.1365, -0.1365],
    ].map((at) => ['bds-z2-50m-zf', ...at]),
  )
  for (const { aim, shots } of groups) {
    expect(shots.length).toBeGreaterThan(0)
    for (const { x, y } of shots) expect(Math.hypot(x - aim.x, y - aim.y)).toBeLessThan(0.03)
  }
})

test('with a discipline all bulls are one group, also where they were split before it was chosen', async ({ page }) => {
  const split = await openBulls(page)
  const all = await add(page).textContent()
  await split.click()
  await expect(page.getByRole('button', { name: /^Save 5\sgroups$/ })).toBeVisible()
  await openSetup(page)
  await page.getByRole('button', { name: /^Discipline / }).press('Enter')
  await readQuestion(page)
  const sheet = page.getByRole('dialog', { name: 'Discipline' })
  await sheet.getByRole('searchbox').fill('50 m Präz. SG SL KK')
  await sheet.getByRole('region', { name: 'Found' }).getByRole('listitem').first().getByRole('button').first().click()
  await closeSetup(page)
  await expect(page.getByText('With a discipline all bulls are one group again')).toBeVisible()
  await expect(split).toHaveCount(0)
  await expect(add(page)).toHaveText(all ?? '')
})

/** A target of a programme with `n` shots. */
const ofMany = (id: number, n: number) =>
  target(id, 50, {
    faceId: 'issf-50m-rifle',
    cartridgeId: '308-win',
    disciplineId: 'dsb-gk-standardgewehr-50m',
    shots: Array.from({ length: n }, (_, i) => ({ x: i / 100, y: 0 })),
  })

test('a target with a hole fewer than the others asks once whether one is missing, and never stands in the way of saving', async ({
  page,
}, info) => {
  // the day after the session: a photo is asked about whatever the day
  await page.clock.setFixedTime('2026-12-27T18:00:00')
  // its photos were saved without the question
  const older = [ofMany(5, 7), ofMany(6, 7), ofMany(7, 7), ofMany(8, 6)]
  const before = [{ id: 'b', date: '2026-12-26', groups: older }]
  await openSession(page, info, [ofMany(1, 8), ofMany(2, 8), ofMany(3, 8), ofMany(4, 0)], { before })
  await page.goto('./#/sessions/s/groups/g4')
  await pick(page, await facePhoto())
  await searched(page)
  const two = page.getByText('6 here, 8 on the others. Are two missing?')
  await answerAll(page)
  await expect(two).toBeVisible()
  await expect(marks(page)).toHaveCount(6)
  await expect(add(page)).toBeEnabled()
  await expectAxe(page, 'a hole fewer than the others')

  await page.getByRole('button', { name: 'It missed' }).click()
  await expect(page.getByText('7 here, 8 on the others. Is one missing?')).toBeVisible()
  await expect(add(page)).toHaveText('Save 7 shots')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(two).toBeVisible()
  await readQuestion(page)
  await page.getByRole('button', { name: 'Mark it' }).press('Enter')
  await expect(screen(page)).toContainText('Tap where the other 2 are.')
  await expect(photo(page)).toBeFocused()
  await expect(marks(page)).toHaveCount(6)

  await readQuestion(page)
  await add(page).click()
  await expect(screen(page)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Change holes' })).toBeVisible()
  await expect(two).toHaveCount(0)
  // nor on its day: saving with the question in view was the answer
  await page.clock.setFixedTime('2026-12-26T18:00:00')
  await page.goto('./#/sessions/s')
  await page.goto('./#/sessions/s/groups/g4')
  await expect(page.getByRole('button', { name: 'Change holes' })).toBeVisible()
  await expect(two).toHaveCount(0)

  // one that nobody was asked about is, on its day alone
  const question = page.getByText('6 here, 7 on the others. Is one missing?')
  await page.goto('./#/sessions/b/groups/g8')
  await expect(question).toBeVisible()
  await page.clock.setFixedTime('2026-12-27T18:00:00')
  await page.goto('./#/sessions/b')
  await page.goto('./#/sessions/b/groups/g8')
  await expect(page.getByRole('button', { name: 'Change holes' })).toBeVisible()
  await expect(question).toHaveCount(0)
  await page.clock.setFixedTime('2026-12-26T18:00:00')
  await page.goto('./#/sessions/b')
  await page.goto('./#/sessions/b/groups/g8')
  await readQuestion(page)
  await page.getByRole('button', { name: 'It missed' }).click()
  await expect(question).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo', exact: true }).first().click()
  await expect(question).toBeVisible()
  await readQuestion(page)
  await page.getByRole('button', { name: '6 is right' }).click()
  await expect(question).toHaveCount(0)
  await page.goto('./#/sessions/b')
  await page.goto('./#/sessions/b/groups/g8')
  await expect(page.getByRole('button', { name: 'Change holes' })).toBeVisible()
  await expect(question).toHaveCount(0)
})

test.describe('on a phone in a browser with its bars', () => {
  test.use({ viewport: { width: 390, height: 664 } })

  test('saving answers no question whose answers the bar covers: the saved target asks', async ({ page }, info) => {
    await page.clock.setFixedTime('2026-12-26T18:00:00')
    await openSession(page, info, [ofMany(1, 7), ofMany(2, 7), ofMany(3, 7), ofMany(4, 0)])
    await page.goto('./#/sessions/s/groups/g4')
    await pick(page, await facePhoto())
    await searched(page)
    await answerAll(page)
    const question = page.getByText('6 here, 7 on the others. Is one missing?')
    await expect(question).toBeInViewport()
    await add(page).click()
    await expect(screen(page)).toHaveCount(0)
    await expect(question).toBeVisible()
  })
})
