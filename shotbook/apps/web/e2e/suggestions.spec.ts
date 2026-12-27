/** What was used before is only suggested: shown lighter, confirmed with one tap, and never saved or scored until then. */
import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { dayText } from '@rangefoundry/locale-format'
import { today } from '@rangefoundry/session-model'
import {
  closeDetails,
  closeSetup,
  fixture,
  goTo,
  goToGroup,
  groupAction,
  newPhoto,
  openDetails,
  openFile,
  openOldFile,
  openSetup,
  openValues,
  readQuestion,
  replaceWith,
  saveFile,
  sessionAction,
  setupRow,
  start,
  startAtSession,
  storedText,
  typeShots,
} from './app.ts'
import {
  addMarked,
  deleteMarks,
  discard,
  expectScale,
  openPhoto,
  pick,
  saveOnLeaving,
  searched,
  tap,
} from './photo-screen.ts'
import { airRiflePhoto, facePhoto, sheetHoles, sheetPhoto } from './photos.ts'

const bar = (page: Page) => page.getByRole('group', { name: 'Setup' })
const setup = (page: Page, label: string) => bar(page).getByRole('button', { name: new RegExp(`^${label}`) })
const confirm = (page: Page, label: string) =>
  bar(page).getByRole('button', { name: new RegExp(`^Confirm ${label}: `) })
const useAll = (page: Page) => page.getByRole('button', { name: 'Use all suggestions' })
/** The suggested values, without the heading over them. */
const suggested = (page: Page) => bar(page).getByText(/^(?!Suggestions).*, not set yet/)
const link = (page: Page, name: string | RegExp) => page.getByRole('link', { name }).first()

async function savedSessions(page: Page) {
  await closeSetup(page)
  await goTo(page, 'Sessions')
  return JSON.parse(await saveFile(page)).sessions
}

async function expectAxe(page: Page): Promise<void> {
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

/** Opens a file whose only session says 223 Rem. and 25 m, with one group that has no values of its own. */
async function openSession(
  page: Page,
  groups: object[] = [],
  before: object[] = [],
  said: object = { cartridgeId: '223-rem', distance: 25 },
): Promise<void> {
  const path = test.info().outputPath('said.shotbook.json')
  const session = { id: 's', date: '2026-11-14', ...said, groups }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions: [...before, session] }))
  await start(page)
  await openFile(page, path)
  await link(page, /14 November 2026/).click()
}

/** Adds a group on the screen of the session, or from the group that is open. */
async function addGroup(page: Page): Promise<void> {
  const button = page.getByRole('button', { name: 'Add group' })
  const group = page.getByRole('heading', { name: / Group \d+$/, level: 1 })
  await expect(button.or(group).first()).toBeVisible()
  if (await group.isVisible()) await groupAction(page, 'Add group')
  else await button.click()
}

const addShots = (page: Page) => typeShots(page, ['3', '1'], ['4', '1'])

test('a new group shows the values of its session as suggestions, takes shots, and saves neither', async ({ page }) => {
  await openSession(page)
  await addGroup(page)
  await openSetup(page)
  await expect(suggested(page)).toHaveCount(2)
  await expect(setup(page, 'Cartridge')).toHaveText(/223 Rem\..*not set yet/)
  await expect(setup(page, 'Distance')).toHaveText(/25 m.*From the session, not set yet/)
  await expect(setup(page, 'Target face')).toHaveText(/Choose/)
  await expectAxe(page)
  for (const label of ['Cartridge', 'Distance']) {
    const box = await confirm(page, label).boundingBox()
    expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(43.5)
  }
  await closeSetup(page)
  await addShots(page)
  // sizes in mm, no angles from a distance nobody confirmed
  await openValues(page)
  await expect(page.getByText(/^No angles: the distance is not set yet\./)).toBeVisible()
  await expect(page.getByText(/mrad|MOA/)).toHaveCount(0)
  const [group] = (await savedSessions(page))[0].groups
  expect(group.shots).toHaveLength(2)
  for (const key of ['cartridgeId', 'distance', 'faceId', 'disciplineId']) expect(group).not.toHaveProperty(key)
})

test('the discipline of a session gives its groups the target face; one shot on several asks which', async ({
  page,
}) => {
  const choose = async (name: string) => {
    await page.getByRole('searchbox').fill(name)
    await page.getByRole('searchbox').press('Enter')
    await expect(page.getByRole('searchbox')).toHaveCount(0)
  }
  // what the discipline is shot with: else neither it nor its face is offered
  await openSession(page, [], [], { cartridgeId: '22-long-rifle', distance: 50 })
  await page.getByRole('button', { name: /^Discipline/ }).click()
  await choose('issf 50m rifle prone')
  await addGroup(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target.*not set yet/)
  await expect(page.getByRole('group', { name: /shot on several target faces/ })).toHaveCount(0)
  await closeSetup(page)

  await addGroup(page)
  await openSetup(page)
  await setup(page, 'Discipline').click()
  await choose('issf 25m centre fire pistol')
  await closeSetup(page)
  if ((page.viewportSize()?.width ?? 0) < 992) await expect(setupRow(page)).toContainText('no target face')
  await openSetup(page)
  const question = page.getByRole('group', { name: /shot on several target faces/ })
  await expectAxe(page)
  await question.getByRole('button', { name: /Rapid-Fire/ }).click()
  await expect(question).toHaveCount(0)
  await expect(setup(page, 'Target face')).toHaveText(/Rapid-Fire/)
})

test('one is confirmed, one picked instead, and Undo makes it a suggestion again', async ({ page }) => {
  await openSession(page)
  await addGroup(page)
  await openSetup(page)
  await confirm(page, 'Distance').press('Enter')
  await expect(setup(page, 'Distance')).toBeFocused()
  await expect(setup(page, 'Distance')).not.toHaveText(/not set yet/)
  await expect(useAll(page)).toHaveCount(0)
  // the rest of the field opens the picker, which does not prefer the suggestion
  await setup(page, 'Cartridge').click()
  const sheet = page.getByRole('dialog', { name: 'Cartridge' })
  await expect(sheet.getByRole('region', { name: 'Recent' })).toContainText('223 Rem.')
  await expect(sheet.getByRole('region', { name: 'Suggestion' })).toHaveCount(0)
  await expectAxe(page)
  await page.getByRole('searchbox').fill('308 win')
  await page.getByRole('searchbox').press('Enter')
  // it covers the bottom bar until it has slid away
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(setup(page, 'Cartridge')).toHaveText(/308 Win\./)
  await expect(suggested(page)).toHaveCount(0)
  await closeSetup(page)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/223 Rem\..*not set yet/)
  const [session] = await savedSessions(page)
  expect(session.groups[0]).toMatchObject({ distance: 25 })
  expect(session.groups[0]).not.toHaveProperty('cartridgeId')
  expect(session).toMatchObject({ cartridgeId: '223-rem', distance: 25 })
})

test('a discipline picked for a group whose photo left the face open asks which of its faces it is', async ({
  page,
}) => {
  // as a photo without a face is saved where no discipline is set
  await openSession(page, [{ ...noShots, shots: [{ x: 0, y: 0 }], leftOpen: ['faceId', 'disciplineId'] }])
  await goToGroup(page)
  await openSetup(page)
  const question = page.getByRole('group', { name: /shot on several target faces/ })
  await expect(setup(page, 'Target face')).toHaveText(/Choose/)
  await expect(question).toHaveCount(0)
  await setup(page, 'Discipline').click()
  await page.getByRole('searchbox').fill('issf 25m centre fire pistol')
  await page.getByRole('searchbox').press('Enter')
  await expect(question).toBeVisible()
})

test('after a value is confirmed in place of the score by keyboard, the focus is on it in the setup', async ({
  page,
}, info) => {
  const faceId = 'issf-25m-precision-50m-pistol'
  const group = { ...noShots, id: 'a', faceId, cartridgeId: '9-mm-luger', distance: 25 }
  const next = { id: 'b', name: 'Group 2', aim: group.aim, shots: [{ x: 0.03, y: 0 }] }
  await openSession(page, [group, next], [], { cartridgeId: '9-mm-luger', distance: 25 })
  await page.goto('./#/sessions/s/groups/b')
  const isPhone = info.project.name === 'phone'
  // a phone has one row for the whole setup
  const now = (label: string) => (isPhone ? setupRow(page) : setup(page, label))
  await page.getByRole('button', { name: 'Confirm target', exact: true }).press('Enter')
  await expect(now('Target face')).toBeFocused()
  await expect(now('Target face')).toHaveAccessibleName(/25m Precision and 50m Pistol Target/)
  await expect(now('Target face')).toBeInViewport()
  await page.getByRole('button', { name: 'Confirm 25 m', exact: true }).press('Enter')
  await expect(now('Distance')).toBeFocused()
  await expect(now('Distance')).toHaveAccessibleName(/25 m/)
  await expect(page.getByText(/^Score/).first()).toBeVisible()
})

test('the next group is suggested the present target of a discipline that moved', async ({ page }) => {
  const old = { disciplineId: 'kyf-gk-l4-50m', faceId: 'issf-25m-precision-50m-pistol' }
  const said = { cartridgeId: '223-rem', distance: 50 }
  await openSession(page, [{ id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [], ...said, ...old }], [], said)
  await addGroup(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/Pistolskive nr\. 32.*not set yet/)
  // the discipline is that of the session
  await expect(setup(page, 'Discipline')).toHaveText(/GK-L4/)
  await expect(setup(page, 'Discipline')).not.toHaveText(/not set yet/)
})

test('Use all confirms them together; two groups keep different cartridges, saved and opened again', async ({
  page,
}) => {
  await openSession(page)
  await addGroup(page)
  await openSetup(page)
  await useAll(page).click()
  await expect(suggested(page)).toHaveCount(0)
  await expect(bar(page)).toBeFocused()
  await closeSetup(page)
  await addGroup(page)
  await openSetup(page)
  await setup(page, 'Cartridge').click()
  await page.getByRole('searchbox').fill('308 win')
  await page.getByRole('searchbox').press('Enter')
  // it covers the bottom bar until it has slid away
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await confirm(page, 'Distance').click()
  await closeSetup(page)
  await link(page, 'All').click()
  const groups = page.getByRole('region', { name: 'Groups' })
  if ((page.viewportSize()?.width ?? 0) >= 768)
    await expect(groups.getByRole('rowheader')).toHaveText([/^Group 1.*223 Rem\.$/, /^Group 2.*308 Win\.$/])
  else
    await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'shots' })).toHaveText([
      /223 Rem\./,
      /308 Win\./,
    ])
  // said once for both
  await expect(page.getByRole('button', { name: /^Distance/ })).toHaveText('Distance 25 m')
  // the next target is offered what was said last
  await expect(page.getByRole('button', { name: /^Offered for the next target / })).toContainText('308 Win.')
  await goTo(page, 'Sessions')
  await expect(link(page, /14 November 2026/)).toContainText('223 Rem., 308 Win. · 25 m')
  const text = await saveFile(page)
  expect(JSON.parse(text).sessions[0].groups.map((g: { cartridgeId: string }) => g.cartridgeId)).toEqual([
    '223-rem',
    '308-win',
  ])
  // from the copy in the browser
  await page.reload()
  await expect(link(page, /14 November 2026/)).toBeVisible()
  expect(JSON.parse(await saveFile(page))).toEqual(JSON.parse(text))
})

test('a new session gets the last one as suggestions, saves none of them, and its date is today', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await startAtSession(page)
  await expect(page.getByRole('button', { name: /^Distance/ })).toHaveText(/100 m.*not set yet/)
  await openDetails(page, 'next')
  await expect(setup(page, 'Cartridge')).toHaveText(/308 Win\..*not set yet/)
  await expectAxe(page)
  await closeDetails(page)
  const download = page.waitForEvent('download')
  await sessionAction(page, dayText(today(), 'en'), 'Save as file')
  const [saved] = JSON.parse(readFileSync(await (await download).path(), 'utf8')).sessions
  expect(Object.keys(saved).toSorted()).toEqual(['date', 'groups', 'id'])
})

test('a face the photo search recognised is suggested, with no score until it is confirmed', async ({ page }) => {
  await openSession(
    page,
    [{ id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [], cartridgeId: '223-rem', distance: 25 }],
    [
      {
        id: 'b',
        date: '2026-10-01',
        groups: [{ id: 'g', name: 'B', aim: { x: 0, y: 0 }, shots: [], faceId: 'issf-50m-rifle' }],
      },
    ],
  )
  await goToGroup(page)
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await airRiflePhoto())
  await expect(page.getByText(/^Positions count from the centre of the 10m Air Rifle Target/)).toBeVisible({
    timeout: 30_000,
  })
  await tap(page, { x: 0.5, y: 0.5 })
  await saveOnLeaving(page)
  const open = async () => {
    await openSetup(page)
    await expect(setup(page, 'Target face')).toHaveText(/10m Air Rifle Target.*not set yet/)
    await closeSetup(page)
    await openValues(page)
    await expect(page.getByText(/^No score: the target face is not set yet/)).toBeVisible()
  }
  await open()
  // not the face of another group after leaving, a reload, and from the file
  await goTo(page, 'Sessions')
  await link(page, /14 November 2026/).click()
  await goToGroup(page)
  await open()
  await page.reload()
  await open()
  await goTo(page, 'Sessions')
  const text = await saveFile(page)
  expect(JSON.parse(text).sessions[1].groups[0]).toMatchObject({ suggestedFaceId: 'issf-10m-air-rifle' })
  expect(JSON.parse(text).sessions[1].groups[0]).not.toHaveProperty('faceId')
  const path = test.info().outputPath('photo.shotbook.json')
  writeFileSync(path, text)
  await page.evaluate(() => Object.defineProperty(window, 'showOpenFilePicker', { value: undefined }))
  await replaceWith(page, path)
  await link(page, /14 November 2026/).click()
  await goToGroup(page)
  await open()
  await openSetup(page)
  await confirm(page, 'Target face').click()
  await closeSetup(page)
  await openValues(page)
  await expect(page.getByRole('main').getByText(/^Scored with a hole of/)).toBeVisible()
  const [, { groups }] = await savedSessions(page)
  expect(groups[0].faceId).toBe('issf-10m-air-rifle')
  expect(groups[0]).not.toHaveProperty('suggestedFaceId')
})

const noShots = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [], cartridgeId: '223-rem', distance: 50 }

const suggestsFace = /which is suggested as the group’s face/

test('a second photo of another face takes the place of one not confirmed', async ({ page }) => {
  await openSession(page, [{ ...noShots, disciplineId: 'issf-50m-rifle-prone' }])
  await goTo(page, 'Sessions')
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expectScale(page, /^Scale: the /)
  await expect(page.getByText(suggestsFace)).toBeVisible()
  await tap(page, { x: 0.5, y: 0.5 })
  await saveOnLeaving(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target.*not set yet/)
  await closeSetup(page)
  await goTo(page, 'Sessions')

  await openPhoto(page)
  await pick(page, await airRiflePhoto())
  await searched(page)
  await expect(page.getByText(/^This looks like/)).toHaveCount(0)
  await tap(page, { x: 0.5, y: 0.5 })
  await addMarked(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/10m Air Rifle Target/)
  await closeSetup(page)
})

test('a second photo of another face keeps the first face, once confirmed, and says so', async ({ page }) => {
  await openSession(page, [noShots])
  await goTo(page, 'Sessions')
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expectScale(page, /^Scale: a guess/)
  await expect(page.getByText(/the app asks whether it is this face\.$/)).toBeVisible()
  await expect(page.getByText(suggestsFace)).toHaveCount(0)
  await tap(page, { x: 0.5, y: 0.5 })
  await addMarked(page)
  await openSetup(page)
  // the yes to the guess settles it
  await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target$/)
  await closeSetup(page)
  await goTo(page, 'Sessions')

  await openPhoto(page)
  await pick(page, await airRiflePhoto())
  await searched(page)
  await expect(page.getByText('This looks like the 10m Air Rifle Target.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep 50m Rifle Target' }).click()
  await searched(page)
  await expect(page.getByText(/^This looks like/)).toHaveCount(0)
  await tap(page, { x: 0.45, y: 0.45 })
  await addMarked(page)
  await openSetup(page)
  // the rings do not match it, so that the app has asked
  await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target$/)
  await closeSetup(page)
  const [after] = (await savedSessions(page))[0].groups
  expect(after.faceId).toBe('issf-50m-rifle')
  expect(after).not.toHaveProperty('suggestedFaceId')
})

test('the shots of a recognised sheet of several bulls lie on it before it is confirmed, and the sizes say so', async ({
  page,
}) => {
  await openSession(page, [noShots])
  await goTo(page, 'Sessions')
  await openPhoto(page)
  const { file, at } = await sheetPhoto()
  await pick(page, file)
  await searched(page)
  // the holes placed by hand, whatever the search found
  await deleteMarks(page)
  for (const p of at) await tap(page, p)
  await saveOnLeaving(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/Z18.*not set yet/)
  await closeSetup(page)
  await openValues(page)
  const sizes = page.getByRole('main').getByText(/^Each shot counts from its own bull on the suggested target face/)
  await expect(sizes).toBeVisible()
  const target = page.getByRole('group', { name: /^Target:/ })
  const shots = target.getByRole('button', { name: /^Shot \d+ on bull \d+/ })
  await expect(shots).toHaveCount(sheetHoles.length)
  const frame = await target.boundingBox()
  if (!frame) throw new Error('the target has no box')
  for (const shot of await shots.all()) {
    const box = await shot.boundingBox()
    if (!box) throw new Error('the shot has no box')
    expect(box.x).toBeGreaterThanOrEqual(frame.x)
    expect(box.y).toBeGreaterThanOrEqual(frame.y)
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width)
    expect(box.y + box.height).toBeLessThanOrEqual(frame.y + frame.height)
  }
  await expectAxe(page)
  await groupAction(page, 'Show session')
  await expect(
    page.getByText(/^Group 1: Each shot counts from its own bull on the suggested target face/),
  ).toBeVisible()
  await expectAxe(page)
  await goTo(page, 'Sessions')
  await expect(link(page, /14 November 2026/)).toContainText('Each shot counts from its own bull')
  await link(page, /14 November 2026/).click()
  await goToGroup(page)
  await openSetup(page)
  await confirm(page, 'Target face').click()
  await closeSetup(page)
  await expect(sizes).toHaveCount(0)
  await goTo(page, 'Sessions')
  await expect(link(page, /14 November 2026/)).toBeVisible()
  await expect(page.getByText(/Each shot counts from its own bull/)).toHaveCount(0)
})

test('a score says that its cartridge is not confirmed, wherever it stands, and beside it is the way to choose one', async ({
  page,
}) => {
  const shots = [
    { x: 0, y: 0 },
    { x: 0.03, y: 0 },
  ]
  const { cartridgeId: _, ...open } = { ...noShots, shots, faceId: 'issf-50m-rifle' }
  await openSession(page, [open, { ...open, id: 'h', name: 'Group 2', cartridgeId: '308-win' }])
  await goToGroup(page)
  const note = page.getByText('The cartridge is not confirmed.', { exact: true })
  await openValues(page)
  await expect(page.getByText(/^Scored with a hole of 5\.60 mm/)).toBeVisible()
  // beside the pinned score, and with all values
  await expect(note).toHaveCount(2)
  await groupAction(page, 'Show session')
  await expect(page.getByText(/^Score(\s|$)/).first()).toBeVisible()
  await expect(page.getByRole('region', { name: 'Still open' })).toContainText('Group 1223 Rem.From the session')
  await goTo(page, 'Sessions')
  await expect(link(page, /14 November 2026/)).toContainText(/Score.*The cartridge is not confirmed\./)
  await page.goto(`./#/compare?pick=${encodeURIComponent('["s/g","s/h"]')}`)
  await expect(page.getByText('A: The cartridge is not confirmed.')).toBeVisible()
  await expectAxe(page)
  await goTo(page, 'Sessions')
  await link(page, /14 November 2026/).click()
  await goToGroup(page)
  await page.getByRole('button', { name: 'Choose cartridge' }).click()
  await page.getByRole('searchbox').fill('308 win')
  await page.getByRole('searchbox').press('Enter')
  await expect(note).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 }).filter({ visible: true })).toBeFocused()
  await goTo(page, 'Sessions')
  await expect(link(page, /14 November 2026/)).toContainText(/Score/)
  await expect(note).toHaveCount(0)
})

test('after an empty session the values come from the next older one', async ({ page }) => {
  await openSession(page)
  await goTo(page, 'Sessions')
  await startAtSession(page)
  await openDetails(page, 'next')
  await expect(suggested(page)).toHaveCount(1)
  await closeDetails(page)
  await openDetails(page)
  await page.getByRole('textbox', { name: 'Place', exact: true }).fill('North range')
  await closeDetails(page)
  await goTo(page, 'Sessions')
  await startAtSession(page)
  await expect(page.getByRole('button', { name: /^Distance/ })).toHaveText(/25 m.*not set yet/)
  await openDetails(page, 'next')
  await expect(setup(page, 'Cartridge')).toHaveText(/223 Rem\..*not set yet/)
})

test('the suggestions are back once a photo in the group is left, and once its shots are undone', async ({ page }) => {
  await openSession(page)
  await addGroup(page)
  const expectBack = async () => {
    await openSetup(page)
    await expect(setup(page, 'Cartridge')).toHaveText(/223 Rem\..*not set yet/)
    await expect(setup(page, 'Distance')).toHaveText(/25 m.*not set yet/)
    await closeSetup(page)
  }
  await newPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await discard(page)
  await expectBack()
  await newPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await addMarked(page)
  await page.getByRole('button', { name: 'Undo photo' }).click()
  await expectBack()
})

test('Undo of a photo brings back what an earlier group suggested before it, and Redo takes it away', async ({
  page,
}) => {
  await openSession(page, [{ ...noShots, cartridgeId: '308-win', distance: 50 }], [], {})
  await addGroup(page)
  const expectSetup = async (cartridge: RegExp, distance: RegExp) => {
    await openSetup(page)
    await expect(setup(page, 'Cartridge')).toHaveText(cartridge)
    await expect(setup(page, 'Distance')).toHaveText(distance)
    await closeSetup(page)
  }
  await expectSetup(/308 Win\..*From the target before, not set yet/, /50 m.*From the target before, not set yet/)
  await newPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await addMarked(page)
  await expect(page.getByText(/^Added \d+ shots? from the photo\.$/)).toBeVisible()
  await expectSetup(/Choose/, /Choose/)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expectSetup(/308 Win\..*not set yet/, /50 m.*not set yet/)
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expectSetup(/Choose/, /Choose/)
})

test('a cleared value stays cleared, and is not suggested again', async ({ page }) => {
  await openSession(page)
  await addGroup(page)
  await openSetup(page)
  await useAll(page).click()
  await setup(page, 'Cartridge').click()
  await expect(page.getByRole('searchbox')).toBeVisible()
  // the sheet drops a click while it still slides in
  await readQuestion(page)
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
  // a reload cuts off a save under way, and the header says so only after 0.1 s
  await expect.poll(() => storedText(page)).toContain('leftOpen')
  await page.reload()
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
  await expect(suggested(page)).toHaveCount(0)
  await setup(page, 'Cartridge').click()
  await page.getByRole('region', { name: 'Recent' }).getByRole('button').first().click()
  await expect(setup(page, 'Cartridge')).toHaveText(/223 Rem\./)
  expect((await savedSessions(page))[0].groups[0]).not.toHaveProperty('leftOpen')
})

test('an old group with shots is offered nothing', async ({ page }) => {
  const path = test.info().outputPath('old.shotbook.json')
  const file = JSON.parse(readFileSync(fixture, 'utf8'))
  // the older session says more than the newer one
  const [older, newer] = file.sessions.toSorted((a: { date: string }, b: { date: string }) =>
    a.date < b.date ? -1 : 1,
  )
  Object.assign(older, { cartridgeId: '308-win', disciplineId: 'fullbore-300m' })
  delete newer.cartridgeId
  delete newer.disciplineId
  writeFileSync(path, JSON.stringify(file))
  await start(page)
  await openOldFile(page, path)
  await page.getByRole('main').getByRole('listitem').first().getByRole('link').click()
  await page.getByRole('region', { name: 'Groups' }).getByRole('link').first().click()
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
  await expect(suggested(page)).toHaveCount(0)
  await expect(useAll(page)).toHaveCount(0)
})

test('a version 1 file opens with its values set, not suggested', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await link(page, /14 November 2026/).click()
  await goToGroup(page)
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/308 Win\./)
  await expect(setup(page, 'Distance')).toHaveText(/100 m/)
  await expect(setup(page, 'Discipline')).toHaveText(/Choose/)
  await expect(suggested(page)).toHaveCount(0)
  const before = JSON.parse(readFileSync(fixture, 'utf8'))
  const [session] = await savedSessions(page)
  expect(session.groups.map((g: { distance: number }) => g.distance)).toEqual(before.sessions[0].groups.map(() => 100))
})

test('a discipline that is no longer offered stays with its group, and is not found for another', async ({ page }) => {
  await openSession(page, [{ ...noShots, disciplineId: 'bds-10xx-25m-praezision' }])
  await goToGroup(page)
  await openSetup(page)
  await expect(setup(page, 'Discipline')).toHaveText(/25 m Schießen, Teil Präzision$/)
  const picker = page.getByRole('dialog', { name: 'Discipline' })
  await setup(page, 'Discipline').click()
  await picker.getByRole('searchbox').fill('10xx')
  await expect(picker.getByRole('listitem')).toHaveCount(1)
  // the sheet drops a click while it still slides in
  await readQuestion(page)
  await picker.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(picker).toHaveCount(0)
  await setup(page, 'Discipline').click()
  await picker.getByRole('searchbox').fill('10xx')
  await expect(picker.getByRole('status')).toHaveText('Nothing found')
})

test('the next group is not suggested a discipline that is no longer offered', async ({ page }) => {
  await openSession(page, [{ ...noShots, disciplineId: 'bds-10xx-25m-praezision' }])
  await addGroup(page)
  await openSetup(page)
  await expect(setup(page, 'Distance')).toHaveText(/25 m.*not set yet/)
  await expect(setup(page, 'Discipline')).toHaveText(/Choose/)
})

test('a session totals a group without a distance on a face whose events all count alike', async ({ page }) => {
  const { distance: _, ...near } = noShots
  const shots = [0, 0.06].map((x) => ({ x, y: 0 }))
  await openSession(page, [{ ...near, faceId: 'bds-z20-25m-intervall', cartridgeId: '9-mm-luger', shots }])
  await goTo(page, 'Sessions')
  await expect(link(page, /14 November 2026/)).toContainText(/19\sof 20\s· Score/)
})
