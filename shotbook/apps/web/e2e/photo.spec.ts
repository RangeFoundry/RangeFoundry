import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import {
  closeSetup,
  fixture,
  goTo,
  groupAction,
  openOldFile,
  openSetup,
  openValues,
  readQuestion,
  saveFile,
  start,
  whole,
} from './app.ts'
import {
  add,
  addMarked,
  answer,
  answerAll,
  closeScale,
  deleteMarks,
  discard,
  expectAxe,
  expectScale,
  faceRow,
  giveShots,
  leaving,
  marks,
  openFaces,
  openPhoto,
  openScale,
  openShots,
  photo,
  pick,
  placesOf,
  press,
  pressAdd,
  scaleRow,
  screen,
  searchAgain,
  searched,
  searching,
  setScaleByHand,
  setupFace,
  tap,
  written,
} from './photo-screen.ts'
import {
  airRiflePhoto,
  bdmpPhoto,
  bisleyPhoto,
  blankPhoto,
  clumpPhoto,
  coinPhoto,
  drawnHoles,
  facePhoto,
  lightCentrePhoto,
  movingPhoto,
  onPhoto,
  onPistolPhoto,
  type PhotoFile,
  phonePhoto,
  pistolPhoto,
  pistolSheet,
  plainPhoto,
  sheetHoles,
  sheetPhoto,
} from './photos.ts'

const rifleScale = 'Scale: the 50m Rifle Target on the photo.'

/** Opens the scale by hand and fills in two points, the aim and the distance. */
async function enterScale(page: Page): Promise<void> {
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await setScaleByHand(page)
  for (const x of [0.1, 0.9, 0.5]) await tap(page, { x, y: 0.5 })
  await page.getByRole('textbox', { name: 'Distance between the points (mm)' }).fill('200')
}

/** The shots of Group 1 in the saved file, mm. */
async function savedShots(page: Page): Promise<{ x: number; y: number }[]> {
  await goTo(page, 'Sessions')
  const file = JSON.parse(await saveFile(page))
  return file.sessions[0].groups[0].shots.map((s: { x: number; y: number }) => ({ x: s.x * 1000, y: s.y * 1000 }))
}

const near = (shots: { x: number; y: number }[], h: { x: number; y: number }, mm: number) =>
  shots.some((s) => Math.hypot(s.x - h.x, s.y - h.y) < mm)

test.beforeEach(async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
})

test('marks the holes of a photo; add, move and delete one, confirm, and undo them together', async ({
  page,
}, info) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expectScale(page, rifleScale)
  await expect(page.getByText('Simpler search used')).toHaveCount(0)
  const found = await marks(page).count()
  expect(found).toBeGreaterThanOrEqual(5)
  await expectAxe(page, 'marks')
  await photo(page).screenshot({ path: info.outputPath('marks.png') })

  // add one in the white, move it by keyboard, delete another
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await expect(marks(page)).toHaveCount(found + 1)
  const own = page.getByRole('button', { name: /^Mark \d+, by you/ })
  const before = await own.getAttribute('aria-label')
  await own.focus()
  await page.keyboard.press('Alt+Shift+ArrowLeft')
  await expect(own).not.toHaveAttribute('aria-label', before ?? '')
  await tap(page, onPhoto(drawnHoles[0]))
  await expect(page.getByText(/^Mark \d+: drag it to move it\.$/)).toBeVisible()
  await expectAxe(page, 'a mark selected')
  await page.getByRole('button', { name: 'Delete mark' }).click()
  await expect(marks(page)).toHaveCount(found)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(marks(page)).toHaveCount(found + 1)

  const strip = page.getByRole('region', { name: 'Pinned statistics' })
  const count = Number((await add(page).textContent())?.match(/\d+/)?.[0])
  await addMarked(page)
  await expect(page.getByText(`Shots replaced with ${count} from the photo.`)).toBeVisible()
  await expect(strip.getByText(String(count), { exact: true })).toBeVisible()
  const shots = await savedShots(page)
  expect(shots).toHaveLength(count)
  expect(drawnHoles.filter((h) => near(shots, h, 1.5)).length).toBeGreaterThanOrEqual(5)
})

test('one undo takes the shots of a photo back together', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await pressAdd(page)
  await page.getByRole('button', { name: 'Undo photo' }).click()
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toHaveCount(0)
  expect(await savedShots(page)).toHaveLength(5)
})

test('without a face the scale is set by two points and the aim point', async ({ page }) => {
  await openPhoto(page)
  await pick(page, plainPhoto())
  await searched(page)
  await expect(page.getByText('The size of the 50m Rifle Target on this photo is missing.')).toBeVisible()
  const use = page.getByRole('button', { name: 'Use this scale' })
  // the points are 448 px apart: at 75 mm the drawn holes show at 0.75 of the .308 bullet, as holes in paper do
  await tap(page, { x: 0.1, y: 0.5 })
  await tap(page, { x: 0.9, y: 0.5 })
  await expect(use).toBeDisabled()
  await tap(page, { x: 0.5, y: 0.5 })
  const length = page.getByRole('textbox', { name: 'Distance between the points (mm)' })
  await length.fill('75000000000')
  await expect(page.getByText('Enter a number up to 10000.')).toBeVisible()
  await expect(use).toBeDisabled()
  await length.fill('75')
  await expectAxe(page, 'scale by hand')
  await use.click()
  await expectScale(page, 'Scale: your two points.')
  // the scan has seven holes, one at px 380, 350, found at the size they show at
  await expect(marks(page)).toHaveCount(7)
  // but not so clearly that the app would say so
  await expect(scaleRow(page)).toHaveCount(0)
  await expect(add(page)).toHaveText('Replace with 7 shots')
  await pressAdd(page)
  const shots = await savedShots(page)
  expect(shots).toHaveLength(7)
  expect(near(shots, { x: 16.8, y: -11.7 }, 1)).toBe(true)
})

test('a miss marked on a photo goes with it, or is stored with its shots', async ({ page }) => {
  const group = async () => {
    await goTo(page, 'Sessions')
    const { shots, misses } = JSON.parse(await saveFile(page)).sessions[0].groups[0]
    return [shots.length, misses]
  }
  const missOne = async () => {
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    // more than the search fills up
    await giveShots(page, 40)
    await answerAll(page)
    await screen(page).getByRole('button', { name: 'Count as a miss' }).click()
    await expect(screen(page).getByRole('status').first()).toContainText('1 miss, scores 0.')
    return marks(page).count()
  }
  await missOne()
  await discard(page)
  expect(await group()).toEqual([5, undefined])
  const n = await missOne()
  await addMarked(page)
  await expect(page.getByText(`Shots replaced with ${n + 1} from the photo.`)).toBeVisible()
  expect(await group()).toEqual([n, 1])
})

test('once every mark is taken away all shots can be misses, and then no likely hole comes up to check', async ({
  page,
}, info) => {
  // that photo has holes the search is less sure of: a number of shots brings them up
  const set = { cartridgeId: '308-win', faceId: 'nra-b-6' }
  await searchOn(page, info.outputPath('clump.shotbook.json'), set, await clumpPhoto())
  await deleteMarks(page)
  const sheet = page.getByRole('dialog', { name: 'How many shots?' })
  const give = async (way: string | RegExp, n: number) => {
    await page.getByRole('button', { name: way }).click()
    await readQuestion(page)
    await sheet.getByRole('textbox', { name: 'Shots on this target' }).fill(String(n))
    await page.keyboard.press('Enter')
    await expect(sheet).toHaveCount(0)
  }
  const says = screen(page).getByRole('status').first()
  await give('Did every shot miss?', 30)
  await expect(says).toHaveText('0 of 30 marked. 30 misses, score 0.')
  await expect(marks(page)).toHaveCount(0)
  await give('0 of 30 marked.', 40)
  await expect(says).toHaveText('0 of 40 marked. 40 misses, score 0.')
  await expect(marks(page)).toHaveCount(0)
  // one hole after all, and more shots than the misses and it
  await tap(page, { x: 0.2, y: 0.2 })
  await expect(marks(page)).toHaveCount(1)
  await give(/^1 marked and 40 misses/, 50)
  await expect(says).toContainText('1 of 50 marked.')
  await expect(marks(page)).toHaveCount(1)
  await searchAgain(page)
  await searched(page)
  await expect(page.getByRole('button', { name: /^Mark \d+, to check/ })).toHaveCount(0)
})

test('a cancelled photo saves nothing', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await discard(page)
  expect(await savedShots(page)).toHaveLength(5)
})

test('after the first use Photo works offline, with the hole model', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  // autosave runs 300 ms after a change
  await page.waitForTimeout(1000)
  await context.setOffline(true)
  await discard(page)
  await goTo(page, 'Sessions')
  await page.reload()
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  expect(await marks(page).count()).toBeGreaterThanOrEqual(5)
  await expect(page.getByText('Simpler search used')).toHaveCount(0)
  await context.setOffline(false)
})

test('a 12 MP photo stored on its side is searched upright', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await phonePhoto())
  await searched(page)
  const picture = photo(page).locator('image')
  const [width, height] = [await picture.getAttribute('width'), await picture.getAttribute('height')]
  expect(Number(height) / Number(width)).toBeCloseTo(3 / 4, 2)
  await expectScale(page, rifleScale)
  await tap(page, onPhoto(drawnHoles[0]))
  await expect(page.getByText(/^Mark \d+: drag it to move it\.$/)).toBeVisible()
})

test('a HEIC photo the browser cannot open gets a clear message', async ({ page }) => {
  await openPhoto(page)
  const buffer = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(200)])
  await pick(page, { name: 'IMG_1.HEIC', mimeType: '', buffer })
  await expect(page.getByText(/^This browser cannot open HEIC photos\./)).toBeVisible()
  await pick(page, { name: 'notes.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no photo') })
  await expect(page.getByText(/^This file is no photo the browser can open\./)).toBeVisible()
})

test("a photo of another face than the group's says so", async ({ page }, info) => {
  const file = info.outputPath('300m.shotbook.json')
  writeFileSync(file, readFileSync(fixture, 'utf8').replaceAll('issf-50m-rifle', 'issf-300m-rifle'))
  await openOldFile(page, file)
  await expect(page.getByText('300m.shotbook.json')).toBeVisible()
  await openPhoto(page)
  await pick(page, await airRiflePhoto())
  await searched(page)
  const looks = page.getByText('This looks like the 10m Air Rifle Target.')
  await expect(looks).toBeVisible()
  await expectScale(page, 'Scale: the 10m Air Rifle Target on the photo.')
  await expectAxe(page, 'another face')

  // Add saves nothing by the wrong rings: it asks the same
  // the tails of a g are not cut off
  const name = page.getByRole('button', { name: 'Use 10m Air Rifle Target' }).locator('.mantine-Button-label')
  const lines = await name.evaluate((e) => e.clientHeight / Number.parseFloat(getComputedStyle(e).fontSize))
  expect(lines).toBeGreaterThanOrEqual(1.2)
  await pressAdd(page)
  const sheet = page.getByRole('dialog', { name: 'This looks like the 10m Air Rifle Target.' })
  await expect(sheet.getByRole('button', { name: /^Yes/ })).toHaveCount(0)
  await page.waitForTimeout(600)
  await expectAxe(page, 'another face, asked')
  // the group has shots, so that the face asks once more
  await sheet.getByRole('button', { name: 'Use 10m Air Rifle Target' }).click()
  await expect(sheet).toHaveCount(0)
  await readQuestion(page)
  await askFace(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(looks).toBeVisible()
  await expect(setupFace(page)).toContainText('300m Rifle')

  await page.getByRole('button', { name: 'Use 10m Air Rifle Target' }).click()
  await sayChange(page)
  await searched(page)
  await expect(looks).toHaveCount(0)
  await expect(setupFace(page)).toHaveText(/10m Air Rifle Target/)
  await expect(setupFace(page)).not.toHaveText(/Suggestion: 10m/)
  const n = Number((await add(page).textContent())?.match(/\d+/)?.[0])
  await addMarked(page)
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toBeVisible()
  expect(await savedCount(page)).toBe(n)
})

test("Keep measures the photo by the group's face, and that stays until another one is chosen", async ({
  page,
}, info) => {
  await searchFor(page, info.outputPath('keep.shotbook.json'), 'issf-50m-rifle', await airRiflePhoto())
  await page.getByRole('button', { name: 'Keep 50m Rifle Target' }).click()
  await searched(page)
  await expect(page.getByText(/^This looks like/)).toHaveCount(0)
  await expectScale(page, /^Scale: .*50m Rifle Target/)
  await searchAgain(page)
  await searched(page)
  await expectScale(page, /^Scale: .*50m Rifle Target/)
  // the face the user picks later counts
  const sheet = await openFaces(page)
  await sheet.getByRole('searchbox').fill('10m air rifle')
  await sheet.getByRole('searchbox').press('Enter')
  await expect(sheet).toHaveCount(0)
  await sayChange(page)
  await closeSetup(page)
  await searched(page)
  await expectScale(page, 'Scale: the 10m Air Rifle Target on the photo.')
  await expect(page.getByText(/^This looks like/)).toHaveCount(0)
})

/** Opens Photo in Group 1 with `face` in place of the 50 m rifle face, and searches `file`. */
async function searchFor(page: Page, book: string, face: string, file: PhotoFile): Promise<void> {
  writeFileSync(book, readFileSync(fixture, 'utf8').replaceAll('issf-50m-rifle', face))
  await openOldFile(page, book)
  await expect(page.getByText(basename(book))).toBeVisible()
  await openPhoto(page)
  await pick(page, file)
  await searched(page)
}

/** The scale line of the BDMP Nr. 1 target for `m` metres, and the button that says it is that one. */
const expectBdmp = (page: Page, m: number) => expectScale(page, new RegExp(`^Scale: the .*für ${m} m on the photo\\.$`))
/** Picks that target from the faces that look the same, which stand first in the list of the setup. */
/** `hasShots`: the group has some, and asks before they get another face. */
async function pickBdmp(page: Page, m: number, hasShots = false): Promise<void> {
  const same = (await openFaces(page)).getByRole('region', { name: sameRings })
  await same
    .getByRole('button', { name: new RegExp(`für ${m} m`) })
    .first()
    .click()
  if (hasShots) await sayChange(page)
  await closeSetup(page)
}
const sameRings = /^The photo looks the same for these faces of another size/
/** The shots of the group, as its statistics tell. */
const savedCount = async (page: Page) =>
  Number(
    await page
      .getByRole('region', { name: 'Pinned statistics' })
      .getByText('Shots', { exact: true })
      .locator('xpath=following-sibling::p[1]')
      .textContent(),
  )
const askFace = (page: Page) => page.getByRole('dialog', { name: 'Change the group’s face?' })
const sayChange = async (page: Page) => {
  await readQuestion(page)
  await askFace(page).getByRole('button', { name: 'Change face' }).click()
}
const otherFace = (page: Page) => page.getByText(/^This looks like the /)

test('a face of the same rings, first in the list of the setup, changes scale and group face; Undo takes both back', async ({
  page,
}, info) => {
  await searchFor(page, info.outputPath('bdmp.shotbook.json'), 'bdmp-nr1-25m', await bdmpPhoto())
  await expectBdmp(page, 25)
  // the way to the setup stands once no mark is left to check
  await answerAll(page)
  const faces = await openFaces(page)
  await expect(faces.getByRole('region').first()).toHaveAccessibleName(sameRings)
  await page.waitForTimeout(600)
  await expectAxe(page, 'other faces')
  await page.keyboard.press('Escape')
  await expect(faces).toHaveCount(0)
  await closeSetup(page)
  await expectBdmp(page, 25)

  await pickBdmp(page, 50, true)
  await searched(page)
  await expectBdmp(page, 50)
  await expect(otherFace(page)).toHaveCount(0)
  // a new search keeps it
  await searchAgain(page)
  await searched(page)
  await expectBdmp(page, 50)

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await searched(page)
  await expectBdmp(page, 25)
  await expect(otherFace(page)).toHaveCount(0)
})

/** Opens Photo in Group 1, changed by `more`, with a photo of the BDMP Nr. 1 target for 50 m. */
async function openBdmp(page: Page, file: string, more: { faceId?: string | undefined; shots?: [] }): Promise<void> {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  Object.assign(book.sessions[0].groups[0], more)
  writeFileSync(file, JSON.stringify(book))
  await openOldFile(page, file)
  await expect(page.getByText(basename(file))).toBeVisible()
  await openPhoto(page)
  await pick(page, await bdmpPhoto())
  await searched(page)
}

test('a group with shots but no face asks before it takes another face than the one on the photo', async ({
  page,
}, info) => {
  await openBdmp(page, info.outputPath('faceless.shotbook.json'), { faceId: undefined })
  // the marks to check come before the face
  await answerAll(page)
  const now = page.getByText(/^The group’s face is now/)
  /** Another face than the one asked about. */
  const tapOther = async () => {
    await page.locator('#photo-check-face > button').last().click()
    await readQuestion(page)
    const same = page.getByRole('dialog', { name: 'Target face' }).getByRole('region', { name: sameRings })
    // the one on the photo is the first
    await same.getByRole('listitem').nth(1).getByRole('button').first().click()
    await readQuestion(page)
  }
  await tapOther()
  await askFace(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(askFace(page)).toHaveCount(0)
  await expect(now).toHaveCount(0)
  await tapOther()
  await askFace(page).getByRole('button', { name: 'Change face' }).click()
  await expect(now).toBeVisible()
})

test('a face picked in the setup is saved at once, which the photo says, and stays when the photo is discarded', async ({
  page,
}, info) => {
  await openBdmp(page, info.outputPath('tapped.shotbook.json'), { faceId: 'bdmp-nr1-25m', shots: [] })
  await expect(page.getByText(/^Nothing is saved yet\./)).toBeVisible()
  await answerAll(page)
  await pickBdmp(page, 50)
  await searched(page)
  await expectBdmp(page, 50)
  await expect(page.getByText(/^The group’s face is already changed\. No shot is saved/)).toBeVisible()
  await expect(page.getByText(/^Nothing is saved yet\./)).toHaveCount(0)
  await page.goBack()
  const ask = leaving(page)
  // the face is no correction to lose
  await expect(ask.getByText(/^\d+ shots? (is|are) not saved yet\./)).toBeVisible()
  await readQuestion(page)
  await ask.getByRole('button', { name: 'Discard' }).click()
  await expect(photo(page)).toHaveCount(0)
  await goTo(page, 'Sessions')
  expect(JSON.parse(await saveFile(page)).sessions[0].groups[0].faceId).toBe('bdmp-nr1-50m')
})

for (const [disciplineId, scale] of [
  [undefined, 'Scale: a guess. The face looks like the 50m Rifle Target, but others fit too.'],
  ['issf-50m-rifle-prone', rifleScale],
] as const)
  test(`a group without a face, in a session with the discipline ${disciplineId}`, async ({ page }, info) => {
    const book = JSON.parse(readFileSync(fixture, 'utf8'))
    book.sessions[0].disciplineId = disciplineId
    delete book.sessions[0].groups[0].faceId
    const file = info.outputPath('discipline.shotbook.json')
    writeFileSync(file, JSON.stringify(book))
    await openOldFile(page, file)
    await expect(page.getByText('discipline.shotbook.json')).toBeVisible()
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    await expectScale(page, scale)
  })

const others = (n: number) => `Tap where the other ${n} are.`

test('with the shots on the target the search adds marks to check, up to that number', async ({ page }, info) => {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  book.sessions[0].disciplineId = 'cmp-pistol-900'
  const [group] = book.sessions[0].groups
  group.faceId = 'nra-b-6'
  // as many holes as velocities would be expected
  for (const shot of group.shots) delete shot.velocity
  const file = info.outputPath('discipline.shotbook.json')
  writeFileSync(file, JSON.stringify(book))
  await openOldFile(page, file)
  await expect(page.getByText('discipline.shotbook.json')).toBeVisible()
  await openPhoto(page)
  await pick(page, await clumpPhoto())
  await searched(page)
  await answerAll(page)
  const found = await marks(page).count()
  const unsure = page.getByRole('button', { name: /^Mark \d+, to check/ })
  // the series the discipline states for the face is a suggestion, and one tap fills up without a new search
  const sheet = await openShots(page)
  await expectAxe(page, 'shots on this target')
  await sheet.getByRole('button', { name: 'Suggestion: 10 shots' }).click()
  await expect.poll(() => marks(page).count()).toBeGreaterThan(found)
  await giveShots(page, found + 1)
  await expect(marks(page)).toHaveCount(found + 1)
  await expect(unsure).toHaveCount(1)

  // with nothing left to check, the user taps where the others are, or on a mark for one more in its hole
  const status = screen(page).getByRole('status').first()
  await answerAll(page)
  await expect(status).toHaveText(`${found + 1} of ${found + 1} marked.`)
  await giveShots(page, 40)
  await answerAll(page)
  const now = await marks(page).count()
  await expect(status).toHaveText(`${now} of 40 marked. ${others(40 - now)}`)
  await marks(page).first().click({ force: true })
  const estimated = 'The place of 1 shot is estimated.'
  await page.getByRole('button', { name: 'One more hole here' }).click()
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(status).toHaveText(`${now + 1} of 40 marked. ${others(39 - now)} ${estimated}`)
  await expect(add(page)).toHaveText(`Replace with ${now + 1} shots, ${39 - now} missing`)
  // or says that one of them missed the paper
  await page.waitForTimeout(600)
  await screen(page).getByRole('button', { name: 'Count as a miss' }).click()
  await expect(status).toHaveText(`${now + 1} of 40 marked. 1 miss, scores 0. ${others(38 - now)} ${estimated}`)
  await page.getByRole('button', { name: 'Undo', exact: true }).last().click()
  await expect(status).toHaveText(`${now + 1} of 40 marked. ${others(39 - now)} ${estimated}`)
  // a miss and a mark for the same shot are one too many, which the line says and lets the user take back
  await page.waitForTimeout(600)
  await screen(page).getByRole('button', { name: 'Count as a miss' }).click()
  await giveShots(page, now + 1)
  await expect(status).toHaveText(`${now + 1} marked and 1 miss, of ${now + 1} shots: 1 too many. ${estimated}`)
  await screen(page).getByRole('button', { name: 'Take back a miss' }).click()
  await expect(status).toHaveText(`${now + 1} of ${now + 1} marked. ${estimated}`)
  await giveShots(page, now - 1)
  await expect(status).toHaveText(`${now + 1} marked, ${now - 1} shots: 2 too many? ${estimated}`)
  // the number can still be changed with no mark left
  await deleteMarks(page)
  await giveShots(page, 12)
  await expect(status).toHaveText(/^\d+ of 12 marked\./)
})

/** Opens Photo in Group 1, emptied and on the face `faceId`, and searches `photoFile`. */
async function searchEmptied(page: Page, file: string, faceId: string, photoFile: PhotoFile): Promise<void> {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  Object.assign(book.sessions[0].groups[0], { faceId, aim: { x: 0, y: 0 }, shots: [] })
  writeFileSync(file, JSON.stringify(book))
  await openOldFile(page, file)
  await expect(page.getByText(basename(file))).toBeVisible()
  await openPhoto(page)
  await pick(page, photoFile)
  await searched(page)
}

/** Opens Photo on the 10 m moving target with a photo of `bulls` of its bulls. */
async function openMoving(page: Page, file: string, bulls: 'both' | 'one'): Promise<void> {
  await searchEmptied(page, file, 'issf-10m-moving-target', await movingPhoto(bulls))
  await expectScale(page, /^Scale: .*10m Moving Target/)
}

const bullUnknown = (page: Page) => page.getByText(/the photo does not tell which one this is/)

test('a photo of one bull of a moving target warns that scores can be wrong', async ({ page }, info) => {
  await openMoving(page, info.outputPath('moving.shotbook.json'), 'one')
  await expect(bullUnknown(page)).toBeVisible()
  await expectAxe(page, 'one bull')
})

test('a hole on a bull of a moving target lies on the drawn bull, on aim', async ({ page }, info) => {
  await openMoving(page, info.outputPath('moving.shotbook.json'), 'both')
  await expect(bullUnknown(page)).toHaveCount(0)
  // the one hole placed by hand, whatever the search found
  await deleteMarks(page)
  await tap(page, { x: (600 - 70 * 5) / 1200, y: 0.5 })
  await addMarked(page)
  await whole(page).click()
  const face = await page.getByRole('group', { name: /^Target:/ }).boundingBox()
  const shot = await page.getByRole('button', { name: /^Shot 1 on bull 1:/ }).boundingBox()
  if (!face || !shot) throw new Error('the target or its shot has no box')
  expect(shot.x).toBeGreaterThan(face.x)
  expect(shot.x + shot.width).toBeLessThan(face.x + face.width / 2)
  const values = await openValues(page)
  await expect(values.getByText('From aim').first().locator('..')).toContainText(/From aim\s*0\.\d\smm/)
  const [saved] = await savedShots(page)
  expect(Math.hypot((saved?.x ?? 0) + 70, saved?.y ?? 0)).toBeLessThan(1)
})

test('the holes on a sheet of many bulls are saved on their bulls', async ({ page }, info) => {
  const { file, at } = await sheetPhoto()
  await searchEmptied(page, info.outputPath('sheet.shotbook.json'), 'bds-z18-pg', file)
  await expectScale(page, 'Scale: the BDS-PG-Scheibe (Z18) on the photo.')
  await expect(bullUnknown(page)).toHaveCount(0)
  await expectAxe(page, 'sheet of bulls')
  // the holes placed by hand, whatever the search found
  await deleteMarks(page)
  for (const p of at) await tap(page, p)
  await expect(marks(page)).toHaveCount(sheetHoles.length)
  await pressAdd(page)
  await expect(page.getByRole('button', { name: /^Shot 5 on bull \d+:/ })).toBeVisible()
  const saved = await savedShots(page)
  expect(saved).toHaveLength(sheetHoles.length)
  for (const h of sheetHoles) expect(near(saved, h, 1.5)).toBe(true)
})

test('a group face of another ring pattern stays a guess', async ({ page }, info) => {
  // many marks to answer on, one after the other
  test.slow()
  await searchFor(page, info.outputPath('wrong.shotbook.json'), 'bdmp-nr5', await bisleyPhoto())
  await expectScale(page, /^Scale: a guess\. .*Nr\. 5.*, but others fit too\.$/)
  await answerAll(page)
  // the face of the group stands above Save, which confirms it
  await expect(faceRow(page)).toContainText('Nr. 5')
  await page.waitForTimeout(600)
  await expectAxe(page, 'the question for the face')
  await pressAdd(page)
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toBeVisible()
})

/** Opens Photo in Group 1, emptied and on this face, of a session with this cartridge, and searches the photo. */
async function searchOn(
  page: Page,
  file: string,
  { cartridgeId, ...set }: { cartridgeId: string | undefined; faceId: string | undefined; distance?: number },
  photoFile: PhotoFile,
): Promise<void> {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  book.sessions[0].cartridgeId = cartridgeId
  Object.assign(book.sessions[0].groups[0], { ...set, shots: [] })
  writeFileSync(file, JSON.stringify(book))
  await openOldFile(page, file)
  await expect(page.getByText(basename(file))).toBeVisible()
  await openPhoto(page)
  await pick(page, photoFile)
  await searched(page)
}

/** Searches the photo of an air pistol target with 4.5 mm holes, on that face. */
async function openPistol(page: Page, file: string, cartridgeId: string): Promise<void> {
  await searchOn(page, file, { cartridgeId, faceId: 'issf-10m-air-pistol' }, await pistolPhoto())
  await expectScale(page, 'Scale: the 10m Air Pistol Target on the photo.')
}

/** The marks within 3 mm of a point of the air pistol target, as "found" or "to check". */
async function marksAt(page: Page, p: { x: number; y: number }): Promise<(string | undefined)[]> {
  const at = onPistolPhoto(p)
  const all = await placesOf(marks(page))
  // the photo is 1200 x 900 px with 4.5 px per mm
  return all.flatMap(({ label, x, y }) =>
    Math.hypot(x - at.x * 1200, y - at.y * 900) < 3 * 4.5 ? [/, (.+?):/.exec(label)?.[1]] : [],
  )
}

const looksLike = (page: Page) => page.getByText(/^The holes look /)
const diameter = (page: Page) => page.getByRole('textbox', { name: /^Bullet diameter/ })

/** Picks the first cartridge the note on the size of the holes offers. */
async function pickOther(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Choose another cartridge' }).click()
  await page
    .getByRole('dialog', { name: 'Cartridge' })
    .getByRole('button', { name: /^4,5 mm Diabolo/ })
    .click()
  await expect(page.getByRole('dialog', { name: 'Bullet' })).toHaveCount(0)
}

test('the holes of an air pistol are found with 9 mm Luger set, and another cartridge is a pick with its own Undo', async ({
  page,
}, info) => {
  await openPistol(page, info.outputPath('luger.shotbook.json'), '9-mm-luger')
  const note = page.getByText('The holes look smaller than 9 mm Luger, about 4.5 mm.', { exact: true })
  await expect(scaleRow(page)).toContainText('check')
  for (const p of pistolSheet.shots) expect(await marksAt(page, p)).toEqual(['found'])
  // the printed dot is left to check
  await answer(page).click()
  await expect(add(page)).toHaveText(/^Save 6 shots$/)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(add(page)).toHaveText('Save 5, 1 unchecked')

  // about that size first, all others below; closing it changes nothing
  await openScale(page)
  await expect(note).toBeVisible()
  await page.waitForTimeout(600)
  await expectAxe(page, 'another size')
  await page.getByRole('button', { name: 'Choose another cartridge' }).click()
  const list = page.getByRole('dialog', { name: 'Cartridge' })
  await expect(list.getByRole('region').first()).toHaveAccessibleName('About 4.5 mm')
  await expect(list.getByRole('region').first().getByRole('listitem').first()).toHaveText(/^4,5\smm Diabolo/)
  await expect(list.getByRole('region', { name: 'All' })).toBeAttached()
  // the sheet fades in, and half faded its text is too pale
  await page.waitForTimeout(300)
  await expectAxe(page, 'other cartridges')
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await expect(note).toBeVisible()
  await expect(diameter(page)).toHaveValue('9.03')

  await pickOther(page)
  await expect(page.getByText('The group’s cartridge is now 4,5 mm Diabolo.')).toBeVisible()
  await expectScale(page, 'From the face · 4.50 mm · 4,5 mm Diabolo')
  await expect(page.getByText(/^No shot is saved yet\./)).toBeVisible()
  await page.getByRole('button', { name: 'Undo cartridge' }).click()
  await expect(scaleRow(page)).toHaveText(/ 9\.03 mm · 9 mm Luger.*check$/)
  await expect(page.getByText(/^Nothing is saved yet\./)).toBeVisible()

  // a typed size does not hide that of the cartridge picked then, and the group is scored with it
  await openScale(page)
  await diameter(page).fill('8')
  await expect(page.getByText('The holes look smaller than 8.00 mm, about 4.5 mm.')).toBeVisible()
  await pickOther(page)
  await expectScale(page, '4.50 mm')
  // Undo brings the typed size back with its cartridge
  await page.getByRole('button', { name: 'Undo cartridge' }).click()
  await openScale(page)
  await expect(diameter(page)).toHaveValue('8.00')
  await pickOther(page)
  await expectScale(page, '4.50 mm')
  await searched(page)
  await pressAdd(page)
  await openValues(page)
  await expect(page.getByRole('main').getByText(/^Scored with a hole of 4\.50 mm/)).toBeVisible()
  await goTo(page, 'Sessions')
  expect(JSON.parse(await saveFile(page)).sessions[0].groups[0].cartridgeId).toBe('4-5-mm-diabolo')
})

for (const [faceId, scale, note] of [
  ['issf-50m-rifle', rifleScale, 1],
  [undefined, 'Scale: a guess. The face looks like the 50m Rifle Target, but others fit too.', 0],
] as const)
  test(`the size of the holes is used, and ${note ? 'told on a sure scale' : 'not told on a guessed one'}`, async ({
    page,
  }, info) => {
    await searchOn(page, info.outputPath('large.shotbook.json'), { cartridgeId: '4-6-x-30', faceId }, await facePhoto())
    await expectScale(page, scale)
    // the holes are 7.8 mm wide, on a photo of 4.6 px per mm
    const radii = await marks(page).evaluateAll((els) =>
      els.map((e) => Number(e.querySelector('circle')?.getAttribute('r'))),
    )
    expect(radii.length).toBeGreaterThanOrEqual(5)
    expect(Math.min(...radii)).toBeGreaterThan(15)
    await openScale(page)
    await expect(looksLike(page)).toHaveCount(note)
    if (note) await expect(looksLike(page)).toHaveText('The holes look larger than 4,6 X 30, about 8 mm.')
  })

test('marks off the rings are asked about once shown, last and alone, and one counts only once it is tapped; a double tap on the answer saves nothing', async ({
  page,
}, info) => {
  await openPistol(page, info.outputPath('answer.shotbook.json'), '9-mm-luger')
  const holes = page.getByRole('switch', { name: /^Hole: Mark \d+, to check: / })
  // for one alone there are two answers, and nothing to tap first
  await expect(holes).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'No, not a hole', exact: true })).toBeVisible()
  await expect(answer(page)).toHaveText('Yes, a hole')
  await answer(page).dblclick()
  await expect(answer(page)).toHaveCount(0)
  // a press at once would be the second of a double tap
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: '7 outside the rings left out · Show' }).click()
  await expect(holes).toHaveCount(4)
  for (const hole of await holes.all()) await expect(hole).not.toBeChecked()
  await expect(answer(page)).toHaveText('None is a hole')
  await expect(add(page)).toHaveText('Save 6, 7 unchecked')
  await expectAxe(page, 'marks off the rings')
  await holes.first().click()
  await expect(answer(page)).toHaveText('1 is a hole, 3 not')
  // another photo starts with none tapped, though its marks have the same ids
  await groupAction(page, 'New photo')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('dialog').getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await pistolPhoto())
  await page.getByRole('dialog').getByRole('button', { name: 'Change photo' }).click()
  await searched(page)
  await answer(page).click()
  await expect(answer(page)).toHaveCount(0)
  await page.waitForTimeout(600)
  await page.getByRole('button', { name: '7 outside the rings left out · Show' }).click()
  await expect(holes).toHaveCount(4)
  await expect(answer(page)).toHaveText('None is a hole')
  await holes.first().click()
  await answer(page).click()
  await expect(holes).toHaveCount(3)
  await page.waitForTimeout(600)
  await answer(page).click()
  await expect(holes).toHaveCount(0)
  await expect(marks(page)).toHaveCount(7)
  await expect(add(page)).toHaveText(/^Save 7 shots$/)
})

test('marks beside the paper are told, and a tap shows them to check', async ({ page }, info) => {
  await openPistol(page, info.outputPath('beside.shotbook.json'), '4-6-x-30')
  const line = page.getByRole('button', { name: '7 outside the rings left out · Show' })
  // also on a phone, above the bar that saves
  await expect(line).toBeInViewport({ ratio: 1 })
  await line.click()
  await expect(page.getByText(/ outside the rings /)).toHaveCount(0)
  const out = [...pistolSheet.backstop, pistolSheet.pin, pistolSheet.miss]
  for (const p of out) await expect.poll(() => marksAt(page, p)).toEqual(['to check'])
  await expect(add(page)).toHaveText(/^Save 5, \d+\sunchecked$/)
  await expectAxe(page, 'marks beside the paper')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(line).toBeVisible()
  for (const p of out) expect(await marksAt(page, p)).toEqual([])
})

test('only holes on the target count: none in the backstop, and a miss on the paper when shown and confirmed', async ({
  page,
}, info) => {
  // the list has no air pistol pellet: this bullet is 4.65 mm wide
  await openPistol(page, info.outputPath('pellet.shotbook.json'), '4-6-x-30')
  await expect(scaleRow(page)).toHaveCount(0)
  const out = [...pistolSheet.backstop, pistolSheet.pin, pistolSheet.miss]
  for (const p of out) expect(await marksAt(page, p)).toEqual([])
  const before = Number((await add(page).textContent())?.match(/\d+/)?.[0])
  // a tap still adds one in the backstop, which is then not shown a second time
  await tap(page, onPistolPhoto(pistolSheet.backstop[0]))
  await expect(add(page)).toHaveText(new RegExp(`^Save ${before + 1}\\b`))
  await page.getByRole('button', { name: /^6 outside the rings left out/ }).click()
  // a press at once would be the second of a double tap
  await page.waitForTimeout(600)
  await expect.poll(() => marksAt(page, pistolSheet.miss)).toEqual(['to check'])
  expect(await marksAt(page, pistolSheet.backstop[0])).toEqual(['by you'])
  // by key: the buttons on the photo are over it
  const at = onPistolPhoto(pistolSheet.miss)
  const all = await placesOf(marks(page))
  const miss = all.findIndex((m) => Math.hypot(m.x - at.x * 1200, m.y - at.y * 900) < 3 * 4.5)
  await marks(page).nth(miss).press('Enter')
  await page.getByRole('button', { name: 'Yes, a hole', exact: true }).click()
  await expect(add(page)).toHaveText(new RegExp(`^Save ${before + 2}\\b`))
  await page.waitForTimeout(600)
  // more shots than holes: the search still offers none beside the paper, but tells them
  await giveShots(page, 30)
  await searchAgain(page)
  await searched(page)
  for (const p of pistolSheet.backstop.slice(1)) expect(await marksAt(page, p)).toEqual([])
})

test('setting the aim point moves no hole, by tap or by keyboard', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await coinPhoto())
  await searched(page)
  await expectScale(page, /^Scale: the .+ on the photo\.$/)
  const chosen = page.getByText(/^Mark \d+: drag it to move it\.$/)
  const places = async () =>
    (await placesOf(page.locator('.photo-mark:not([data-mark="aim"])'))).map(({ x, y }) => [x, y])
  const spot = { x: 0.7, y: 0.3 }
  const found = await marks(page).count()
  await tap(page, spot)
  await expect(marks(page)).toHaveCount(found + 1)
  // a tap at once would be the second of a double tap
  await page.waitForTimeout(400)
  await tap(page, spot)
  await expect(chosen).toBeVisible()
  const before = await places()
  // what to do with a mark stands in the place of the tools
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await page.getByRole('button', { name: 'Set aim point', exact: true }).click()
  await expect(chosen).toHaveCount(0)
  // shown for the keyboard only
  await page.getByRole('button', { name: 'Place aim' }).press('Enter')
  const aim = page.getByRole('button', { name: 'Point of aim' })
  await expect(aim).toBeFocused()
  const placed = await aim.getAttribute('transform')
  await page.keyboard.press('Alt+ArrowLeft')
  await expect(aim).not.toHaveAttribute('transform', placed ?? '')
  expect(await places()).toEqual(before)
  // the mark is no longer selected: a tap adds one
  await tap(page, { x: 0.9, y: 0.1 })
  await expect(marks(page)).toHaveCount(before.length + 1)
  // and one on the point of aim does so too, where a hole may lie
  const box = await aim.boundingBox()
  if (!box) throw new Error('no point of aim')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  await expect(marks(page)).toHaveCount(before.length + 2)
})

test('a deleted mark stays deleted after a new search, and the next tap adds a mark', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  const found = await marks(page).count()
  await tap(page, onPhoto(drawnHoles[0]))
  await page.getByRole('button', { name: 'Delete mark' }).click()
  await expect(marks(page)).toHaveCount(found - 1)
  // select another one, which the new search replaces
  await tap(page, onPhoto(drawnHoles[1]))
  const old = await marks(page).first().getAttribute('data-mark')
  await searchAgain(page)
  await expect(page.locator(`[data-mark="${old}"]`)).toHaveCount(0, { timeout: 30_000 })
  await expect(marks(page)).toHaveCount(found - 1)
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await expect(marks(page)).toHaveCount(found)
})

test('after Add and after Cancel the target is in view', async ({ page }) => {
  const target = page.getByRole('group', { name: /^Target:/ })
  const phone = (page.viewportSize()?.width ?? 0) < 600
  const sizes = [
    { width: 320, height: 568 },
    { width: 375, height: 667 },
  ]
  for (const [end, size] of [
    ['Cancel', undefined],
    ['Add', undefined],
    ...(phone ? sizes.flatMap((z) => [['Cancel', z] as const, ['Add', z] as const]) : []),
  ] as const) {
    if (size) await page.setViewportSize(size)
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    if (end === 'Add') await addMarked(page)
    else await discard(page)
    await expect(target).toBeInViewport({ ratio: 0.8 })
    await goTo(page, 'Sessions')
  }
})

test('Keep of a face whose rings do not match says so, keeps the marks to check, and says so above Save', async ({
  page,
}, info) => {
  await searchFor(page, info.outputPath('misfit.shotbook.json'), 'issf-300m-rifle', await airRiflePhoto())
  const found = await marks(page).count()
  expect(found).toBeGreaterThanOrEqual(5)
  await tap(page, { x: 0.1, y: 0.9 })
  await page.getByRole('button', { name: 'Keep 300m Rifle Target' }).click()
  await searched(page)
  const why = 'Scale: a guess. The rings on the photo do not match the 300m Rifle Target.'
  await expectScale(page, why)
  expect(await marks(page).count()).toBeGreaterThanOrEqual(found + 1)
  await answerAll(page)
  // it stands above Save, which confirms it
  await expect(page.locator('.photo-check-values').getByText(why)).toBeVisible()
  await expect(faceRow(page)).toContainText('300m Rifle Target')
})

test('held sideways, Save where it stands takes no guessed scale whose question is out of view', async ({
  page,
}, info) => {
  test.slow()
  await page.setViewportSize({ width: 844, height: 390 })
  await searchFor(page, info.outputPath('sideways.shotbook.json'), 'issf-300m-rifle', await airRiflePhoto())
  await page.getByRole('button', { name: 'Keep 300m Rifle Target' }).click()
  await searched(page)
  await answerAll(page)
  const face = page.locator('.photo-check-values [data-confirmed]').first()
  await expect(face).not.toBeInViewport({ ratio: 1 })
  await press(page, add(page))
  await expect(face).toBeInViewport({ ratio: 1 })
  await expect(page.getByText(/^Nothing is saved yet: /)).toBeAttached()
  // a press at once would be the second of a double tap
  await page.waitForTimeout(600)
  await press(page, add(page))
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toBeVisible()
})

test('the shots are added once, however often Save is tapped before the worker ends', async ({ page }, info) => {
  await page.evaluate(() => {
    const Real = Worker
    window.Worker = class extends Real {
      override postMessage(data: unknown) {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
        if (!JSON.stringify(data).includes('straighten')) super.postMessage(data)
        else setTimeout(() => this.dispatchEvent(new Event('error')), 500)
      }
    }
  })
  await searchFor(page, info.outputPath('once.shotbook.json'), 'bdmp-nr5', await bisleyPhoto())
  await answerAll(page)
  const n = Number((await add(page).textContent())?.match(/\d+/)?.[0])
  await page.locator('.photo-check-values').scrollIntoViewIfNeeded()
  await add(page).evaluate((save: HTMLElement) => {
    save.click()
    save.click()
  })
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\.$/)).toBeVisible()
  await page.waitForTimeout(500)
  expect(await savedShots(page)).toHaveLength(n)
})

test('a group face the catalogue does not know gets a note', async ({ page }, info) => {
  await searchFor(page, info.outputPath('unknown.shotbook.json'), 'no-such-face', await airRiflePhoto())
  const note = /^The photo shows another face than the group has\./
  await expect(page.getByText(note)).toBeVisible()
})

test('a way out while the worker keeps silent says that it waits, and can be taken back', async ({ page }) => {
  await page.evaluate(() => {
    const Real = Worker
    window.Worker = class extends Real {
      // it never hears of the photo to keep
      override postMessage(data: unknown) {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
        if (!JSON.stringify(data).includes('straighten')) super.postMessage(data)
      }
    }
  })
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await pressAdd(page)
  await page.goBack()
  const waits = page.getByRole('dialog', { name: 'One moment' })
  await expect(waits.getByText(/after 90 seconds at the latest\.$/)).toBeVisible()
  await page.waitForTimeout(600)
  await expectAxe(page, 'waiting')
  await waits.getByRole('button', { name: 'Stay here' }).click()
  await expect(waits).toHaveCount(0)
  await expect(photo(page)).toBeVisible()
})

test('leaving the group asks before it drops a corrected photo', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await tap(page, onPhoto({ x: 0, y: 65 }))
  const count = await marks(page).count()
  const ask = leaving(page)
  await page.goBack()
  await readQuestion(page)
  await ask.getByRole('button', { name: 'Keep editing' }).click()
  await expect(ask).toHaveCount(0)
  await expect(marks(page)).toHaveCount(count)
  await page.goBack()
  await readQuestion(page)
  // red in both themes; the other text buttons are blue in dark
  for (const [colorScheme, red] of [
    ['light', 'rgb(201, 42, 42)'],
    ['dark', 'rgb(255, 107, 107)'],
  ] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(ask.getByRole('button', { name: 'Discard' })).toHaveCSS('color', red)
  }
  await ask.getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByRole('link', { name: 'Group 1' }).first()).toBeVisible()
})

/** Opens Group 1, emptied and with nothing said, on a photo of the BDS handgun target, which has a light centre, with 9 mm holes. */
async function openLightCentre(page: Page, file: string): Promise<void> {
  await searchOn(page, file, { cartridgeId: undefined, faceId: undefined, distance: 25 }, await lightCentrePhoto())
  await answerAll(page)
  await expect(setupFace(page)).toContainText('BDS-Kurzwaffenscheibe (Z9)')
}

test('a guessed face is a suggestion in the setup, and counts only with a tap', async ({ page }, info) => {
  // two searches, on a busy computer too
  test.slow()
  await openLightCentre(page, info.outputPath('light.shotbook.json'))
  const same = (await openFaces(page)).getByRole('region').first()
  await expect(same.getByRole('listitem').first()).toContainText('BDS-Kurzwaffenscheibe (Z9)')
  await expect(same.getByRole('listitem').nth(1)).toContainText('25m Precision and 50m Pistol Target')
  // a face kept out of the search is not offered with them
  await expect(same.getByRole('listitem').filter({ hasText: 'PL12' })).toHaveCount(0)
  await page.waitForTimeout(600)
  await expectAxe(page, 'the list of faces')
  await page.keyboard.press('Escape')
  await page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Confirm Target face/ })
    .click()
  await closeSetup(page)
  await searched(page)
  await expectScale(page, /^Scale: the BDS-Kurzwaffenscheibe/)
})

test('with no bullet said, the size of the holes is a suggestion in the fields, which counts only with a yes', async ({
  page,
}, info) => {
  await openLightCentre(page, info.outputPath('light.shotbook.json'))
  await expectScale(page, /About 9 mm, on a guessed scale$/)
  await openScale(page)
  await expect(diameter(page)).toHaveValue('')
  await expect(diameter(page)).toHaveAttribute('placeholder', '9.00')
  await expect(looksLike(page)).toContainText('The holes look about 9 mm wide; the bullet can be a little larger.')
  await expect(page.getByText('This size rests on a guessed scale.', { exact: true })).toBeVisible()
  await page.waitForTimeout(600)
  await expectAxe(page, 'the suggested bullet')
  await closeScale(page)
  // others make the same hole
  const cartridge = page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Cartridge/ })
  await openSetup(page)
  await expect(cartridge).toHaveText(/Choose/)
  await cartridge.click()
  const list = page.getByRole('dialog', { name: 'Cartridge' })
  await expect(list.getByRole('region').first()).toHaveAccessibleName('About 9 mm, on a guessed scale')
  await expect(list.getByRole('region').first().getByRole('listitem').first()).toHaveText(/^9\smm Luger/)
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await closeSetup(page)

  await (await openScale(page)).getByRole('button', { name: 'Confirm Bullet diameter: 9.00' }).click()
  await expect(diameter(page)).toHaveValue('9.00')
  await expect(looksLike(page)).toHaveCount(0)
  await diameter(page).fill('')
  await closeScale(page)
  await openSetup(page)
  await cartridge.click()
  // it comes up where the tap that opened the list was: at once it would be a double tap
  await page.waitForTimeout(600)
  await list
    .getByRole('button', { name: /^9 mm Luger/ })
    .first()
    .click()
  await closeSetup(page)
  await expectScale(page, /9\.03 mm · 9 mm Luger/)
})

for (const way of ['the close button', 'Back', 'a link'] as const)
  test(`leaving by ${way} offers to save the shots, and asks for a guessed face as the button does`, async ({
    page,
  }, info) => {
    test.slow()
    await openLightCentre(page, info.outputPath('leave.shotbook.json'))
    await answerAll(page)
    const count = await marks(page).count()
    const leave = async () => {
      if (way === 'the close button') await screen(page).getByRole('button', { name: 'Cancel', exact: true }).click()
      else if (way === 'Back') await page.goBack()
      // the photo covers every link: the address stands for one
      else await page.evaluate(() => location.assign('#/library'))
      await readQuestion(page)
    }
    const ask = page.getByRole('dialog', { name: 'Save the shots?' })
    const save = ask.getByRole('button', { name: `Save ${count} shots` })
    await leave()
    await expect(ask.getByText(`${count} shots are not saved yet.`)).toBeVisible()
    await expectAxe(page, 'leaving')
    await page.keyboard.press('Escape')
    await expect(ask).toHaveCount(0)
    await expect(marks(page)).toHaveCount(count)

    await leave()
    await save.click()
    const guess = page.getByRole('dialog', { name: /^Is this the BDS-Kurzwaffenscheibe/ })
    await expect(guess).toBeVisible()
    await readQuestion(page)
    // no yes: back to the photo with nothing lost
    await page.keyboard.press('Escape')
    await expect(guess).toHaveCount(0)
    await expect(marks(page)).toHaveCount(count)

    await leave()
    await save.click()
    await readQuestion(page)
    await guess.getByRole('button', { name: `Yes, save ${count} shots` }).click()
    await expect(photo(page)).toHaveCount(0)
    if (way === 'the close button') await expect(page.getByText(`${count} shots saved.`)).toBeVisible()
    if (way === 'Back') await expect(page.getByRole('link', { name: 'Group 1' }).first()).toBeVisible()
    if (way === 'a link') await expect(page).toHaveURL(/#\/library/)
    await goTo(page, 'Sessions')
    expect(JSON.parse(await saveFile(page)).sessions[0].groups[0].shots).toHaveLength(count)
  })

test('a save after a way out that was cancelled stays in the group', async ({ page }, info) => {
  test.slow()
  await openLightCentre(page, info.outputPath('stay.shotbook.json'))
  await answerAll(page)
  const count = await marks(page).count()
  const guess = page.getByRole('dialog', { name: /^Is this the BDS-Kurzwaffenscheibe/ })
  await page.goBack()
  await readQuestion(page)
  await page
    .getByRole('dialog', { name: 'Save the shots?' })
    .getByRole('button', { name: `Save ${count} shots` })
    .click()
  await expect(guess).toBeVisible()
  await readQuestion(page)
  await page.keyboard.press('Escape')
  await expect(guess).toHaveCount(0)
  // the button confirms the face that stands above it
  await pressAdd(page)
  await expect(photo(page)).toHaveCount(0)
  await expect(page.getByText(`${count} shots saved.`)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Group 1' })).toBeVisible()
})

test('Back once more while the shots are saved goes one page back, not two', async ({ page }) => {
  await page.evaluate(() => {
    const Real = Worker
    window.Worker = class extends Real {
      // the photo to keep takes a moment
      override postMessage(data: unknown) {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
        const send = () => super.postMessage(data)
        if (JSON.stringify(data).includes('straighten')) setTimeout(send, 2000)
        else send()
      }
    }
  })
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await page.goBack()
  await readQuestion(page)
  await page
    .getByRole('dialog', { name: 'Save the shots?' })
    .getByRole('button', { name: /^Replace/ })
    .click()
  await page.goBack()
  await expect(photo(page)).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Group 1' }).first()).toBeVisible()
  // a second step would have come by now
  await page.waitForTimeout(500)
  await expect(page.getByRole('link', { name: 'Group 1' }).first()).toBeVisible()
})

test('on a phone 320 px wide the whole name of the face is shown', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'phones')
  await page.setViewportSize({ width: 320, height: 568 })
  // the face with the same rings and a black centre
  const issf = await lightCentrePhoto('issf-25m-precision-50m-pistol')
  await searchOn(page, info.outputPath('narrow.shotbook.json'), { cartridgeId: undefined, faceId: undefined }, issf)
  await answerAll(page)
  const name = faceRow(page).getByText('25m Precision and 50m Pistol Target')
  const cut = await name.evaluate((el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
  expect(cut).toBe(false)
  await page.screenshot({ path: info.outputPath('narrow.png') })
})

test('leaving without a mark to save only discards or goes on', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await deleteMarks(page)
  await page.goBack()
  await readQuestion(page)
  const ask = page.getByRole('dialog', { name: 'Discard this photo?' })
  await expect(ask.getByText(/^Your corrections are lost\./)).toBeVisible()
  await expect(ask.getByRole('button', { name: /^(Save|Replace)/ })).toHaveCount(0)
  await ask.getByRole('button', { name: 'Keep editing' }).click()
  await expect(ask).toHaveCount(0)
  await expect(photo(page)).toBeVisible()
})

test('Replace is in view without scrolling, wider than the button beside it, and says what goes and what stays', async ({
  page,
}) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expect(page.getByText('Replaces the 5 shots of Group 1.', { exact: true })).toBeVisible()
  await expect(page.getByText('All else stays.', { exact: true })).toBeVisible()
  await expect(add(page)).toBeInViewport({ ratio: 1 })
  const [save, keep] = await Promise.all(
    [add(page), page.getByRole('button', { name: 'Keep old', exact: true })].map((b) => b.boundingBox()),
  )
  expect(save?.width).toBeGreaterThan((keep?.width ?? 0) * 1.4)
})

test('the focus stays on the screen when the control that had it goes', async ({ page }) => {
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expect(photo(page)).toBeFocused()
  await openScale(page)
  await page.getByRole('button', { name: 'Set scale by hand' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Back to the marks' })).toBeVisible()
  await expect(photo(page)).toBeFocused()
  await page.getByRole('button', { name: 'Back to the marks' }).press('Enter')
  await expect(photo(page)).toBeFocused()
  await marks(page).first().press('Enter')
  await page.getByRole('button', { name: 'Delete mark' }).press('Enter')
  await expect(photo(page)).toBeFocused()
  await add(page).press('Enter')
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeFocused()
})

test.describe('with no hole on the photo', () => {
  test.use({ serviceWorkers: 'block' })

  test('with no hole found the photo asks for the bullet there, and never saves 0 shots', async ({
    page,
    context,
  }, info) => {
    // the model would take a digit of the empty target for a hole
    await context.route('**/*.wasm', (route) => route.fulfill({ status: 404 }))
    await searchOn(
      page,
      info.outputPath('none.shotbook.json'),
      { cartridgeId: undefined, faceId: 'issf-50m-rifle' },
      await blankPhoto(),
    )
    const asks = page.getByText('No holes found. Tap each hole on the photo.')
    await expect(asks).toBeVisible()
    await expect(page.getByText('Which bullet was it?')).toBeVisible()
    await expect(page.getByText('Were there more shots?')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Save shots', exact: true })).toBeDisabled()
    await expect(page.getByText(/Save 0 shots|^Quick check/)).toHaveCount(0)
    await expectAxe(page, 'no holes')
    await page.getByRole('button', { name: 'Search again' }).click()
    await searched(page)
    await expect(asks).toBeVisible()
    // a cartridge picked there is the group's, and gives the size to search with
    await screen(page)
      .getByRole('button', { name: /^Cartridge/ })
      .click()
    await page.getByRole('searchbox').fill('308 win')
    await page.getByRole('searchbox').press('Enter')
    await expect(diameter(page)).toHaveValue('7.85')
    await searched(page)
    // the line leads to the setup without a hole too
    await expect(written(page)).toContainText('308 Win.')
    await openSetup(page)
    await expect(page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Cartridge/ })).toHaveText(
      /308 Win\./,
    )
    await closeSetup(page)
    // a hole tapped by hand is one to add, and the question goes
    await tap(page, { x: 0.5, y: 0.5 })
    await expect(add(page)).toHaveText('Save 1 shot')
    await expect(asks).toHaveCount(0)
  })

  test('a target that every shot missed is saved from its photo, also with a face that only the photo shows', async ({
    page,
    context,
  }, info) => {
    await context.route('**/*.wasm', (route) => route.fulfill({ status: 404 }))
    await searchOn(
      page,
      info.outputPath('missed.shotbook.json'),
      { cartridgeId: undefined, faceId: undefined },
      await blankPhoto(),
    )
    const say = (n: string) =>
      page.getByRole('dialog', { name: 'How many shots?' }).getByRole('button', { name: n, exact: true })
    await page.getByRole('button', { name: 'Did every shot miss?' }).click()
    await readQuestion(page)
    await say('10').click()
    await expect(screen(page).getByRole('status').first()).toHaveText('0 of 10 marked. 10 misses, score 0.')
    // another number is one of misses too
    await page.getByRole('button', { name: '0 of 10 marked.' }).click()
    await readQuestion(page)
    await say('5').click()
    await expect(add(page)).toHaveText('Save 5 shots')
    await expectAxe(page, 'all missed')
    await addMarked(page)
    await expect(photo(page)).toHaveCount(0)
    await goTo(page, 'Sessions')
    const [group] = JSON.parse(await saveFile(page)).sessions[0].groups
    expect(group).toMatchObject({ faceId: 'issf-50m-rifle', shots: [], misses: 5 })
  })
})

/** Lets the download of the model stand still. The app gives it up after 200 s, not 20: a slow machine still searches then. */
async function standStill(context: BrowserContext): Promise<void> {
  await context.route('**/*.wasm', () => undefined)
  await context.route('**/worker-*.js', async (route) => {
    const response = await route.fetch()
    const code = await response.text()
    const later = code.replace('=2e4', '=2e5')
    expect(later).not.toBe(code)
    await route.fulfill({ response, body: later })
  })
}

test.describe('without the hole model', () => {
  test.use({ serviceWorkers: 'block' })

  test('a scale by hand does not wait for a download that stands still', async ({ page, context }) => {
    test.slow()
    // never answered
    await context.route('**/*.wasm', () => undefined)
    await openPhoto(page)
    await pick(page, await facePhoto())
    await enterScale(page)
    // the first search still waits for the model
    await expect(searching(page)).toBeVisible()
    await page.getByRole('button', { name: 'Use this scale' }).click()
    await expectScale(page, 'Two points')
    await expect(page.getByRole('alert').filter({ hasText: 'is still downloading' })).toBeVisible()
    await expect(add(page)).toBeEnabled()
    // the download is given up after 20 s, and the note says so
    await expect(page.getByRole('alert').filter({ hasText: 'could not be downloaded' })).toBeVisible({
      timeout: 25_000,
    })
  })

  test('after a failed download a scale by hand and a new search tell of the failure', async ({ page, context }) => {
    await context.route('**/*.wasm', (route) => route.fulfill({ status: 404 }))
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    const failed = page.getByRole('alert').filter({ hasText: 'could not be downloaded' })
    await expect(failed).toContainText('Simpler search used')
    await enterScale(page)
    await page.getByRole('button', { name: 'Use this scale' }).click()
    await expectScale(page, 'Scale: your two points.')
    await expect(failed).toBeVisible()
    await searchAgain(page)
    await searched(page)
    await expect(failed).toBeVisible()
  })

  test('a model that comes after the search is offered for the next one', async ({ page, context }) => {
    const { promise: held, resolve: release } = Promise.withResolvers<undefined>()
    await context.route('**/*.wasm', async (route) => {
      await held
      await route.continue()
    })
    await openPhoto(page)
    await pick(page, await facePhoto())
    await enterScale(page)
    await page.getByRole('button', { name: 'Use this scale' }).click()
    await expectScale(page, 'Two points')
    release(undefined)
    await expect(page.getByRole('alert').filter({ hasText: 'came after this search' })).toBeVisible()
    await searchAgain(page)
    await expect(page.getByText('Simpler search used')).toHaveCount(0, { timeout: 30_000 })
  })

  test('a search stops waiting for a download that stands still', async ({ page, context }) => {
    test.slow()
    await standStill(context)
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    const note = page.getByRole('alert').filter({ hasText: 'is still downloading' })
    await expect(note).toContainText('Simpler search used')
    await expectScale(page, rifleScale)
    expect(await marks(page).count()).toBeGreaterThan(0)
  })

  test('photo code that does not load says so on its own screen', async ({ page, context }) => {
    await context.route('**/PhotoEntry-*.js', (route) => route.abort())
    await openPhoto(page)
    await pick(page, await facePhoto())
    await expect(page.getByText(/^Photo could not be loaded\./)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Reload the app' })).toBeVisible()
  })

  for (const [name, reply, problem] of [
    ['a failed download', { status: 404 }, 'could not be downloaded'],
    ['a changed file', { status: 200, body: Buffer.alloc(792_640) }, 'its checksum differs'],
  ] as const)
    test(`${name} falls back to the simpler search and says so`, async ({ page, context }) => {
      await context.route('**/*.onnx', (route) => route.fulfill(reply))
      await openPhoto(page)
      await pick(page, await facePhoto())
      await searched(page)
      await expect(page.getByRole('alert').filter({ hasText: problem })).toContainText('Simpler search used')
      expect(await marks(page).count()).toBeGreaterThan(0)
    })
})

test.describe('without the model for the centre of a target', () => {
  test.use({ serviceWorkers: 'block' })

  test('a late hole model is offered while that one still downloads', async ({ page, context }) => {
    const { promise: held, resolve: release } = Promise.withResolvers<undefined>()
    await context.route('**/hole-model-0.3.0*.onnx', async (route) => {
      await held
      await route.continue()
    })
    // never answered
    await context.route('**/hole-model-0.2.0*.onnx', () => undefined)
    await openPhoto(page)
    await pick(page, await facePhoto())
    await enterScale(page)
    await page.getByRole('button', { name: 'Use this scale' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'is still downloading' })).toBeVisible({ timeout: 8000 })
    release(undefined)
    // sooner than the 20 s after which the other download is given up
    await expect(page.getByRole('alert').filter({ hasText: 'came after this search' })).toBeVisible()
  })

  test('it searches alone where an update could not bring the new hole model along', async ({ page, context }) => {
    await context.route('**/hole-model-0.3.0*.onnx', (route) => route.abort())
    await start(page)
    const kept = readdirSync(join(import.meta.dirname, '../dist/assets'))
      .filter((f) => /^hole-(?:model-0\.2\.0|net)/.test(f))
      .map((f) => `./assets/${f}`)
    expect(kept).toHaveLength(2)
    await page.evaluate(async (files) => (await caches.open('shotbook-photo')).addAll(files), kept)
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    expect(await marks(page).count()).toBeGreaterThan(0)
    await expect(page.getByText('Simpler search used')).toHaveCount(0)
  })

  test('the hole model searches alone', async ({ page, context }) => {
    await context.route('**/hole-model-0.2.0*.onnx', (route) => route.abort())
    await openPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    expect(await marks(page).count()).toBeGreaterThan(0)
    await expect(page.getByText('Simpler search used')).toHaveCount(0)
  })
})
