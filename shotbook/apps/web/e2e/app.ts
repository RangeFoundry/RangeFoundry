import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { expect, type Locator, type Page } from '@playwright/test'
import { imprint } from '../playwright.config.ts'
import { fingersOf, middleOf } from './fingers.ts'

export const fixture = join(import.meta.dirname, 'fixtures', 'two-sessions.shotbook.json')

/** Removes the File System Access pickers, so open and save use the file input and download, as on iOS Safari. */
export const withoutPickers = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    Object.defineProperty(window, 'showOpenFilePicker', { value: undefined })
    Object.defineProperty(window, 'showSaveFilePicker', { value: undefined })
  })

/**
 * Two quick taps at the place of `button`, whatever comes up there after the first; two clicks where there is no touch.
 * They go to Chromium itself: Playwright holds the second back until the page is done with the first, and on a slow
 * computer that is too late for a double tap.
 */
export async function doubleTap(button: Locator): Promise<void> {
  const page = button.page()
  await button.scrollIntoViewIfNeeded()
  const at = await middleOf(button)
  if ((page.viewportSize()?.width ?? 0) >= 600) {
    await page.mouse.move(at.x, at.y)
    const client = await page.context().newCDPSession(page)
    const send = (type: 'mousePressed' | 'mouseReleased', clickCount: number) =>
      client.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', clickCount })
    const click = (count: number) => Promise.all([send('mousePressed', count), send('mouseReleased', count)])
    await Promise.all([click(1), wait(100).then(() => click(2))])
    return
  }
  const fingers = await fingersOf(page)
  const tap = () => Promise.all([fingers('touchStart', [at]), fingers('touchEnd', [])])
  await Promise.all([tap(), wait(200).then(tap)])
}

/** Makes Chromium's offer to install the app at each load, which its private windows never do; `window.asked` counts the dialogs. */
export const offerInstall = (page: Page): Promise<unknown> =>
  page.addInitScript(() =>
    window.addEventListener('load', () =>
      window.dispatchEvent(
        Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
          prompt: () => {
            Reflect.set(window, 'asked', Number(Reflect.get(window, 'asked') ?? 0) + 1)
            return Promise.resolve({ outcome: 'accepted' })
          },
        }),
      ),
    ),
  )

/** Opens the app without the File System Access pickers. */
export async function start(page: Page): Promise<void> {
  await withoutPickers(page)
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
}

/** The time a person takes to read a question. Its window drops a click before that where the button that opened it was, as the second one of a double tap. */
export const readQuestion = (page: Page): Promise<void> => page.waitForTimeout(600)

/** The answer that a new face for shots of a photo gets: the face changes, the shots stay where they are. */
export async function keepPlaces(page: Page): Promise<void> {
  await readQuestion(page)
  await page.getByRole('button', { name: 'Change face, keep the places' }).click()
}

/** Goes on from the notice of what the app does not keep of an old file. */
export async function acceptLosses(page: Page): Promise<void> {
  const notice = page.getByRole('dialog', { name: 'Some details are not kept' })
  await readQuestion(page)
  await notice.getByRole('button', { name: 'Continue' }).click()
  await expect(notice).toBeHidden()
  // Continue starts the save, and a reload at once would cut it off
  await page.waitForTimeout(300)
}

/** Opens `path` in place of the sessions of the browser, of which a download may have failed. */
export async function replaceWith(page: Page, path: string): Promise<void> {
  await openFile(page, path)
  await page
    .getByRole('dialog', { name: 'Replace the sessions on this device?' })
    .getByRole('button', { name: 'Open and replace' })
    .click()
}

/** Opens `path`, an old file with velocities on its shots like the fixture, and goes on from the notice. */
export async function openOldFile(page: Page, path: string): Promise<void> {
  await openFile(page, path)
  await acceptLosses(page)
}

/** Presses a button of the list that a phone has in its menu: in its menu on a phone, once there are sessions. */
export async function fileAction(page: Page, name: string, list = 'Actions: Sessions'): Promise<void> {
  const button = page.getByRole('main').getByRole('button', { name, exact: true }).first()
  const menu = page.getByRole('button', { name: list, exact: true })
  await expect(button.or(menu).first()).toBeVisible()
  if (await menu.isVisible()) {
    await menu.click()
    const item = page.getByRole('dialog').getByRole('button', { name, exact: true })
    await item.click()
    // else it is taken for the question that a file can bring
    await expect(item).toHaveCount(0)
  } else await button.click()
}

/** Starts a session without a photo: its first group opens. */
export const startSession = (page: Page): Promise<void> => fileAction(page, 'Start without a photo')

/** Opens `path` with the Open file button. */
export async function openFile(page: Page, path: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Open file')
  await (await chooser).setFiles(path)
}

/** Saves with the Save file button; the downloaded text. */
export async function saveFile(page: Page): Promise<string> {
  const download = page.waitForEvent('download')
  await fileAction(page, 'Save file')
  const path = await (await download).path()
  return readFileSync(path, 'utf8')
}

/** Opens the sheet of a shot or a velocity, presses each of `buttons` in it, and waits until it is closed. */
export async function editEntry(page: Page, entry: string, ...buttons: string[]): Promise<void> {
  if (entry.startsWith('shot')) await openValues(page)
  await page.getByRole('button', { name: `Edit ${entry}`, exact: true }).click()
  // the sheet of all velocities is open behind it
  const sheet = page.getByRole('dialog', { name: new RegExp(`^${entry}( |$)`, 'i') })
  for (const name of buttons) await sheet.getByRole('button', { name, exact: true }).click()
  await expect(sheet).toBeHidden()
}

/** Shows the ways to another photo for the group on the screen: a group without shots has them under its target, any other in its menu. */
export async function newPhoto(page: Page): Promise<void> {
  // the screen of the session has ways to a photo too, and is there until the one of the group is
  await expect(page.getByRole('heading', { name: / Group /, level: 1 })).toBeVisible()
  const choose = page.getByRole('button', { name: 'Choose photo' })
  await expect(
    changeButton(page)
      .or(page.getByRole('group', { name: 'Change holes' }))
      .first(),
  ).toBeVisible()
  if (await choose.isVisible()) return
  await groupAction(page, 'New photo')
  // the sheet drops a tap while it still comes in
  await readQuestion(page)
}

/** Opens the sheet that adds shots by X and Y. */
export async function openShotForm(page: Page): Promise<Locator> {
  await openValues(page)
  await page.getByRole('button', { name: 'Add by X and Y' }).click()
  const sheet = page.getByRole('dialog', { name: 'Add by X and Y' })
  await expect(sheet.getByRole('textbox', { name: 'X (mm)' })).toBeFocused()
  return sheet
}

/** Adds a shot for each of `places`, mm as they are typed. */
export async function typeShots(page: Page, ...places: (readonly [x: string, y: string])[]): Promise<void> {
  const sheet = await openShotForm(page)
  for (const [x, y] of places) {
    await sheet.getByRole('textbox', { name: 'X (mm)' }).fill(x)
    await sheet.getByRole('textbox', { name: 'Y (mm)' }).fill(y)
    await sheet.getByRole('button', { name: 'Add shot' }).click()
  }
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
}

export const velocitiesRow = (page: Page): Locator => page.getByRole('button', { name: /^Velocities / })

/** Shows the rows for the note, the velocities and the place of a group that has none of them: they are one row. */
async function unfold(page: Page): Promise<void> {
  const row = page.getByRole('button', { name: /^Session note, Velocities, Place and weather/ })
  await expect(row.or(page.getByRole('button', { name: /^(Session note|Place and weather) / })).first()).toBeVisible()
  if (await row.isVisible()) await row.click()
}

/** Opens the velocities of the group on the screen. */
export async function openVelocities(page: Page): Promise<Locator> {
  await unfold(page)
  await velocitiesRow(page).click()
  const sheet = page.getByRole('dialog', { name: 'Velocities', exact: true })
  await readQuestion(page)
  await expect(sheet).toBeVisible()
  return sheet
}

/** From the screen of a session to its group `name`; a session with one group is on it already. */
export async function goToGroup(page: Page, name = 'Group 1'): Promise<void> {
  const title = page.getByRole('heading', { name: new RegExp(` ${name}$`), level: 1 })
  const link = page.getByRole('link', { name }).first()
  await expect(title.or(link).first()).toBeVisible()
  if (!(await title.isVisible())) await link.click()
  await expect(title).toBeVisible()
}

/** Shows the shots and all values of the group on the screen. */
export async function openValues(page: Page): Promise<Locator> {
  const values = page.getByRole('region', { name: 'Shots and all values' })
  const button = values.getByRole('button', { name: 'Shots and all values' })
  if ((await button.getAttribute('aria-expanded')) === 'false') await button.click()
  return values
}

const changeButton = (page: Page) => page.getByRole('button', { name: 'Change holes', exact: true })

/** Starts to change the holes of the target, unless they are being changed, as in a group without shots. */
export async function changeHoles(page: Page): Promise<void> {
  const holes = page.getByRole('group', { name: 'Change holes' })
  await expect(holes.or(changeButton(page)).first()).toBeVisible()
  if (!(await holes.isVisible())) await changeButton(page).click()
  await expect(holes).toBeVisible()
}

/** Ends the change where a phone hides all but the target for it. */
export async function showAll(page: Page): Promise<void> {
  if ((await page.locator('[data-alone]').count()) === 0) return
  await page.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(changeButton(page)).toBeFocused()
}

/** Whether the whole target shows, or its shots; on the page of a saved target. */
export const whole = (page: Page): Locator => page.getByRole('button', { name: 'Whole', exact: true })

/** Presses `action` in the menu of the group on the screen. */
export async function groupAction(
  page: Page,
  action:
    | 'Show session'
    | 'Compare'
    | 'Result as picture'
    | 'Print'
    | 'Rename group'
    | 'New photo'
    | 'Scale and holes'
    | 'For statistics'
    | 'Add group'
    | 'Move to another session'
    | 'Remove photo'
    | 'Delete group',
): Promise<void> {
  // the screen of the session has a menu of that name too, and is there until the one of the group is
  const group = page.getByRole('heading', { name: / Group /, level: 1 })
  // bulls that are saved as groups of their own have the photo's name there
  await expect(group.or(page.locator('.photo-check')).first()).toBeVisible()
  // the menu has the way to the session only where no button leads there
  const button = page.getByRole('link', { name: 'To the session', exact: true })
  if (action === 'Show session' && (await button.isVisible())) return button.click()
  await page.getByRole('button', { name: /^Actions: / }).click()
  await page.getByRole('dialog').getByRole('button', { name: action }).click()
}

/** Starts a session without a photo, and goes from its group to the session. */
export async function startAtSession(page: Page): Promise<void> {
  await startSession(page)
  await groupAction(page, 'Show session')
  await expect(page.getByRole('heading', { name: 'Groups' })).toBeVisible()
}

export const setupRow = (page: Page): Locator => page.getByRole('button', { name: /^For statistics/ })

/** The button of a value in the setup of the group on the screen, which stands open for who has given such values before. */
export const setupValue = (page: Page, label: string): Locator =>
  page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: new RegExp(`^${label}`) })

/** The way to the setup under an open photo. */
const setupButton = (page: Page): Locator => page.locator('#photo-check-setup')

/** Shows the setup of the group on the screen in its sheet: from its row, or from the line under an open photo, or the menu where that has none. */
export async function openSetup(page: Page): Promise<void> {
  const setup = page.getByRole('group', { name: 'Setup' })
  const way = setupRow(page).or(setupButton(page))
  // one of them is there as soon as the group is
  await expect(setup.or(way).or(page.locator('.photo-check')).first()).toBeVisible()
  if (await setup.isVisible()) return
  if (await way.isVisible()) await way.click()
  else await groupAction(page, 'For statistics')
  await expect(setup).toBeVisible()
  // the sheet drops the second tap of a double tap at the place of its row
  await readQuestion(page)
}

/** Closes that sheet, where there is one. */
export async function closeSetup(page: Page): Promise<void> {
  const sheet = page.getByRole('dialog', { name: 'For statistics' })
  if (!(await sheet.isVisible())) return
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(sheet).toHaveCount(0)
}

/** The name of each row, and of its sheet. */
const detailsRows = { place: 'Place and weather', shared: 'For all groups', note: 'Session note' }

/** Opens the sheet with date, place and weather of the session on the screen, with what holds for all its groups, or with its note. */
export async function openDetails(page: Page, part: keyof typeof detailsRows = 'place'): Promise<void> {
  const name = detailsRows[part]
  if (part !== 'shared') await unfold(page)
  await page.getByRole('button', { name: new RegExp(`^${name} `) }).click()
  // by its name: one that was closed just before still fades out, and may be the only one yet
  await expect(page.getByRole('dialog', { name, exact: true })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(1)
  await readQuestion(page)
}

/** Closes that sheet, where there is one. */
export async function closeDetails(page: Page): Promise<void> {
  // an open calendar is a dialog too, without this button
  const done = page.getByRole('dialog').getByRole('button', { name: 'Done' })
  if (!(await done.isVisible())) return
  await done.click()
  await expect(done).toHaveCount(0)
}

/** Types the place of the session on the screen. */
export async function fillPlace(page: Page, place: string): Promise<void> {
  await openDetails(page)
  await page.getByRole('textbox', { name: 'Place', exact: true }).fill(place)
  await closeDetails(page)
}

/** Adds a group without a photo to the session on the screen. */
export async function addGroup(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Add group' }).click()
  await expect(page.getByRole('heading', { name: / Group \d+$/, level: 1 })).toBeVisible()
}

/** The list to pick from on the compare screen: beside the result on a wide screen, else in its sheet, opened here. */
export async function pickList(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: /^(Choose (sessions|another session) or groups?|Change selection)$/ }).click()
  // the sheet drops a tap while it still comes in
  await readQuestion(page)
  return page.getByRole('dialog', { name: 'Choose sessions or groups' })
}

/** On the compare screen: ticks each of `names`, below its heading where given, and closes the sheet with Compare. */
export async function pick(
  page: Page,
  kind: 'Groups' | 'Sessions',
  ...names: (RegExp | [RegExp, RegExp])[]
): Promise<void> {
  const list = await pickList(page)
  if (kind === 'Sessions') await list.getByText('Sessions', { exact: true }).click()
  for (const at of names) {
    const [part, name] = Array.isArray(at) ? [list.getByRole('group', { name: at[0] }), at[1]] : [list, at]
    await part.getByRole('checkbox', { name }).check()
  }
  const sheet = page.getByRole('dialog', { name: 'Choose sessions or groups' })
  if (await sheet.isVisible()) await sheet.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(sheet).toBeHidden()
}

/** Clicks the bottom bar on a phone, the rail on a desktop; Compare is a button of the statistics. */
export async function goTo(
  page: Page,
  place: 'Sessions' | 'Statistics' | 'Compare' | 'Library' | 'Settings',
): Promise<void> {
  if (place === 'Compare') {
    await goTo(page, 'Statistics')
    await page.getByRole('main').getByRole('link', { name: place, exact: true }).click()
  } else
    await page
      .getByRole('navigation', { name: 'Places' })
      .filter({ visible: true })
      .getByRole('link', { name: place })
      .click()
  await expect(page.getByRole('heading', { name: place, level: 1 })).toBeVisible()
}

/** Presses `action` of the session `label`: Compare is a button where there is room, the others are in the menu. */
export async function sessionAction(
  page: Page,
  label: string,
  action: 'Save as file' | 'Save shots as CSV' | 'Compare' | 'Duplicate' | 'Delete',
): Promise<void> {
  const name = `Actions: ${label}`
  if (action === 'Compare' && (page.viewportSize()?.width ?? 0) >= 768)
    return page.getByRole('group', { name }).first().getByRole('button', { name: action }).click()
  await page.getByRole('button', { name }).first().click()
  const sheet = page.getByRole('dialog', { name: label })
  await sheet.getByRole('button', { name: action }).click()
  // still closing, it has the same buttons as the next menu
  await expect(sheet).toHaveCount(0)
}

/** Serves the app from now on as a build with another name in its imprint; needs `serviceWorkers: 'block'`. */
export const renameOwner = (page: Page, name: string): Promise<unknown> =>
  page.route('**/assets/*.js', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()).replaceAll(imprint.VITE_IMPRINT_NAME, name) })
  })

/** Text at 200 %, as the browser's own setting makes it: Chromium only. */
export async function doubleText(page: Page): Promise<void> {
  const client = await page.context().newCDPSession(page)
  await client.send('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } })
}

/** How many px of the words of each of `buttons` are cut off at the side. */
export const cutOff = (buttons: Locator): Promise<number[]> =>
  buttons.locator('.mantine-Button-label').evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth))

/** How much wider than its window the page is, px; below 0 beside a scroll bar. */
export const sideways = (page: Page): Promise<number> =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Makes a `change`, and loads the page again as soon as its sessions are stored: a phone may end the app just then. */
export async function reloadOnceStored(page: Page, change: () => Promise<void>): Promise<void> {
  await page.evaluate(() => {
    const setItem = Reflect.get(Storage.prototype, 'setItem')
    Storage.prototype.setItem = function (key, value) {
      Reflect.apply(setItem, this, [key, value])
      if (key === 'shotbook.storedAt') setTimeout(() => location.reload())
    }
  })
  const loaded = page.waitForEvent('load')
  await change()
  await loaded
}

/** The text the app keeps in the browser. */
export const storedText = (page: Page): Promise<string> =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const open = indexedDB.open('shotbook')
        open.addEventListener('error', () => reject(new Error('the database did not open')))
        open.addEventListener('success', () => {
          const get = open.result.transaction('files').objectStore('files').get('current')
          get.addEventListener('success', () => {
            open.result.close()
            resolve(String(get.result ?? '{}'))
          })
        })
      }),
  )
