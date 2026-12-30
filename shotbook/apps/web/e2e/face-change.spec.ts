/** Another target face for a group with shots: its photo may have measured them by the rings of the old one. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import {
  closeSetup,
  doubleTap,
  fixture,
  goTo,
  goToGroup,
  keepPlaces,
  openFile,
  openOldFile,
  openSetup,
  openValues,
  readQuestion,
  saveFile,
  start,
} from './app.ts'
import { addMarked, expectAxe, openFaces, openPhoto, photo, pick, pressAdd, searched } from './photo-screen.ts'
import { coinPhoto, drawnHoles, facePhoto } from './photos.ts'

const question = (page: Page) => page.getByRole('dialog', { name: 'Measure the shots again?' })
const undo = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Undo', exact: true })
const shots = (page: Page) => page.getByRole('group', { name: /^Target:/ }).getByRole('button', { name: /^Shot \d+:/ })

/** Group 1 of the fixture with `more`. */
async function openWith(page: Page, path: string, more: object): Promise<void> {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  Object.assign(book.sessions[0].groups[0], more)
  writeFileSync(path, JSON.stringify(book))
  await start(page)
  await openOldFile(page, path)
}

/** Picks the first face that the list finds for `search`. */
async function setFace(page: Page, search: string): Promise<void> {
  const list = await openFaces(page)
  await list.getByRole('searchbox').fill(search)
  await list.getByRole('searchbox').press('Enter')
  await expect(list).toHaveCount(0)
}

const setup = (page: Page, name: RegExp) => page.getByRole('group', { name: 'Setup' }).getByRole('button', { name })

/** On a phone the setup is in a sheet. */
async function expectSetup(page: Page, name: RegExp, text: RegExp): Promise<void> {
  await openSetup(page)
  await expect(setup(page, name)).toHaveText(text)
  await closeSetup(page)
}

async function expectLot(page: Page, lot: string): Promise<void> {
  await openSetup(page)
  await expect(page.getByRole('combobox', { name: 'Lot' })).toHaveValue(lot)
  await closeSetup(page)
}

/** Types the distance, m. */
async function setDistance(page: Page, m: string): Promise<void> {
  await openSetup(page)
  await readQuestion(page)
  await setup(page, /^Distance/).click()
  const sheet = page.getByRole('dialog', { name: 'Distance' })
  await sheet.getByRole('textbox', { name: 'Another distance (m)' }).fill(m)
  await page.keyboard.press('Enter')
  await expect(sheet).toHaveCount(0)
  await closeSetup(page)
}

/** Types the lot of the factory ammunition, which is picked first where there is none. */
async function setLot(page: Page, lot: string): Promise<void> {
  await openSetup(page)
  await readQuestion(page)
  const field = page.getByRole('combobox', { name: 'Lot' })
  if (!(await field.isVisible())) {
    await setup(page, /^Ammunition/).click()
    const list = page.getByRole('dialog', { name: 'Ammunition', exact: true })
    await list.getByRole('searchbox').fill('geco')
    await list.getByRole('listitem').first().getByRole('button').click()
    await expect(list).toHaveCount(0)
  }
  await field.fill(lot)
  await expect(field).toHaveValue(lot)
  await page.keyboard.press('Tab')
  await closeSetup(page)
}

/** The face and the shots of Group 1 as saved, mm. */
async function saved(page: Page) {
  await goTo(page, 'Sessions')
  const [group] = JSON.parse(await saveFile(page)).sessions[0].groups
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  return {
    face: group.faceId,
    shots: group.shots.map((s: { x: number; y: number }) => ({ x: s.x * 1000, y: s.y * 1000 })),
  }
}
type Saved = Awaited<ReturnType<typeof saved>>
const right = ({ shots: all }: Saved) =>
  drawnHoles.filter((h) => all.some((s: { x: number; y: number }) => Math.hypot(s.x - h.x, s.y - h.y) < 1.5)).length

test('a photo measured by the wrong face is measured again by the right one, as one step for Undo', async ({
  page,
}, info) => {
  test.slow()
  // the 50 m rifle target, measured by the rings of the 300 m one
  await openWith(page, info.outputPath('wrong.shotbook.json'), { faceId: 'issf-300m-rifle' })
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  const keep = page.getByRole('button', { name: 'Keep 300m Rifle Target' })
  if (await keep.isVisible()) {
    await keep.click()
    await searched(page)
  }
  await addMarked(page)
  await expect(photo(page)).toHaveCount(0)
  await openValues(page)
  for (const n of [1, 2]) {
    await page.getByRole('button', { name: `Edit shot ${n}`, exact: true }).click()
    const editor = page.getByRole('dialog', { name: `Shot ${n}` })
    await editor.getByRole('checkbox', { name: 'Flyer: shown, not counted' }).check()
    await editor.getByRole('button', { name: 'Done' }).click()
    await expect(editor).toBeHidden()
  }
  await setLot(page, 'L1')
  const before = await saved(page)
  expect(right(before)).toBe(0)
  const strip = page.getByRole('region', { name: 'Pinned statistics' })
  const counted = strip.getByText(`${before.shots.length - 2}`, { exact: true })
  await expect(counted).toBeVisible()

  await setFace(page, '50m rifle')
  await readQuestion(page)
  await expect(question(page)).toBeVisible()
  await expectAxe(page, 'measure again')
  // Cancel leaves all as it was
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await closeSetup(page)
  expect(await saved(page)).toEqual(before)

  // and so does leaving the photo
  await setFace(page, '50m rifle')
  await readQuestion(page)
  await question(page).getByRole('button', { name: 'Measure again on the photo' }).click()
  await searched(page)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // only the face waits: what else is set meanwhile is kept
  await setDistance(page, '77')
  await setLot(page, 'L2')
  await page
    .getByRole('group', { name: 'Check the holes' })
    .getByRole('button', { name: /^(Cancel|Keep old)/ })
    .click()
  await expect(photo(page)).toHaveCount(0)
  expect(await saved(page)).toEqual(before)
  await expectSetup(page, /^Distance/, /77 m/)
  await expectSetup(page, /^Ammunition/, /GECO/)
  await expectLot(page, 'L2')

  await setFace(page, '50m rifle')
  await readQuestion(page)
  await question(page).getByRole('button', { name: 'Measure again on the photo' }).click()
  await searched(page)
  await setLot(page, '')
  await pressAdd(page)
  await expect(photo(page)).toHaveCount(0)
  // the flyers do not count after it either
  await expect(counted).toBeVisible()
  await expectLot(page, '')
  const after = await saved(page)
  expect(after.face).toBe('issf-50m-rifle')
  expect(after.shots).toHaveLength(before.shots.length)
  expect(right(after)).toBeGreaterThanOrEqual(5)

  await undo(page).click()
  expect(await saved(page)).toEqual(before)
})

test('after a photo was open to measure again, the next question can be answered over the setup', async ({
  page,
}, info) => {
  test.slow()
  await openWith(page, info.outputPath('again.shotbook.json'), {})
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await addMarked(page)
  await expect(photo(page)).toHaveCount(0)
  await setFace(page, '10m air rifle')
  await readQuestion(page)
  await question(page).getByRole('button', { name: 'Measure again on the photo' }).click()
  await searched(page)
  // what the session is shot as does not wait for the photo
  await openSetup(page)
  await setup(page, /^Discipline/).click()
  await page.getByRole('dialog', { name: 'Discipline' }).getByRole('button', { name: 'Load ladder' }).click()
  await readQuestion(page)
  await page.getByRole('button', { name: 'Without rings' }).click()
  await closeSetup(page)
  await page
    .getByRole('group', { name: 'Check the holes' })
    .getByRole('button', { name: /^(Cancel|Keep old)/ })
    .click()
  await expect(photo(page)).toHaveCount(0)
  await setFace(page, '10m air rifle')
  await keepPlaces(page)
  await expect(question(page)).toHaveCount(0)
  await expectSetup(page, /^Target face/, /10m Air Rifle/)
  await expectSetup(page, /^Discipline/, /Load ladder/)
})

test('without its photo a group asks before its shots get another face; Undo takes face and places back', async ({
  page,
}, info) => {
  await openWith(page, info.outputPath('typed.shotbook.json'), {})
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  const before = await saved(page)
  await setFace(page, '10m air rifle')
  await readQuestion(page)
  await expect(question(page)).toContainText('This device has no photo of them')
  await expect(question(page).getByRole('button', { name: /^Measure again/ })).toHaveCount(0)
  await keepPlaces(page)
  await closeSetup(page)
  await expect(shots(page)).toHaveCount(5)
  const after = await saved(page)
  expect(after.face).toBe('issf-10m-air-rifle')
  expect(after.shots).toEqual(before.shots)
  await undo(page).click()
  expect(await saved(page)).toEqual(before)
})

test('a face cleared before another is picked is asked about too, also after a reload', async ({ page }, info) => {
  await openWith(page, info.outputPath('typed.shotbook.json'), {})
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  const before = await saved(page)
  const list = await openFaces(page)
  await list.getByRole('searchbox').fill('zzz')
  await doubleTap(list.getByRole('button', { name: 'Clear search' }))
  // the second tap picks none of the rows that come up under it
  await expect(list.getByRole('searchbox')).toHaveValue('')
  await list.getByRole('button', { name: 'Remove choice' }).click()
  await expect(list).toHaveCount(0)
  // it is neither shown nor suggested
  await expectSetup(page, /^Target face/, /Choose/)
  await expect(page.getByRole('button', { name: 'Choose target' })).toBeVisible()
  expect(await saved(page)).toEqual({ ...before, face: undefined })
  await page.reload()

  await setFace(page, '10m air rifle')
  await readQuestion(page)
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await expectSetup(page, /^Target face/, /Choose/)
  // the shots were measured by this one
  await setFace(page, '50m rifle')
  await readQuestion(page)
  await expect(question(page)).toHaveCount(0)
  await closeSetup(page)
  expect(await saved(page)).toEqual(before)
})

test('a face the user cleared is offered again only beside the photo that shows it', async ({ page }, info) => {
  await openWith(page, info.outputPath('cleared.shotbook.json'), {})
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  const list = await openFaces(page)
  await list.getByRole('button', { name: 'Remove choice' }).click()
  await expect(list).toHaveCount(0)
  await closeSetup(page)
  await goTo(page, 'Sessions')
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expectSetup(page, /^Target face/, /50m Rifle Target From the photo, not set yet$/)
  await page
    .getByRole('group', { name: 'Check the holes' })
    .getByRole('button', { name: /^(Cancel|Keep old)/ })
    .click()
  await expect(photo(page)).toHaveCount(0)
  await expectSetup(page, /^Target face/, /Choose/)
})

/** mm between every two shots, the shortest first: the search puts the ones it is surest of first. */
const apart = (group: Saved) => {
  const at: { x: number; y: number }[] = group.shots
  const all = at.flatMap((a, i) => at.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)))
  return all.toSorted((a, b) => a - b)
}

test('shots measured by a coin on a group with a face are asked about too, and right with either answer', async ({
  page,
}, info) => {
  test.slow()
  await openWith(page, info.outputPath('coin-face.shotbook.json'), {})
  await openPhoto(page)
  await pick(page, await coinPhoto())
  await searched(page)
  await page.getByRole('button', { name: 'Set aim point' }).click()
  await photo(page).click({ position: { x: 150, y: 90 } })
  await addMarked(page)
  await expect(photo(page)).toHaveCount(0)
  const before = await saved(page)
  // 220 and 170 px, 260 and 220, 40 and 390, at 8 px per mm
  const between = [34.75, 42.57, 49.01].map((mm): unknown => expect.closeTo(mm, 0))
  expect(apart(before)).toEqual(between)

  await setFace(page, '10m air rifle')
  await keepPlaces(page)
  await closeSetup(page)
  expect(await saved(page)).toEqual({ ...before, face: 'issf-10m-air-rifle' })
  await undo(page).click()

  await setFace(page, '10m air rifle')
  await readQuestion(page)
  await question(page).getByRole('button', { name: 'Measure again on the photo' }).click()
  await searched(page)
  await addMarked(page)
  await expect(photo(page)).toHaveCount(0)
  const after = await saved(page)
  expect(after.face).toBe('issf-10m-air-rifle')
  expect(apart(after)).toEqual(between)
})

const mm = (x: number, y: number) => ({ x: x / 1000, y: y / 1000 })

test('shots that count from the point of aim keep their places on a face, and nothing is asked', async ({
  page,
}, info) => {
  const path = info.outputPath('coin.shotbook.json')
  const group = { id: 'g', name: 'Group 1', aim: mm(0, 0), shots: [mm(4, 6), mm(9, 2)], leftOpen: ['faceId'] }
  const sessions = [{ id: 's', date: '2026-11-14', groups: [group] }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions }))
  await start(page)
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  const before = await saved(page)
  await setFace(page, '10m air rifle')
  await readQuestion(page)
  await expect(question(page)).toHaveCount(0)
  await closeSetup(page)
  expect((await saved(page)).shots).toEqual(before.shots)
})
