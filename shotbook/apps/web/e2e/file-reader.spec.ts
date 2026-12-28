/** The part that checks a file loads after the first screen: late or missing, nothing changes without its check. */
import { expect, type Page, type Route, test } from '@playwright/test'
import {
  fileAction,
  fillPlace,
  fixture,
  goTo,
  goToGroup,
  groupAction,
  openOldFile,
  readQuestion,
  start,
  startSession,
} from './app.ts'

// a service worker would answer for the part
test.use({ serviceWorkers: 'block' })

const part = '**/assets/file-*.js'
const cards = (page: Page) => page.locator('main li a[href^="#/sessions/"]')
const missing = (page: Page) => page.getByRole('alert').filter({ hasText: 'A part of the app did not load' })
const refused = (page: Page) => page.getByRole('alert').filter({ hasText: 'The file was not opened' })

/** Makes a session, back on the list; its id. */
async function newSession(page: Page): Promise<string> {
  await startSession(page)
  await expect(page).toHaveURL(/#\/sessions\/./)
  const id = /sessions\/([^/]+)/.exec(page.url())?.[1] ?? ''
  // one with nothing in it would go again
  await fillPlace(page, 'North range')
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(1)
  return id
}

/** Opens a file with a session for each of `ids`, on `date`. */
async function openSessions(page: Page, ids: readonly string[], date = '2026-11-14'): Promise<void> {
  const sessions = ids.map((id) => ({ id, date, distance: 100, groups: [] }))
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Open file')
  const buffer = Buffer.from(JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await (await chooser).setFiles({ name: 'x.shotbook.json', mimeType: 'application/json', buffer })
}

for (const { way, here, ids, question } of [
  { way: 'into an empty list', here: 0, ids: () => ['a'] },
  { way: 'added to others', here: 1, ids: () => ['a'] },
  { way: 'here already', here: 1, ids: (id: string) => [id], question: 'This session is already on this device' },
  { way: 'in place of all', here: 1, ids: () => ['a', 'b'], question: /Replace/ },
]) {
  test(`${way}: a file is checked first, also when the check loads late`, async ({ page }) => {
    const { promise, resolve } = Promise.withResolvers<undefined>()
    await page.route(part, async (route: Route) => {
      await promise
      await route.continue()
    })
    await start(page)
    const id = here ? await newSession(page) : ''
    await openSessions(page, ids(id), 'no date')
    await page.waitForTimeout(300)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(cards(page)).toHaveCount(here)
    resolve(undefined)
    await expect(refused(page)).toContainText('date')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(cards(page)).toHaveCount(here)
    // a good one goes on
    await openSessions(page, ids(id))
    if (question) await expect(page.getByRole('dialog', { name: question })).toBeVisible()
    else await expect(cards(page)).toHaveCount(here + 1)
  })

  test(`${way}: without the check no file is taken`, async ({ page }) => {
    await page.route(part, (route) => route.abort())
    await start(page)
    const id = here ? await newSession(page) : ''
    await openSessions(page, ids(id))
    await expect(refused(page)).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(cards(page)).toHaveCount(here)
  })
}

/** Stored sessions, of a visit before, and a start on which the part does not load; gives the id and a way to bring the line back. */
async function startWithoutPart(page: Page) {
  await start(page)
  const id = await newSession(page)
  await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
  await page.route(part, (route) => route.abort())
  await page.reload()
  await expect(missing(page)).toContainText('are still there')
  await expect(cards(page)).toHaveCount(0)
  return { id, lineBack: () => page.unroute(part) }
}

const storedCard = (page: Page, id: string) => page.locator(`main a[href*="${id}"]`)

for (const { way, ids, question } of [
  { way: 'an empty screen', ids: () => ['a'] },
  { way: 'the session that is stored', ids: (id: string) => [id], question: 'This session is already on this device' },
  { way: 'a file of several', ids: () => ['a', 'b'], question: 'Replace the sessions on this device?' },
])
  test(`${way}: opening a file after the part failed once shows the stored sessions first and loses none`, async ({
    page,
  }) => {
    const { id, lineBack } = await startWithoutPart(page)
    await lineBack()
    await openSessions(page, ids(id))
    if (question) {
      await expect(page.getByRole('dialog', { name: question })).toBeVisible()
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    }
    await expect(cards(page)).toHaveCount(question ? 1 : 2)
    await expect(storedCard(page, id)).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
    await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
    await page.reload()
    await expect(cards(page)).toHaveCount(question ? 1 : 2)
    await expect(storedCard(page, id)).toBeVisible()
  })

test('a file of one session joins the stored ones and one made while the part was missing', async ({ page }) => {
  const { id, lineBack } = await startWithoutPart(page)
  await newSession(page)
  await expect(missing(page)).toBeVisible()
  await lineBack()
  await openSessions(page, ['a'])
  await expect(cards(page)).toHaveCount(3)
  await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
  await page.reload()
  await expect(cards(page)).toHaveCount(3)
  await expect(storedCard(page, id)).toBeVisible()
})

test('a file is not opened while the part that asks is missing; the next one tries again', async ({ page }) => {
  const question = '**/assets/OpenQuestion-*.js'
  await page.route(question, (route) => route.abort())
  await start(page)
  await newSession(page)
  await openSessions(page, ['a', 'b'])
  await expect(refused(page)).toContainText('A part of the app did not load')
  await refused(page).getByRole('button', { name: 'Close' }).click()
  await expect(refused(page)).toHaveCount(0)
  await page.unroute(question)
  await openSessions(page, ['a', 'b'])
  await expect(page.getByRole('dialog', { name: 'Replace the sessions on this device?' })).toBeVisible()
})

test('a move says that its part is missing in a sheet that closes, and the next one tries again', async ({ page }) => {
  const move = '**/assets/MoveGroup-*.js'
  await page.route(move, (route) => route.abort())
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  await groupAction(page, 'Move to another session')
  const failed = page.getByRole('dialog', { name: 'Move to another session' })
  await expect(failed.getByRole('alert')).toBeVisible()
  await readQuestion(page)
  await failed.getByRole('button', { name: 'Close' }).click()
  await expect(failed).toHaveCount(0)
  await page.unroute(move)
  await groupAction(page, 'Move to another session')
  await expect(page.getByRole('dialog', { name: 'Move “Group 1” to' })).toBeVisible()
})

test('the next change stores the sessions of a first visit once the part loads; leaving or reloading before asks', async ({
  page,
}) => {
  await page.route(part, (route) => route.abort())
  await start(page)
  await expect(missing(page)).toContainText('Nothing is saved on this device until it loads')
  await newSession(page)
  await missing(page).getByRole('button', { name: 'Reload' }).click()
  const question = page.getByRole('dialog', { name: 'Reload the sessions?' })
  await question.getByRole('button', { name: 'Cancel' }).click()
  await expect(question).toBeHidden()
  const asked = page.waitForEvent('dialog')
  const leaving = page.evaluate(() => location.reload())
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await leaving
  await expect(cards(page)).toHaveCount(1)
  await page.unroute(part)
  await startSession(page)
  await fillPlace(page, 'South range')
  await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload()
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(2)
})

for (const missingPart of ['file', 'schemas'])
  test(`WebKit loads the part again without a reload: ${missingPart} @webkit`, async ({ page }) => {
    const late = `**/assets/${missingPart}-*.js`
    await page.route(late, (route) => route.abort())
    await start(page)
    await expect(missing(page)).toBeVisible()
    await newSession(page)
    await page.unroute(late)
    await startSession(page)
    await fillPlace(page, 'South range')
    await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
    await page.reload()
    await goTo(page, 'Sessions')
    await expect(cards(page)).toHaveCount(2)
  })
