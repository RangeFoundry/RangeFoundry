import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import {
  acceptLosses,
  closeDetails,
  editEntry,
  fillPlace,
  fixture,
  goTo,
  goToGroup,
  groupAction,
  openDetails,
  openFile,
  openOldFile,
  openValues,
  openVelocities,
  readQuestion,
  saveFile,
  start,
  startSession,
  storedText,
  typeShots,
} from './app.ts'

/** Puts `entry` in place of what the app keeps in the browser under `key`. */
const storeText = (page: Page, entry: string | object, key = 'current') =>
  page.evaluate(
    ([value, name]) =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('shotbook')
        open.addEventListener('success', () => {
          const tx = open.result.transaction('files', 'readwrite')
          tx.objectStore('files').put(value, name)
          tx.addEventListener('complete', () => {
            open.result.close()
            resolve()
          })
        })
      }),
    [entry, key] as const,
  )

async function newSession(page: Page, place: string): Promise<void> {
  await startSession(page)
  await fillPlace(page, place)
}

const addShot = (page: Page, x: string) => typeShots(page, [x, '0'])

/** The X column of the shot table. */
const xs = (page: Page) => page.getByRole('region', { name: 'Shots', exact: true }).locator('tbody tr td:nth-child(2)')

const notSaved = (page: Page) => page.getByRole('banner').getByText('Not saved')

test('text typed key by key is kept in every text field', async ({ page }) => {
  await start(page)
  await startSession(page)
  await openDetails(page)
  for (const name of ['Place', 'Wind note'])
    await page.getByRole('textbox', { name, exact: true }).pressSequentially(`${name} from the left`, { delay: 40 })
  await closeDetails(page)
  await openDetails(page, 'note')
  const notes = page.getByRole('textbox', { name: 'Session note', exact: true })
  await notes.pressSequentially('Note from the left', { delay: 40 })
  await closeDetails(page)
  await groupAction(page, 'Rename group')
  const name = page.getByRole('textbox', { name: 'Name' })
  await name.clear()
  await name.pressSequentially('Cold group', { delay: 40 })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Cold group', level: 1 })).toBeVisible()
  await page.waitForTimeout(100)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Cold group', level: 1 })).toBeVisible()
  const [session] = JSON.parse(await storedText(page)).sessions
  expect([session.place, session.conditions, session.notes]).toEqual([
    'Place from the left',
    { wind: 'Wind note from the left' },
    'Note from the left',
  ])
})

test('opening a file after a reload asks before it replaces the sessions', async ({ page }, info) => {
  await start(page)
  await newSession(page, 'My year')
  await expect.poll(() => storedText(page)).toContain('My year')
  await page.reload()
  await page.getByRole('link', { name: 'Shotbook by RangeFoundry: sessions' }).click()
  await openFile(page, fixture)
  const dialog = page.getByRole('dialog', { name: 'Replace the sessions on this device?' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  // back to where the file was opened, from the first question too, whose part loads with it
  const opener = info.project.name === 'phone' ? 'Actions: Sessions' : 'Open file'
  await expect(page.getByRole('button', { name: opener, exact: true })).toBeFocused()
  await expect(page.getByRole('link', { name: /My year/ })).toBeVisible()

  // all is stored: a reload for a file of a newer version loses nothing, and does not ask
  const newer = info.outputPath('newer.shotbook.json')
  writeFileSync(newer, '{"format":"shotbook","version":99,"sessions":[]}')
  await openFile(page, newer)
  await page.getByRole('alert').getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /My year/ })).toBeVisible()

  await openFile(page, fixture)
  await expect(dialog).toBeVisible()
  // its words stay until it is gone
  await page.evaluate(() => {
    const said = new Set<string | null>()
    const question = document.querySelector('[role="dialog"]')
    const look = () => {
      if (question?.isConnected) {
        said.add(question.textContent)
        requestAnimationFrame(look)
      } else Object.assign(window, { said: said.size })
    }
    look()
  })
  await dialog.getByRole('button', { name: 'Open and replace' }).click()
  await expect.poll(() => page.evaluate(() => Number(Reflect.get(window, 'said')))).toBe(1)
  await acceptLosses(page)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /My year/ })).toHaveCount(0)
})

test('the question before a file is opened can save the sessions first, under the name of the day', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 22, 12))
  await start(page)
  await newSession(page, 'My year')
  await goTo(page, 'Sessions')
  await openFile(page, fixture)
  const dialog = page.getByRole('dialog', { name: 'Replace the sessions on this device?' })
  const downloading = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Save first' }).click()
  const download = await downloading
  expect(download.suggestedFilename()).toBe('shotbook-2026-12-22.shotbook.json')
  expect(readFileSync(await download.path(), 'utf8')).toContain('My year')
  await expect(dialog.getByRole('status')).toContainText('Download started')
  await dialog.getByRole('button', { name: 'Open and replace' }).click()
  await acceptLosses(page)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
})

test('a tab with an older copy does not overwrite the other tab, and says so', async ({ page, context }) => {
  await start(page)
  const other = await context.newPage()
  await start(other)
  await newSession(page, 'Tab one')
  await expect.poll(() => storedText(page)).toContain('Tab one')

  await newSession(other, 'Tab two')
  await expect(notSaved(other)).toBeVisible()
  await expect(other.getByRole('alert')).toContainText('opening that file later replaces the sessions on this device')
  expect(await storedText(page)).toContain('Tab one')
  expect(await storedText(page)).not.toContain('Tab two')
  await expect(notSaved(page)).toHaveCount(0)

  // the changes of this tab can still go to a file
  const download = other.waitForEvent('download')
  await other.getByRole('button', { name: 'Save to a file' }).click()
  expect(readFileSync(await (await download).path(), 'utf8')).toContain('Tab two')

  await other.getByRole('button', { name: 'Reload' }).click()
  await other.getByRole('dialog').getByRole('button', { name: 'Reload' }).click()
  await other.getByRole('link', { name: 'Shotbook by RangeFoundry: sessions' }).click()
  await expect(other.getByRole('link', { name: /Tab one/ })).toBeVisible()
  await newSession(other, 'Tab two again')
  await expect.poll(() => storedText(page)).toContain('Tab two again')
  await expect(notSaved(other)).toHaveCount(0)
})

test('a full storage shows on the shot screen, with a file to save, until a save works again', async ({ page }) => {
  await page.addInitScript(() => {
    const put = Reflect.get(IDBObjectStore.prototype, 'put')
    IDBObjectStore.prototype.put = function (...args) {
      if (Reflect.get(window, 'full')) throw new DOMException('Quota exceeded', 'QuotaExceededError')
      return Reflect.apply(put, this, args)
    }
  })
  await start(page)
  await newSession(page, 'Full')
  await expect(page.getByRole('banner')).toContainText('Saved on this device')
  await page.evaluate(() => Reflect.set(window, 'full', true))
  await addShot(page, '3')
  await expect(notSaved(page)).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('The storage for this app is full.')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBeLessThanOrEqual(0)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.waitForTimeout(300)
    const scan = await new AxeBuilder({ page })
      .include('header')
      .include('[role="alert"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  }
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save to a file' }).click()
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(saved.sessions[0].groups[0].shots).toHaveLength(1)
  // the save has ended, and the change is in no place that is known
  const asked = page.waitForEvent('dialog')
  const leaving = page.evaluate(() => location.reload())
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await leaving

  await page.evaluate(() => Reflect.set(window, 'full', false))
  await addShot(page, '4')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(notSaved(page)).toHaveCount(0)
  expect(JSON.parse(await storedText(page)).sessions[0].groups[0].shots).toHaveLength(2)
  await expect(page.locator('[data-save-announcer]')).toHaveText('Saved on this device')
})

test('an unreadable copy is kept until the user has confirmed, and can be downloaded', async ({ page }) => {
  await start(page)
  await newSession(page, 'First')
  await expect.poll(() => storedText(page)).toContain('First')
  const unreadable = '{"format":"shotbook","version":99,"sessions":[]}'
  await storeText(page, unreadable)
  // an update before left its copy
  const before = readFileSync(fixture, 'utf8')
  await storeText(page, before, 'before')
  await storeText(page, { app: 9, at: new Date(2026, 11, 24, 12).getTime() }, 'beforeOf')
  await page.reload()
  await page.getByRole('link', { name: 'Shotbook by RangeFoundry: sessions' }).click()

  // work goes on, but every screen says that it is not stored
  await newSession(page, 'Unstored')
  await expect(notSaved(page)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save to a file' })).toBeVisible()

  // it is of a newer version: the first way on is a reload, which asks as the new session is in no copy
  await page.getByRole('alert').getByRole('button', { name: 'Reload' }).click()
  await page.getByRole('dialog', { name: 'Reload the sessions?' }).getByRole('button', { name: 'Cancel' }).click()

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download the stored copy' }).click()
  expect(readFileSync(await (await download).path(), 'utf8')).toBe(unreadable)
  const beforeButton = page.getByRole('button', {
    name: 'Download the copy from before the update of 24 December 2026',
  })
  const older = page.waitForEvent('download')
  await beforeButton.click()
  expect(readFileSync(await (await older).path(), 'utf8')).toBe(before)

  await page.getByRole('button', { name: 'Start fresh' }).click()
  const dialog = page.getByRole('dialog', { name: 'Delete the stored copy?' })
  await expect(dialog).toContainText('The copy from before the update is deleted too.')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  expect(await storedText(page)).toBe(unreadable)

  await page.getByRole('link', { name: 'Shotbook by RangeFoundry: sessions' }).click()
  await openFile(page, fixture)
  const replace = page.getByRole('dialog', { name: 'Replace the stored copy?' })
  await expect(replace).toContainText('The copy from before the update is deleted too.')
  await replace.getByRole('button', { name: 'Cancel' }).click()
  await expect(replace).toBeHidden()
  expect(await storedText(page)).toBe(unreadable)

  await page.getByRole('button', { name: 'Start fresh' }).click()
  await page.evaluate(() => localStorage.setItem('shotbook.fileAt', '1'))
  await dialog.getByRole('button', { name: 'Start fresh' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  // no file held what comes now
  expect(await page.evaluate(() => localStorage.getItem('shotbook.fileAt'))).toBeNull()
  // nothing to keep: no warning, and no claim of a save
  await expect(page.getByRole('banner').getByText(/saved|saving/i)).toHaveCount(0)
  await expect.poll(async () => JSON.parse(await storedText(page)).version).toBe(5)
})

test('a shot added just before a reload is kept', async ({ page }) => {
  await start(page)
  await newSession(page, 'Quick')
  await addShot(page, '3')
  // sooner than a person can reload; a save takes the browser a few ms
  await page.waitForTimeout(100)
  await page.reload()
  await openValues(page)
  await expect(xs(page)).toHaveText(['3.00'])
})

const flyer = (page: Page) => page.getByRole('checkbox', { name: 'Flyer: do not count shot 1' })

test('Undo brings a deleted shot back, then takes back the change before it', async ({ page }) => {
  await start(page)
  await newSession(page, 'Undo')
  const undo = page.getByRole('button', { name: 'Undo', exact: true })
  for (const x of ['1', '2', '3']) await addShot(page, x)
  await flyer(page).check()
  await expect(page.getByRole('row', { name: /^1 ?excluded/ })).toBeVisible()
  await editEntry(page, 'shot 2', 'Delete')
  await expect(xs(page)).toHaveText(['1.00', '3.00'])
  await undo.click()
  await expect(xs(page)).toHaveText(['1.00', '2.00', '3.00'])
  await undo.click()
  await expect(flyer(page)).not.toBeChecked()
  await expect(xs(page)).toHaveText(['1.00', '2.00', '3.00'])
  await undo.click()
  await expect(xs(page)).toHaveText(['1.00', '2.00'])
  await page.waitForTimeout(100)

  // nothing to take back after a reload: Undo removes no shot
  await page.reload()
  await openValues(page)
  await expect(xs(page)).toHaveText(['1.00', '2.00'])
  await expect(undo).toBeDisabled()
})

test('a file whose shots hold velocities opens with them in the list, and none is lost', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toContainText('15 velocities')
  const expected = JSON.parse(readFileSync(fixture, 'utf8'))
  expected.version = 5
  for (const { cartridgeId, distance, groups } of expected.sessions)
    for (const group of groups) Object.assign(group, { cartridgeId, distance, leftOpen: ['disciplineId'] })
  for (const group of expected.sessions.flatMap((s: { groups: object[] }) => s.groups)) {
    // each keeps the flags of its shot
    group.velocities = group.shots.map(({ x: _x, y: _y, ...reading }: Record<string, unknown>) => reading)
    for (const shot of group.shots) delete shot.velocity
  }
  await expect.poll(async () => JSON.parse(await storedText(page))).toEqual(expected)
  expect(JSON.parse(await saveFile(page))).toEqual(expected)

  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  const sheet = await openVelocities(page)
  await expect(sheet.locator('tbody tr td:nth-child(2)')).toHaveText(['805', '812', '808', '815', '810'])
})

const notice = (page: Page) => page.getByRole('dialog', { name: 'Some details are not kept' })

test('an opened old file is written nowhere before the answer, and downloads byte for byte', async ({ page }) => {
  await start(page)
  await openFile(page, fixture)
  await expect(notice(page)).toContainText('Which shot had which velocity is not kept.')
  const scan = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => v.id)).toEqual([])
  await expect(page.locator('header').first()).toContainText('Saved to two-sessions.shotbook.json')
  // no way around the answer
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 5)
  const download = page.waitForEvent('download')
  await notice(page).getByRole('button', { name: 'Download the old file' }).click()
  expect((await download).suggestedFilename()).toBe('old-two-sessions.shotbook.json')
  expect(readFileSync(await (await download).path()).equals(readFileSync(fixture))).toBe(true)
  await page.waitForTimeout(300)
  expect(await storedText(page)).not.toContain('velocit')

  // the current file has nothing to tell
  await acceptLosses(page)
  await expect.poll(() => storedText(page)).toContain('velocities')
  await page.reload()
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(notice(page)).toHaveCount(0)
})

test('an old stored copy is kept as it was until the answer, also over a reload', async ({ page }) => {
  await start(page)
  await newSession(page, 'Any')
  await expect.poll(() => storedText(page)).toContain('Any')
  // a text the app would not write itself
  const old = `${readFileSync(fixture, 'utf8')}\n\n`
  await storeText(page, old)
  for (let visit = 0; visit < 2; visit++) {
    await page.reload()
    await expect(notice(page)).toBeVisible()
    await page.waitForTimeout(300)
    await expect(page.locator('header').first()).toContainText('Saved on this device')
    expect(await storedText(page)).toBe(old)
  }
  const download = page.waitForEvent('download')
  await notice(page).getByRole('button', { name: 'Download the old file' }).click()
  expect(readFileSync(await (await download).path(), 'utf8')).toBe(old)
  await acceptLosses(page)
  await expect.poll(async () => JSON.parse(await storedText(page)).version).toBe(5)
  await page.reload()
  await expect(page.getByRole('banner')).toBeVisible()
  await page.waitForTimeout(300)
  await expect(notice(page)).toHaveCount(0)
})

/** The page comes to the front: a headless browser keeps every tab visible. */
const turnVisible = (page: Page) => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')))

test('a save that another tab holds up shows on the shot screen until it ends', async ({ page, context }) => {
  await start(page)
  await newSession(page, 'Held up')
  await page.waitForTimeout(100)
  const other = await context.newPage()
  await start(other)
  await other.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('shotbook')
        open.addEventListener('success', () => {
          const store = open.result.transaction('files', 'readwrite').objectStore('files')
          // a transaction stays open while it has requests
          const hold = () => {
            if (Reflect.get(window, 'release')) return open.result.close()
            store.get('current').addEventListener('success', hold)
            resolve()
          }
          hold()
        })
      }),
  )
  await addShot(page, '3')
  await expect(notSaved(page)).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('The browser has not stored the last changes yet.')
  await addShot(page, '4')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save to a file' }).click()
  const saved = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(saved.sessions[0].groups[0].shots).toHaveLength(2)

  await other.evaluate(() => void Reflect.set(window, 'release', true))
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect.poll(async () => JSON.parse(await storedText(page)).sessions[0].groups[0].shots.length).toBe(2)
})

/** The only session of `text`, with a shot more and `drop` undone: what a tab of an older app version stores over it. */
function olderCopy(text: string, drop: 'notes' | 'temperature' | 'excluded'): string {
  const file = JSON.parse(text)
  const [session] = file.sessions
  const [group] = session.groups
  if (drop === 'notes') delete session.notes
  else if (drop === 'temperature') delete session.conditions
  else delete group.shots[0].excluded
  group.shots.push({ x: 0.001, y: 0 })
  return JSON.stringify(file)
}

for (const drop of ['notes', 'temperature', 'excluded'] as const)
  test(`a tab shown again warns and keeps its sessions when an older version replaced them: ${drop}`, async ({
    page,
  }) => {
    await start(page)
    await newSession(page, 'New version')
    await openDetails(page, 'note')
    await page.getByRole('textbox', { name: 'Session note', exact: true }).fill('Left wind')
    await closeDetails(page)
    await openDetails(page)
    await page.getByRole('textbox', { name: 'Temperature (°C)' }).fill('5')
    await closeDetails(page)
    await addShot(page, '1')
    await flyer(page).check()
    await page.waitForTimeout(100)
    const mine = await storedText(page)
    // one tab alone: no warning
    await turnVisible(page)
    await page.waitForTimeout(200)
    await expect(page.getByRole('alert')).toHaveCount(0)

    const theirs = olderCopy(mine, drop)
    await storeText(page, theirs)
    await turnVisible(page)
    await expect(notSaved(page)).toBeVisible()
    await expect(page.getByRole('alert')).toContainText('The sessions were changed in another tab')
    await expect(xs(page)).toHaveText(['1.00'])
    expect(await storedText(page)).toBe(theirs)
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Save to a file' }).click()
    expect(JSON.parse(readFileSync(await (await download).path(), 'utf8'))).toEqual(JSON.parse(mine))

    await page.getByRole('button', { name: 'Reload' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Reload' }).click()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await openValues(page)
    await expect(xs(page)).toHaveText(['1.00', '1.00'])
  })

/** Lets a test open files with the system: `launch(text, name)` hands one to the open app. */
async function systemFiles(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'launchQueue', {
      value: { setConsumer: (consumer: (launch: unknown) => void) => Reflect.set(window, 'consumer', consumer) },
    })
  })
  return (text: string, name: string) =>
    page.evaluate(
      ([t, n]) => {
        const handle = { getFile: () => Promise.resolve(new File([t], n)) }
        Reflect.get(window, 'consumer')({ files: [handle] })
      },
      [text, name] as const,
    )
}

/** A file with a session at `place` and one at another, or `alone`; an old one has velocities on its shots. */
function fileAt(place: string, { old = false, alone = false } = {}): string {
  const shot = { x: 0, y: 0, ...(old && { velocity: 800 }) }
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [shot] }
  const places = alone ? [place] : [place, `Also ${place.toLowerCase()}`]
  const sessions = places.map((p) => ({ id: p, date: '2026-11-14', place: p, distance: 100, groups: [group] }))
  return JSON.stringify({ format: 'shotbook', version: 1, sessions })
}

const replaces = (page: Page) => page.getByRole('dialog', { name: 'Replace the sessions on this device?' })
const sessionAt = (page: Page, place: string) => page.getByRole('link', { name: new RegExp(place) })

/** An old stored copy at Mine with its notice open, and an old file at Theirs that the system opened, which waits. */
async function twoQuestions(page: Page): Promise<void> {
  const launch = await systemFiles(page)
  await start(page)
  await newSession(page, 'Any')
  await expect.poll(() => storedText(page)).toContain('Any')
  await storeText(page, fileAt('Mine', { old: true }))
  await page.goto('./#/sessions')
  await page.reload()
  await expect(notice(page)).toBeVisible()
  await launch(fileAt('Theirs', { old: true }), 'theirs.shotbook.json')
}

/** Two clicks at the middle of button `name`, `delay` ms apart, counted as the system counts a double click. */
async function doubleClick(page: Page, name: string, delay: number): Promise<void> {
  const box = await page.getByRole('button', { name, exact: true }).boundingBox()
  if (!box) throw new Error(`no button ${name}`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down({ clickCount: 1 })
  await page.mouse.up({ clickCount: 1 })
  await page.waitForTimeout(delay)
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  await readQuestion(page)
}

for (const delay of [0, 80, 150, 250, 400])
  test(`a double click answers one question, not the next one: ${delay} ms`, async ({ page }) => {
    await twoQuestions(page)
    await page.waitForTimeout(300)
    await doubleClick(page, 'Continue', delay)
    await expect(replaces(page)).toBeVisible()
    expect(await storedText(page)).toContain('Mine')
    await doubleClick(page, 'Open and replace', delay)
    await expect(notice(page)).toBeVisible()
    expect(await storedText(page)).toContain('Mine')
    await acceptLosses(page)
    await expect.poll(() => storedText(page)).toContain('Theirs')
  })

test('a held or repeated Enter answers one question, not the next one', async ({ page }) => {
  await twoQuestions(page)
  await page.getByRole('button', { name: 'Continue' }).focus()
  // each down after the first is a repeat, as from a held key
  for (let i = 0; i < 12; i++) {
    await page.keyboard.down('Enter')
    await page.waitForTimeout(40)
  }
  await page.keyboard.up('Enter')
  await page.keyboard.press('Enter')
  await expect(replaces(page)).toBeVisible()
  expect(await storedText(page)).toContain('Mine')
  await page.keyboard.press('Escape')
  await expect(replaces(page)).toHaveCount(0)
  await expect(sessionAt(page, 'Mine')).toBeVisible()
})

test('files the system opens while a notice is open wait for their turn', async ({ page }) => {
  const launch = await systemFiles(page)
  await start(page)
  await launch(fileAt('First', { old: true }), 'first.shotbook.json')
  await expect(notice(page)).toBeVisible()
  await launch(fileAt('Second', { old: true }), 'second.shotbook.json')
  await launch(fileAt('Third'), 'third.shotbook.json')
  await page.waitForTimeout(300)
  await expect(page.getByText('Saved to first.shotbook.json')).toBeVisible()
  await notice(page).getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Saved to second.shotbook.json')).toBeVisible()
  await acceptLosses(page)
  await expect(page.getByText('Saved to third.shotbook.json')).toBeVisible()
  await expect(sessionAt(page, 'Third')).toBeVisible()
})

test('typed velocities are asked about when the system opens another file', async ({ page }) => {
  const launch = await systemFiles(page)
  await start(page)
  await launch(fileAt('Mine'), 'mine.shotbook.json')
  await sessionAt(page, 'Mine').click()
  await goToGroup(page)
  await (await openVelocities(page)).getByRole('textbox', { name: 'Velocities (m/s)' }).fill('801 802')
  await launch(fileAt('Theirs'), 'theirs.shotbook.json')
  await readQuestion(page)
  await replaces(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(sessionAt(page, 'Mine')).toContainText('2 velocities')
  await expect.poll(() => storedText(page)).toContain('802')

  // a text that is no velocity is dropped only after a yes
  await sessionAt(page, 'Mine').click()
  await goToGroup(page)
  const typed = (await openVelocities(page)).getByRole('textbox', { name: 'Velocities (m/s)' })
  await typed.fill('803 fast ')
  await launch(fileAt('Theirs'), 'theirs.shotbook.json')
  const drop = page.getByRole('dialog', { name: 'Discard the typed velocities?' })
  await readQuestion(page)
  await drop.getByRole('button', { name: 'Cancel' }).click()
  await expect(typed).toHaveValue('803 fast ')
  await launch(fileAt('Theirs'), 'theirs.shotbook.json')
  await readQuestion(page)
  await drop.getByRole('button', { name: 'Discard', exact: true }).click()
  await expect(replaces(page)).toBeVisible()
  await readQuestion(page)
  await replaces(page).getByRole('button', { name: 'Open and replace' }).click()
  await expect(sessionAt(page, 'Theirs')).toBeVisible()
})

test('"Save first" before a file of the system also saves velocities typed just before, and waits for the answer', async ({
  page,
}) => {
  const launch = await systemFiles(page)
  await start(page)
  await newSession(page, 'Mine')
  await (await openVelocities(page)).getByRole('textbox', { name: 'Velocities (m/s)' }).fill('801 802')
  await launch(fileAt('Theirs'), 'theirs.shotbook.json')
  const downloading = page.waitForEvent('download')
  await replaces(page).getByRole('button', { name: 'Save first' }).click()
  // leaving the group added them, before the question
  expect(readFileSync(await (await downloading).path(), 'utf8')).toContain('802')
  await expect(replaces(page).getByRole('status')).toContainText('Download started')
  await expect(sessionAt(page, 'Mine')).toContainText('2 velocities')
  await replaces(page).getByRole('button', { name: 'Open and replace' }).click()
  await expect(sessionAt(page, 'Theirs')).toBeVisible()
  await expect(sessionAt(page, 'Mine')).toHaveCount(0)
})

test('"Open and replace" waits for a slow "Save first", and the next save asks for no file of the old sessions', async ({
  page,
}) => {
  const launch = await systemFiles(page)
  await start(page)
  await page.evaluate(() => {
    const written: string[] = []
    const handle = {
      name: 'mine.shotbook.json',
      isSameEntry: () => Promise.resolve(false),
      createWritable: () =>
        Promise.resolve({
          write: (text: string) => Promise.resolve(void written.push(text)),
          close: () => new Promise<void>((resolve) => void Reflect.set(window, 'finishSave', resolve)),
        }),
    }
    Object.assign(window, { written })
    Object.defineProperty(window, 'showSaveFilePicker', { value: () => Promise.resolve(handle) })
  })
  await newSession(page, 'Mine')
  await launch(fileAt('Theirs'), 'theirs.shotbook.json')
  const replace = replaces(page).getByRole('button', { name: 'Open and replace' })
  await replaces(page).getByRole('button', { name: 'Save first' }).click()
  await expect(replaces(page).getByRole('status')).toHaveText('Saving…')
  await expect(replace).toBeDisabled()
  await replaces(page).getByRole('button', { name: 'Save first' }).click()
  await expect.poll(() => page.evaluate(() => typeof Reflect.get(window, 'finishSave'))).toBe('function')
  await page.evaluate(() => Reflect.get(window, 'finishSave')())
  await expect(replaces(page).getByRole('status')).toHaveText('Saved to mine.shotbook.json')
  await replace.click()
  await expect(page.getByText('Saved to theirs.shotbook.json')).toBeVisible()
  expect(await page.evaluate(() => Reflect.get(window, 'written').length)).toBe(1)
})

test('a file the system opens waits for the question of the one before', async ({ page }) => {
  const launch = await systemFiles(page)
  await start(page)
  await launch(fileAt('Mine'), 'mine.shotbook.json')
  await expect(page.getByText('Saved to mine.shotbook.json')).toBeVisible()
  await launch(fileAt('Mine', { alone: true }), 'one.shotbook.json')
  const same = page.getByRole('dialog', { name: 'This session is already on this device' })
  await expect(same).toContainText('Both have the same content.')
  await launch(fileAt('Theirs'), 'theirs.shotbook.json')
  await page.waitForTimeout(300)
  await expect(same).toBeVisible()
  await expect(page.getByText('Saved to mine.shotbook.json')).toBeVisible()
  await same.getByRole('button', { name: 'Keep both' }).click()
  // the copy is in no file, so the next one asks too
  await expect(replaces(page)).toBeVisible()
  await expect(sessionAt(page, 'Mine')).toHaveCount(2)
  await replaces(page).getByRole('button', { name: 'Open and replace' }).click()
  await expect(sessionAt(page, 'Theirs')).toBeVisible()
  await expect(sessionAt(page, 'Mine')).toHaveCount(0)
})

test('one shot stored far off the target leaves every session, its own group and Open file in reach', async ({
  page,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await expect.poll(() => storedText(page)).toContain('"sessions"')
  const file = JSON.parse(await storedText(page))
  file.sessions[0].groups[0].shots[0].x = 1e200
  await storeText(page, JSON.stringify(file))
  await page.reload()
  const problem = page.getByText(/A value is far too large to work anything out/).filter({ visible: true })
  await expect(page.getByRole('link', { name: /5 December 2026/ })).toBeVisible()
  await expect(problem.first()).toBeVisible()
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(problem.first()).toBeVisible()
  await page
    .getByRole('link', { name: /^Group 1/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(problem.first()).toBeVisible()
  await editEntry(page, 'shot 1', 'Delete')
  await expect(problem).toHaveCount(0)
})

/** A group named as its `id`, with one of its three shots at `x`, all in m. */
const groupWith = (id: string, x: number, distance: number) => ({
  id,
  name: id,
  distance,
  aim: { x: 0, y: 0 },
  shots: [x, 0.01, -0.01].map((at) => ({ x: at, y: 0 })),
  velocities: [],
})

test('a file with a shot a kilometre off in one of three sessions, and an absurd distance, opens, compares and saves whole', async ({
  page,
}, info) => {
  const sessions = [
    { id: 'a', date: '2026-12-01', groups: [groupWith('near', 0, 100)] },
    { id: 'b', date: '2026-12-02', groups: [groupWith('off', 1001, 100)] },
    { id: 'c', date: '2026-12-03', groups: [groupWith('away', 0, 1e300)] },
  ]
  const path = info.outputPath('three.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions }))
  await start(page)
  await openFile(page, path)
  const tooLarge = 'A value is far too large to work anything out. Correct or delete it.'
  for (const [day, problem] of [
    ['1', ''],
    ['2', `off: ${tooLarge}`],
    ['3', `away: ${tooLarge}`],
  ])
    await expect(page.getByRole('link', { name: new RegExp(`^${day} December 2026`) })).toContainText(problem ?? '')
  await page.goto(`./#/compare?pick=${encodeURIComponent(JSON.stringify(['a/near', 'b/off', 'c/away']))}`)
  await expect(page.getByText(`B, off: ${tooLarge}`)).toBeVisible()
  await expect(page.getByText(`C, away: ${tooLarge}`)).toBeVisible()
  await goTo(page, 'Sessions')
  expect(JSON.parse(await saveFile(page)).sessions).toEqual(sessions)
})
