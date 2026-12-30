/** Photo of a target on the Sessions screen: from the open app to a scored group, with the taps it takes. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import type { Session } from '@rangefoundry/session-model'
import {
  changeHoles,
  closeSetup,
  cutOff,
  fixture,
  goTo,
  groupAction,
  newPhoto,
  openFile,
  openOldFile,
  openSetup,
  openValues,
  readQuestion,
  saveFile,
  setupButton,
  showAll,
  start,
  startSession,
} from './app.ts'
import {
  add,
  addMarked,
  answerAll,
  discard as cancel,
  expectAxe,
  expectScale,
  giveShots,
  leaving,
  oneGroup,
  pick,
  press,
  pressAdd,
  scaleRow,
  searched,
  searching,
  setScaleByHand,
  tap,
  written,
} from './photo-screen.ts'
import { facePhoto, lightCentrePhoto, movingPhoto, type PhotoFile, pistolPhoto, plainPhoto } from './photos.ts'

const isPhone = (info: TestInfo) => info.project.name === 'phone'
const choosePhoto = (page: Page) => page.getByRole('button', { name: 'Choose photo' })
const added = (page: Page) => page.getByText(/^\d+ shots? saved\.$/)
const setup = (page: Page, label: string) =>
  page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: new RegExp(`^${label}`) })
const distance = (page: Page) => setup(page, 'Distance')
const useAll = (page: Page) => page.getByRole('button', { name: 'Use all suggestions' })
/** The suggested values, without the heading over them. */
const suggestions = (page: Page) =>
  page.getByRole('group', { name: 'Setup' }).getByText(/^(?!Suggestions).*, not set yet/)
/** Confirms the face on the photo, the one value it tells; the photo is searched again with it. */
async function confirmFace(page: Page): Promise<void> {
  await searched(page)
  await openSetup(page)
  await setup(page, 'Confirm Target face').click()
  await closeSetup(page)
  await searched(page)
}
/** Looks at the setup, or changes it, where it is: in a sheet on a phone. */
async function inSetup(page: Page, look: () => Promise<void>): Promise<void> {
  await openSetup(page)
  await look()
  await closeSetup(page)
}
/** The parts of a group the user sets. */
const setupKeys = ['cartridgeId', 'faceId', 'distance', 'disciplineId', 'leftOpen']
const sessionField = (page: Page) => page.getByRole('button', { name: /^Session (?!note)/ })
/** The yes to leaving an opened photo. */
const discard = (page: Page) => leaving(page).getByRole('button', { name: 'Discard' })
const strip = (page: Page) => page.getByRole('region', { name: 'Pinned statistics' })
const back = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('link', { name }).first()

/** Today as the app writes it, on the page's clock. */
const today = (page: Page) => page.evaluate(() => new Date().toLocaleDateString('sv'))

/** Opens the app with a rear camera that sees the drawn target, and counts the taps from now on. */
async function startWithCamera(page: Page, { allowed = true } = {}): Promise<void> {
  const photo = `data:image/jpeg;base64,${(await facePhoto()).buffer.toString('base64')}`
  await page.addInitScript(
    ([src, allow]) => {
      const { mediaDevices } = navigator
      mediaDevices.enumerateDevices = () =>
        Promise.resolve([{ kind: 'videoinput', deviceId: '', groupId: '', label: '', toJSON: () => ({}) }])
      mediaDevices.getUserMedia = async () => {
        if (!allow) throw new DOMException('Permission denied', 'NotAllowedError')
        const image = new Image()
        image.src = src
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.width
        canvas.height = image.height
        const draw = () => canvas.getContext('2d')?.drawImage(image, 0, 0)
        draw()
        setInterval(draw, 50)
        return canvas.captureStream()
      }
      // the photo is the frame of the video
      Reflect.deleteProperty(window, 'ImageCapture')
      Reflect.set(window, 'taps', 0)
      addEventListener('pointerdown', () => Reflect.set(window, 'taps', Reflect.get(window, 'taps') + 1), true)
    },
    [photo, allowed] as const,
  )
  await start(page)
}

const taps = (page: Page): Promise<number> => page.evaluate(() => Reflect.get(window, 'taps'))
const countFromHere = (page: Page) => page.evaluate(() => Reflect.set(window, 'taps', 0))

/** Opens the file of the fixture with the date of its last session changed to today, and with `name` when given. */
async function openWithToday(page: Page, info: TestInfo, name?: string): Promise<void> {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  Object.assign(book.sessions[0], { date: await today(page) }, name && { name })
  const file = info.outputPath('today.shotbook.json')
  writeFileSync(file, JSON.stringify(book))
  await openOldFile(page, file)
  await expect(page.getByText('today.shotbook.json')).toBeVisible()
}

/** Takes the photo on a phone, past the note on the first one, or picks it on a desktop, up to the marks. */
async function takePhoto(page: Page, info: TestInfo, first = true): Promise<void> {
  if (isPhone(info)) {
    await page.getByRole('button', { name: 'Take photo', exact: true }).click()
    if (first) await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Take the photo' }).click()
  } else {
    const chooser = page.waitForEvent('filechooser')
    await choosePhoto(page).click()
    await (await chooser).setFiles(await facePhoto())
  }
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
}

/** Marks the first hole by a tap. */
/** The sessions as the app saves them. */
const saved = async (page: Page) => JSON.parse(await saveFile(page)).sessions

const undo = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Undo', exact: true })

/** Right after the group on the screen was made: Undo offers nothing and takes nothing, a moved shot goes back, and no more than that. */
async function expectUndoKeepsGroup(page: Page): Promise<void> {
  const title = page.getByRole('heading', { name: / Group \d+$/, level: 1 })
  const name = (await title.textContent()) ?? ''
  await expect(undo(page)).toBeDisabled()
  // it stays in reach of a tap and of the keys, which do nothing
  await undo(page).click({ force: true })
  await page.keyboard.press('Control+z')
  await expect(title).toHaveText(name)
  await changeHoles(page)
  const target = page.getByRole('group', { name: /^Target:/ })
  const shots = target.getByRole('button', { name: /^Shot \d+:/ })
  if ((await shots.count()) === 0) {
    const { width = 0, height = 0 } = (await target.boundingBox()) ?? {}
    await target.click({ position: { x: width / 2 + 40, y: height / 2 + 40 } })
    await expect(undo(page)).toHaveAccessibleDescription('add shot')
  }
  const first = await shots.first().getAttribute('aria-label')
  await shots.first().focus()
  await page.keyboard.press('Alt+ArrowRight')
  await expect(shots.first()).not.toHaveAccessibleName(first ?? '')
  await expect(undo(page)).toHaveAccessibleDescription('move shot')
  await undo(page).click()
  await expect(shots.first()).toHaveAccessibleName(first ?? '')
}

test('the first photo on a fresh install makes a session of today with the group, and Undo keeps both', async ({
  page,
}, info) => {
  await startWithCamera(page)
  await page.screenshot({ path: info.outputPath('sessions.png') })
  await countFromHere(page)
  await takePhoto(page, info)
  await expectAxe(page, 'the first photo')
  await page.screenshot({ path: info.outputPath('photo.png') })
  await addMarked(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(added(page)).toBeVisible()
  await expect(page.getByRole('group', { name: /^Target:/ })).toBeVisible()
  expect(await taps(page)).toBe(isPhone(info) ? 4 : 2)
  await expect(page.getByText(/^Score/).first()).toBeVisible()
  await page.screenshot({ path: info.outputPath('group.png') })
  // the notice only says it: an Undo of the photo would take the group with it
  await expect(page.locator('.undo-line').getByRole('button')).toHaveAccessibleName('Close')
  const shots = Number((await added(page).textContent())?.match(/\d+/)?.[0])
  await expectUndoKeepsGroup(page)
  await expect(undo(page)).toBeDisabled()
  await undo(page).click({ force: true })
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await showAll(page)
  await back(page, 'Sessions').click()
  const sessions = await saved(page)
  expect(sessions.map((s: Session) => s.groups.map((g) => g.shots.length))).toEqual([[shots]])
})

test('a new group of a session, also of a new one, has nothing to undo, and Undo keeps it', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('button', { name: 'Add group' }).click()
  await expect(page.getByRole('heading', { name: 'Group 4', level: 1 })).toBeVisible()
  await expectUndoKeepsGroup(page)
  // the shot was added after the group: it goes, and the group stays
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'Group 4', level: 1 })).toBeVisible()

  await goTo(page, 'Sessions')
  await startSession(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expectUndoKeepsGroup(page)
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
})

test('a photo started from an older session goes into it, and Cancel leads back there', async ({ page }, info) => {
  await startWithCamera(page)
  await openOldFile(page, fixture)
  const before = await saved(page)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  const session = page.getByRole('heading', { name: '14 November 2026', level: 1 })
  await expect(session).toBeVisible()
  await takePhoto(page, info)
  await expect(sessionField(page)).toContainText('14 November 2026, Club range')
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await readQuestion(page)
  await discard(page).click()
  await expect(session).toBeVisible()

  await takePhoto(page, info, false)
  await confirmFace(page)
  await expectScale(page, 'Scale: the 50m Rifle Target on the photo.')
  await pressAdd(page)
  await expect(added(page)).toBeVisible()
  await back(page, 'All').click()
  await expect(session).toBeVisible()
  await goTo(page, 'Sessions')
  const after = await saved(page)
  expect(after.map((s: Session) => s.groups.length)).toEqual(
    before.map((s: Session, i: number) => s.groups.length + (i === 0 ? 1 : 0)),
  )
})

test('on a day with a session the photo goes into it as a new, scored group, which Undo of a later change keeps', async ({
  page,
}, info) => {
  await startWithCamera(page)
  await page.evaluate(() => localStorage.setItem('shotbook.camera-note', 'seen'))
  await openWithToday(page, info)
  const [before] = await saved(page)
  await countFromHere(page)
  await takePhoto(page, info, false)
  await page.screenshot({ path: info.outputPath('suggestion.png') })
  await searched(page)
  await inSetup(page, async () => {
    await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target.*not set yet/)
    // the session's own values fit the photo
    await expect(setup(page, 'Cartridge')).toHaveText(/308 Win\..*not set yet/)
    await expect(distance(page)).toHaveText(/100 m.*not set yet/)
    await expect(suggestions(page)).toHaveCount(3)
    await useAll(page).click()
  })
  await searched(page)
  await inSetup(page, async () => {
    await expect(suggestions(page)).toHaveCount(0)
    await expect(setup(page, 'Target face')).toContainText('50m Rifle Target')
    await expect(useAll(page)).toHaveCount(0)
  })
  await pressAdd(page)
  await expect(added(page)).toBeVisible()
  // the setup is opened and closed twice
  expect(await taps(page)).toBe(isPhone(info) ? 8 : 7)
  await expect(page.getByText(/^Score/).first()).toBeVisible()
  await expect(strip(page)).toBeVisible()
  await page.screenshot({ path: info.outputPath('scored.png') })
  await openSetup(page)
  await expect(setup(page, 'Target face')).toContainText('50m Rifle Target')

  // a later change is all that goes, also after the screen was closed
  await page.getByRole('button', { name: /^Distance/ }).click()
  // 300 m stands where the row was tapped, and a sheet takes no second tap there at once
  await readQuestion(page)
  await page.getByRole('button', { name: '300 m', exact: true }).click()
  await closeSetup(page)
  await goTo(page, 'Sessions')
  await page.getByRole('main').getByRole('listitem').getByRole('link').first().click()
  await page
    .getByRole('link', { name: `Group ${before.groups.length + 1}` })
    .first()
    .click()
  await expect(undo(page)).toHaveAccessibleDescription('Distance')
  await undo(page).click()
  await expect(undo(page)).toBeDisabled()
  await undo(page).click({ force: true })
  await expect(page.getByRole('heading', { name: `Group ${before.groups.length + 1}`, level: 1 })).toBeVisible()
  await goTo(page, 'Sessions')
  const [now] = await saved(page)
  expect(now.groups.slice(0, -1)).toEqual(before.groups)
  expect(now.groups.at(-1)).toMatchObject({ distance: 100, shots: expect.arrayContaining([expect.anything()]) })
})

test('nothing is taken from the last group without a yes, and Cancel saves nothing', async ({ page }, info) => {
  await startWithCamera(page)
  await openOldFile(page, fixture)
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
  await takePhoto(page, info)
  await cancel(page)
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)

  await takePhoto(page, info, false)
  // not confirmed: the shots are added all the same; the yes is to the face
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await openSetup(page)
  await expect(suggestions(page)).toHaveCount(0)
  await closeSetup(page)
  await expect(page.getByRole('button', { name: 'Confirm target', exact: true })).toHaveCount(0)
  await back(page, 'Sessions').click()
  const sessions = await saved(page)
  expect(sessions).toHaveLength(3)
  const { id: _, groups, ...set } = sessions[2]
  expect(set).toEqual({ date: await today(page) })
  expect(groups).toHaveLength(1)
  for (const key of setupKeys.filter((k) => k !== 'faceId' && k !== 'leftOpen'))
    expect(groups[0]).not.toHaveProperty(key)
  expect(groups[0].faceId).toBe('issf-50m-rifle')
  expect(groups[0]).not.toHaveProperty('suggestedFaceId')
})

test('a new group beside one from a photo gets suggestions from the groups before, and each keeps its own setup', async ({
  page,
}, info) => {
  await startWithCamera(page)
  await openWithToday(page, info)
  const [before] = await saved(page)
  await takePhoto(page, info)
  await inSetup(page, async () => {
    await distance(page).click()
    await readQuestion(page)
    await page.getByRole('button', { name: '300 m', exact: true }).click()
  })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
  await expect(written(page)).toContainText('300 m')
  await expect(written(page)).not.toContainText('308')
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await groupAction(page, 'Add group')
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/308 Win\..*not set yet/)
  // 300 m was of the target on the photo only
  await expect(distance(page)).toHaveText(/100 m.*not set yet/)
  await setup(page, 'Confirm Cartridge').click()
  await closeSetup(page)
  await back(page, 'Sessions').click()
  const [session] = await saved(page)
  const old = before.groups.length
  // the other groups and the distance of the session are as they were, and it has the cartridge of the last one, for the next
  expect({ ...session, groups: session.groups.slice(0, old) }).toEqual({ ...before, cartridgeId: '308-win' })
  const [photo, typed] = session.groups.slice(old)
  // no cartridge stood above the button
  expect(photo).toMatchObject({ distance: 300 })
  expect(photo).not.toHaveProperty('cartridgeId')
  expect(typed).toMatchObject({ cartridgeId: '308-win' })
  expect(typed).not.toHaveProperty('distance')
})

test('the photo screen names the session and its setup, and changes both before anything is saved', async ({
  page,
}, info) => {
  await startWithCamera(page)
  await openWithToday(page, info, 'Club evening')
  const [before] = await saved(page)
  await takePhoto(page, info)
  await expect(sessionField(page)).toContainText('Club evening')
  await inSetup(page, () => expect(setup(page, 'Cartridge')).toHaveText(/308 Win\..*not set yet/))

  // the name that is to be confirmed is not cut
  const window = page.viewportSize()
  await page.setViewportSize({ width: 360, height: 640 })
  const face = written(page).locator('[data-confirmed]')
  await expect(face).toContainText('50m Rifle Target')
  const cut = await face.evaluate((e) => [...e.querySelectorAll('*')].map((c) => c.scrollWidth - c.clientWidth))
  expect(Math.max(...cut)).toBeLessThanOrEqual(0)
  const fit = await page.getByRole('button', { name: 'Whole target', exact: true }).boundingBox()
  expect(Math.min(fit?.width ?? 0, fit?.height ?? 0)).toBeGreaterThanOrEqual(43.9)
  if (window) await page.setViewportSize(window)

  await sessionField(page).click()
  const sheet = page.getByRole('dialog', { name: 'Session' })
  await expect(sheet.getByRole('button', { name: /308 Win\./ })).toHaveAttribute('aria-current', 'true')
  await page.screenshot({ path: info.outputPath('sessions-today.png') })
  await sheet.getByRole('button', { name: 'New session' }).click()
  await expect(sessionField(page)).toContainText('New session')
  await expect(sheet).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('new-session.png') })

  await inSetup(page, async () => {
    await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
    await distance(page).click()
    await readQuestion(page)
    await page.getByRole('button', { name: '300 m', exact: true }).click()
  })
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await openSetup(page)
  await expect(distance(page)).toContainText('300 m')
  await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
  await closeSetup(page)
  // scored with the gauge of the event, as nobody said the cartridge
  await openValues(page)
  await expect(page.getByRole('main').getByText('The cartridge is not confirmed.', { exact: true })).toHaveCount(2)
  await back(page, 'Sessions').click()
  await expect(page.getByRole('main').getByRole('link', { name: /The cartridge is not confirmed\./ })).toHaveCount(1)
  const sessions = await saved(page)
  expect(sessions[0]).toEqual(before)
  expect(sessions.at(-1)).toMatchObject({ distance: 300, groups: [{ name: 'Group 1', distance: 300 }] })
  for (const key of ['name', ...setupKeys.filter((k) => k !== 'distance')])
    expect(sessions.at(-1)).not.toHaveProperty(key)
  const picked = [sessions.at(-1), before].map((s) => `${s.id}/${s.groups[0].id}`)
  await page.goto(`./#/compare?pick=${encodeURIComponent(JSON.stringify(picked))}`)
  await expect(page.getByText('A: The cartridge is not confirmed.')).toBeVisible()
})

test('the first target of a session has its setup behind the line under the photo, with the discipline shot last', async ({
  page,
}, info) => {
  await startWithCamera(page)
  const path = info.outputPath('last.shotbook.json')
  const said = {
    faceId: 'issf-50m-rifle',
    cartridgeId: '22-long-rifle',
    distance: 50,
    disciplineId: 'issf-50m-rifle-prone',
  }
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [], ...said }
  const old = { id: 'old', date: '2026-01-10', groups: [group] }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [old] }))
  await openFile(page, path)
  await openInGroup(page, await facePhoto())
  await searched(page)
  await answerAll(page)
  // saving would not confirm the discipline
  await expect(written(page)).toContainText(/Still open: .*Discipline/)
  await setupButton(page).press('Enter')
  await expect(setup(page, 'Discipline')).toHaveText(/50m Rifle Prone.*not set yet/i)
  await readQuestion(page)
  await setup(page, 'Confirm Discipline').press('Enter')
  await expect(setup(page, 'Discipline')).toHaveText(/50m Rifle Prone$/i)
  await setup(page, 'Cartridge').press('Enter')
  await page.getByRole('searchbox').fill('22 long rifle')
  await page.getByRole('searchbox').press('Enter')
  await expect(page.getByRole('searchbox')).toHaveCount(0)
  await expect(setup(page, 'Cartridge')).toContainText('22 Long Rifle')
  await page.getByRole('dialog', { name: 'Setup' }).getByRole('button', { name: 'Done' }).press('Enter')
  // the photo is searched again for these holes, which draws the button anew
  await searched(page)
  await expect(setupButton(page)).toBeFocused()
  // saving stores the discipline: it is named
  await expect(written(page)).toContainText(/50m Rifle Prone/i)
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await back(page, 'Sessions').click()
  const { groups } = (await saved(page)).at(-1)
  expect(groups).toMatchObject([{ cartridgeId: '22-long-rifle', disciplineId: 'issf-50m-rifle-prone' }])
})

test('nothing of the last group shows before, during or after the search of a photo with 9 mm holes', async ({
  page,
}, info) => {
  await startWithCamera(page)
  await openOldFile(page, fixture)
  // the last group: .308 Win. on the 50 m rifle target at 100 m
  const old = page.getByText(/308 Win\.|50m Rifle Target|100 m|, not set yet/).filter({ visible: true })
  const chooser = page.waitForEvent('filechooser')
  await choosePhoto(page).click()
  await (await chooser).setFiles(await lightCentrePhoto())
  await expect(searching(page)).toBeVisible()
  await expect(old).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('during.png') })
  await searched(page)
  await expect(scaleRow(page)).toHaveText(/About 9 mm, on a guessed scale/)
  await answerAll(page)
  await inSetup(page, async () => {
    await expect(setup(page, 'Target face')).toHaveText(/Z9.*not set yet/)
    await expect(suggestions(page)).toHaveCount(1)
    await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
    await expect(page.getByText(/308 Win\.|50m Rifle Target|100 m/).filter({ visible: true })).toHaveCount(0)
    await page.screenshot({ path: info.outputPath('after.png') })
    // named as a recent one, it can still be picked
    await setup(page, 'Cartridge').click()
    const list = page.getByRole('dialog', { name: 'Cartridge' })
    await expect(list.getByRole('region', { name: 'Recent' })).toContainText('308 Win.')
    await page.keyboard.press('Escape')
    await expect(list).toHaveCount(0)
  })
  // nor in the group once the shots are saved
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await openSetup(page)
  await expect(suggestions(page)).toHaveCount(0)
})

/** Opens a file whose only session is of today, without a group and with `values`, and a photo for a new group in it. */
async function openIn(page: Page, info: TestInfo, values: object, photo: PhotoFile): Promise<void> {
  await startWithCamera(page)
  const path = info.outputPath('own.shotbook.json')
  const session = { id: 's', date: await today(page), ...values, groups: [] }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [session] }))
  await openFile(page, path)
  await openInGroup(page, photo)
}

/** {@link openIn}, up to the end of the search. */
async function photoIn(...args: Parameters<typeof openIn>): Promise<void> {
  await openIn(...args)
  await searched(args[0])
}

/** A photo for a new group in the session of today, opened but not searched yet. */
async function openInGroup(page: Page, photo: PhotoFile): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await choosePhoto(page).click()
  await (await chooser).setFiles(photo)
}

/** Asks which of the faces of the discipline it is. */
const whichFace = (page: Page) => page.getByRole('group', { name: /shot on several target faces/ })

/** Sets the scale of a photo on which none was found. */
async function scaleByPoints(page: Page): Promise<void> {
  await tap(page, { x: 0.1, y: 0.5 })
  await tap(page, { x: 0.9, y: 0.5 })
  await tap(page, { x: 0.5, y: 0.5 })
  await page.getByRole('textbox', { name: 'Distance between the points (mm)' }).fill('75')
  await page.getByRole('button', { name: 'Use this scale' }).click()
  await searched(page)
}

/** Opens a photo without a target face in a session with the discipline, sees that nothing is said while the search stands still, and lets the search end. */
async function searchHeld(page: Page, info: TestInfo, disciplineId: string): Promise<void> {
  const { promise: wait, resolve: give } = Promise.withResolvers<undefined>()
  await page.context().route('**/*.wasm', async (route) => {
    await wait
    await route.continue()
  })
  await openIn(page, info, { disciplineId }, plainPhoto())
  await expect(searching(page)).toBeVisible({ timeout: 30_000 })
  await expect(written(page)).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('during.png') })
  give(undefined)
  await searched(page)
  // nor a scale: the setup comes after it
  await oneGroup(page)
  await scaleByPoints(page)
}

test.describe('a photo without a target face, in a session with a discipline', () => {
  test.use({ serviceWorkers: 'block' })

  test('the target has the discipline, and its only face is suggested once the search has ended', async ({
    page,
  }, info) => {
    await searchHeld(page, info, 'issf-50m-rifle-prone')
    await inSetup(page, async () => {
      await expect(setup(page, 'Discipline')).toHaveText(/50m Rifle Prone$/i)
      await page.screenshot({ path: info.outputPath('after.png') })
      await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target.*From the discipline, not set yet/)
      await expect(whichFace(page)).toHaveCount(0)
    })
    await tap(page, { x: 0.3, y: 0.3 })
    await addMarked(page)
    await expect(added(page)).toBeVisible()
    await openSetup(page)
    await expect(setup(page, 'Target face')).toHaveText(/50m Rifle Target.*From the discipline, not set yet/)
  })

  test('with several faces it is asked which one, once the search has ended and still when the shots are saved', async ({
    page,
  }, info) => {
    await searchHeld(page, info, 'issf-25m-centre-fire-pistol')
    await inSetup(page, async () => {
      await expect(setup(page, 'Target face')).toHaveText(/Choose/)
      await expect(whichFace(page)).toBeVisible()
      await page.screenshot({ path: info.outputPath('after.png') })
    })
    await addMarked(page)
    await expect(added(page)).toBeVisible()
    await openSetup(page)
    await expect(setup(page, 'Target face')).toHaveText(/Choose/)
    if (isPhone(info)) {
      // a name goes on in a second line
      await page.setViewportSize({ width: 320, height: 568 })
      expect(Math.max(...(await cutOff(whichFace(page))))).toBe(0)
    }
    await whichFace(page).scrollIntoViewIfNeeded()
    await page.screenshot({ path: info.outputPath('saved.png') })
    await whichFace(page)
      .getByRole('button', { name: /Rapid-Fire/ })
      .click()
    await expect(whichFace(page)).toHaveCount(0)
    await expect(setup(page, 'Target face')).toHaveText(/Rapid-Fire/)
  })
})

/** Opens Group 2, with a discipline shot on two faces, of a session of today; the face of Group 1 is nothing to go by. */
async function openSecondGroup(page: Page, info: TestInfo, own: object = {}): Promise<void> {
  await startWithCamera(page)
  const path = info.outputPath('own.shotbook.json')
  const empty = { aim: { x: 0, y: 0 }, shots: [] }
  const groups = [
    { ...empty, id: 'a', name: 'Group 1', faceId: 'issf-10m-air-rifle' },
    { ...empty, id: 'b', name: 'Group 2', disciplineId: 'issf-25m-centre-fire-pistol', ...own },
  ]
  const session = { id: 's', date: await today(page), groups }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [session] }))
  await openFile(page, path)
  // the address of the group leads nowhere before the file is read
  await expect(page.getByRole('main').getByRole('link', { name: /2 groups/ })).toBeVisible()
  await page.goto('./#/sessions/s/groups/b')
}

async function photograph(page: Page, file: PhotoFile): Promise<void> {
  await newPhoto(page)
  await pick(page, file)
  await searched(page)
}

test('in a group there already the face is asked for once a photo without one is saved, until a photo in its place shows one', async ({
  page,
}, info) => {
  await openSecondGroup(page, info)
  await photograph(page, plainPhoto())
  await scaleByPoints(page)
  await addMarked(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/Choose/)
  await expect(whichFace(page)).toBeVisible()
  await closeSetup(page)

  await photograph(page, await lightCentrePhoto('issf-25m-precision-50m-pistol'))
  await addMarked(page)
  await expect(page.getByRole('button', { name: 'Change holes', exact: true })).toBeVisible()
  await openSetup(page)
  // the app has asked whether it is this face
  await expect(setup(page, 'Target face')).toHaveText(/25m Precision and 50m Pistol Target$/)
  await expect(whichFace(page)).toHaveCount(0)
})

test('a photo without a face in place of one with a face to confirm asks for it, until that is closed', async ({
  page,
}, info) => {
  await openSecondGroup(page, info, { suggestedFaceId: 'issf-25m-precision-50m-pistol', shots: [{ x: 0, y: 0 }] })
  await photograph(page, plainPhoto())
  await scaleByPoints(page)
  await addMarked(page)
  await openSetup(page)
  await expect(setup(page, 'Target face')).toHaveText(/Choose/)
  await whichFace(page).getByRole('button', { name: 'Close' }).click()
  await expect(whichFace(page)).toHaveCount(0)
  await expect(setup(page, 'Target face')).toHaveText(/Choose/)
  await closeSetup(page)
  await goTo(page, 'Sessions')
  const [{ groups }] = await saved(page)
  expect(groups[1].leftOpen).toContain('faceId')
  expect(groups[1]).not.toHaveProperty('suggestedFaceId')
})

test('the cartridge and the distance of a session are suggested on a photo and set once it is saved, its discipline is taken over', async ({
  page,
}, info) => {
  const values = { cartridgeId: '9-mm-luger', distance: 25, disciplineId: 'bdmp-dp-1' }
  await photoIn(page, info, values, await lightCentrePhoto('issf-25m-precision-50m-pistol'))
  await answerAll(page)
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/9 mm Luger.*not set yet/)
  await expect(distance(page)).toHaveText(/25 m.*not set yet/)
  await expect(setup(page, 'Discipline')).toHaveText(/Dienstpistole 1$/)
  await closeSetup(page)
  await expect(written(page)).toContainText('Suggestion: 25 m · 9 mm Luger')
  await page.screenshot({ path: info.outputPath('own.png') })
  // while the scale is set by hand they are not on the screen, and nothing can be saved
  await expect(add(page)).toHaveText(/^Save /)
  await expect(add(page)).toHaveAccessibleDescription(/9 mm Luger · .* · 25 m/)
  await setScaleByHand(page)
  await expect(written(page)).toHaveCount(0)
  await expect(add(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to the marks' }).click()
  if (isPhone(info)) {
    // hidden under the bar they are not confirmed: the first press brings them into view
    await page.setViewportSize({ width: 320, height: 568 })
    await page.evaluate(() => scrollTo(0, 0))
    const isHidden = async () => {
      const [box, bar] = await Promise.all(
        [written(page), page.locator('.photo-check-bar')].map((e) => e.boundingBox()),
      )
      return !box || !bar || box.y + box.height > bar.y
    }
    expect(await isHidden()).toBe(true)
    await page.waitForTimeout(600)
    await press(page, add(page))
    await expect.poll(isHidden).toBe(false)
    await expect(add(page)).toBeVisible()
    await page.screenshot({ path: info.outputPath('shown.png') })
  }
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/9 mm Luger$/)
  await expect(distance(page)).toHaveText(/25 m$/)
  await expect(suggestions(page)).toHaveCount(0)
  await closeSetup(page)
  await openValues(page)
  await expect(page.getByRole('main').getByText(/^Scored with a hole of 9\.03 mm/)).toBeVisible()
})

for (const isGiven of [true, false])
  test(`one press saves with what it confirms in view, ${isGiven ? 'below the number of shots given' : 'below marks left out'}`, async ({
    page,
  }, info) => {
    const photo = isGiven ? await lightCentrePhoto('issf-25m-precision-50m-pistol') : await pistolPhoto()
    await photoIn(page, info, { cartridgeId: isGiven ? '9-mm-luger' : '4-6-x-30', distance: 25 }, photo)
    await answerAll(page)
    await expect(page.getByRole('button', { name: / outside the rings left out · Show$/ })).toHaveCount(isGiven ? 0 : 1)
    await expect(add(page)).toHaveText(/^Save \d+ shots$/)
    if (isGiven) await giveShots(page, Number((await add(page).textContent())?.match(/\d+/)?.[0]))
    await expect(add(page)).toHaveText(/^Save \d+ shots$/)
    await written(page).scrollIntoViewIfNeeded()
    // a press at once would be the second of a double tap
    await page.waitForTimeout(600)
    await press(page, add(page))
    await expect(added(page)).toBeVisible()
  })

test('saving confirms the target and the distance written above the button, but not the distance for another target', async ({
  page,
}, info) => {
  await photoIn(page, info, {}, await facePhoto())
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await inSetup(page, async () => {
    await distance(page).click()
    await readQuestion(page)
    await page.getByRole('button', { name: '50 m', exact: true }).click()
  })
  const next = async (photo: PhotoFile) => {
    await page.getByRole('button', { name: 'Next target' }).click()
    await readQuestion(page)
    await openInGroup(page, photo)
    await searched(page)
    await answerAll(page)
    // the photo comes before what is said of it, also for a screen reader
    const isFirst = await page.evaluate(() => {
      const [view, values] = ['.photo-check-view', '.photo-check-values'].map((s) => document.querySelector(s))
      return view && values && Boolean(view.compareDocumentPosition(values) & Node.DOCUMENT_POSITION_FOLLOWING)
    })
    expect(isFirst).toBe(true)
  }
  await next(await facePhoto())
  await expect(written(page)).toContainText('Suggestion: 50m Rifle Target · 50 m')
  await expect(written(page)).toContainText('Still open: Cartridge')
  await expect(add(page)).toHaveText(/^Save /)
  await pressAdd(page)
  await expect(added(page)).toBeVisible()
  await expect(strip(page).getByText(/^Score/)).toBeVisible()
  // nothing to confirm; no cartridge was set for either target
  await expect(strip(page).getByRole('button')).toHaveText(['Choose cartridge'])

  await next(await pistolPhoto())
  await expect(written(page)).toContainText('10m Air Pistol Target')
  // the distance is asked for, and none is chosen
  const answers = written(page).getByRole('group', { name: 'Which distance?' })
  await expect(answers.getByRole('button', { name: '50 m', exact: true })).toHaveAttribute('aria-pressed', 'false')
  await expect(answers.locator('[aria-pressed="true"], [data-suggested]')).toHaveCount(0)
})

test("a session's cartridge that the photo speaks against is not suggested, nor once it is saved", async ({
  page,
}, info) => {
  const values = { cartridgeId: '4-5-mm-diabolo', distance: 50 }
  await photoIn(page, info, values, await facePhoto())
  // the size of the holes is sure once the face is
  await confirmFace(page)
  const expectOpen = () =>
    inSetup(page, async () => {
      await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
      await expect(setup(page, 'Discipline')).toHaveText(/Choose/)
      await expect(distance(page)).toHaveText(/50 m.*not set yet/)
    })
  await expectOpen()
  await expect(written(page)).toContainText(/The holes look larger than .*, about \d+ mm\./)
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  // saving set the distance written above its button, and not the cartridge
  await inSetup(page, async () => {
    await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
    await expect(distance(page)).toHaveText(/50 m$/)
  })
})

test('a distance set while the shots are saved stays', async ({ page }, info) => {
  await page.addInitScript(() => {
    const Real = Worker
    window.Worker = class extends Real {
      // the photo to keep waits for the test
      override postMessage(data: unknown) {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
        const send = () => super.postMessage(data)
        if (JSON.stringify(data).includes('straighten')) Reflect.set(window, 'send', send)
        else send()
      }
    }
  })
  await photoIn(page, info, { distance: 50 }, await facePhoto())
  await confirmFace(page)
  await pressAdd(page)
  await expect.poll(() => page.evaluate(() => Reflect.has(window, 'send'))).toBe(true)
  await inSetup(page, async () => {
    await distance(page).click()
    await readQuestion(page)
    await page.getByRole('button', { name: '100 m', exact: true }).click()
    await expect(distance(page)).toHaveText(/100 m$/)
  })
  await page.evaluate(() => Reflect.get(window, 'send')())
  await expect(added(page)).toBeVisible()
  await inSetup(page, () => expect(distance(page)).toHaveText(/100 m$/))
})

test('what is set on an earlier group later is not suggested on a saved photo group', async ({ page }, info) => {
  const photo = await facePhoto()
  await photoIn(page, info, {}, photo)
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await back(page, 'Sessions').click()
  await openInGroup(page, photo)
  await searched(page)
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await openSetup(page)
  await setup(page, 'Cartridge').click()
  await page.getByRole('searchbox').fill('45 Auto')
  // it comes up where the tap that opened the list was: at once it would be a double tap
  await readQuestion(page)
  await page
    .getByRole('dialog', { name: 'Cartridge' })
    .getByRole('button', { name: /^45 Auto(?! Rim)/ })
    .first()
    .click()
  await expect(setup(page, 'Cartridge')).toContainText('45 Auto')
  await distance(page).click()
  await readQuestion(page)
  await page.getByRole('button', { name: '50 m', exact: true }).first().click()
  await expect(distance(page)).toContainText('50 m')
  await closeSetup(page)
  await page.getByRole('link', { name: 'Group 2' }).first().click()
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
  await expect(distance(page)).toHaveText(/Choose/)
  await expect(suggestions(page)).toHaveCount(0)
})

test('for holes of .45 the size stands for .40 to .45, and Cartridge lists those first', async ({ page }, info) => {
  await photoIn(page, info, {}, await lightCentrePhoto('issf-25m-precision-50m-pistol', 11.43))
  await expect(scaleRow(page)).toHaveText(/About 11 mm, on a guessed scale/)
  await openSetup(page)
  await setup(page, 'Cartridge').click()
  const first = page.getByRole('dialog', { name: 'Cartridge' }).getByRole('region').first()
  await expect(first).toHaveAccessibleName('About 11 mm, on a guessed scale')
  await expect(first.getByRole('listitem').filter({ hasText: /^45 Auto(?! Rim)/ })).toHaveCount(1)
})

test('a photo whose holes do not tell their size suggests no cartridge', async ({ page }) => {
  await startWithCamera(page)
  await openOldFile(page, fixture)
  const chooser = page.waitForEvent('filechooser')
  await choosePhoto(page).click()
  // one hole alone
  await (await chooser).setFiles(await movingPhoto('one'))
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  await searched(page)
  await expect(page.getByText(/^\d+ holes? marked/)).toBeVisible()
  await expect(scaleRow(page)).not.toHaveText(/About \d/)
  await answerAll(page)
  await openSetup(page)
  await expect(setup(page, 'Cartridge')).toHaveText(/Choose/)
})

test('what a photo added is said on its group only', async ({ page }, info) => {
  await startWithCamera(page)
  await openWithToday(page, info)
  await takePhoto(page, info)
  await confirmFace(page)
  await expectScale(page, 'Scale: the 50m Rifle Target on the photo.')
  await pressAdd(page)
  await expect(added(page)).toBeVisible()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(added(page)).toHaveCount(0)
})

test('a second photo in a new group cannot take the group away', async ({ page }, info) => {
  await startWithCamera(page)
  await openWithToday(page, info)
  await takePhoto(page, info)
  await confirmFace(page)
  await expectScale(page, 'Scale: the 50m Rifle Target on the photo.')
  await pressAdd(page)
  await expect(added(page)).toBeVisible()
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: 'Undo photo' })).toHaveCount(0)
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible()
  await cancel(page)
  await expect(page.getByRole('heading', { name: / Group \d+$/, level: 1 })).toBeVisible()
  await expect(undo(page)).toBeDisabled()
})

test('leaving with an opened photo asks once, also with no mark corrected', async ({ page }, info) => {
  await startWithCamera(page)
  await takePhoto(page, info)
  await page.goBack()
  const question = leaving(page)
  await expect(question.getByText('This group is not saved yet.')).toBeVisible()
  await question.getByRole('button', { name: 'Keep editing' }).click()
  await expect(question).toHaveCount(0)
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible()
  await page.goBack()
  await readQuestion(page)
  await discard(page).click()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  await expect(question).toHaveCount(0)
})

test('without permission for the camera the photo screen says so and offers other ways', async ({ page }, info) => {
  test.skip(!isPhone(info), 'phones and tablets only')
  await startWithCamera(page, { allowed: false })
  await page.getByRole('button', { name: 'Take photo', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('The app may not use the camera. Take photo now opens')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeEnabled()
  // a reload has no photo to go on with and opens no camera
  await page.reload()
  await expect(page.getByRole('button', { name: 'Take photo', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
