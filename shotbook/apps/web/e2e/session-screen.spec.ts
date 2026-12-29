/** The session screen: its groups, and rows for the rest; the way from group to group; and a session left with nothing in it. */
import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test'
import {
  addGroup,
  closeDetails,
  closeSetup,
  doubleText,
  fileAction,
  fillPlace,
  fixture,
  goTo,
  goToGroup,
  groupAction,
  openDetails,
  openFile,
  openOldFile,
  openSetup,
  readQuestion,
  saveFile,
  sessionAction,
  setupRow,
  sideways,
  start,
  startAtSession,
  startSession,
} from './app.ts'
import { addMarked, pick as pickPhoto, searched } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

const cards = (page: Page) => page.getByRole('main').getByRole('listitem')
const groups = (page: Page) => page.getByRole('heading', { name: 'Groups' })
const firstGroup = (page: Page) => page.getByRole('heading', { name: 'Group 1', level: 1 })
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 768

async function openNovember(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(groups(page)).toBeVisible()
}

async function expectAxe(page: Page): Promise<void> {
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

test('on a phone the groups come first, each a card that is a link, with the actions always in reach', async ({
  page,
}) => {
  test.skip(!isPhone(page), 'the phone layout')
  await openNovember(page)
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 760 })
    await page.evaluate(() => window.scrollTo(0, 0))
    const first = page.getByRole('link', {
      name: /^Group 1 5\sshots\s· Extreme spread 12\.08\smm\s· 811\sm\/s 48 Score/,
    })
    await expect(first).toBeInViewport({ ratio: 1 })
    expect((await first.boundingBox())?.width).toBeGreaterThan(width - 50)
    // the charts take their new width a frame after the window
    await expect.poll(() => sideways(page)).toBeLessThanOrEqual(0)
    for (const y of [0, 10_000]) {
      await page.evaluate((top) => window.scrollTo(0, top), y)
      await expect(page.getByRole('button', { name: 'Choose photo' })).toBeInViewport({ ratio: 1 })
    }
    // the end of the page is not behind the bar
    const bar = (await page.locator('.action-bar').boundingBox())?.y ?? 0
    const last = await page.locator('.session-all').boundingBox()
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(bar)
  }
  await expectAxe(page)
  await page
    .getByRole('link', { name: /^Group 2/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Group 2', level: 1 })).toBeVisible()
})

test('the edge that a phone keeps for itself covers no part of the buttons over the bottom bar', async ({ page }) => {
  test.skip(!isPhone(page), 'the phone layout')
  await openNovember(page)
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { bottom: 34, bottomMax: 34 } })
  for (const [width, height] of [
    [390, 844],
    [640, 360],
  ] as const) {
    await page.setViewportSize({ width, height })
    // the footer or the bar itself keeps off the edge
    const covered = () =>
      page.locator('.action-bar button').evaluateAll(
        (all) =>
          all.filter((e) => {
            const { left, bottom, width: w } = e.getBoundingClientRect()
            return bottom > innerHeight - 34 || !e.contains(document.elementFromPoint(left + w / 2, bottom - 3))
          }).length,
      )
    await expect(page.locator('.action-bar button')).toHaveCount(1)
    await expect.poll(covered, `${width} × ${height}`).toBe(0)
  }
})

test('rows sum up place, weather and what holds for all groups, and Back closes the sheet of each', async ({
  page,
}) => {
  await openNovember(page)
  await expect(page.getByRole('button', { name: /^For all groups/ })).toContainText('308 Win.')
  await openDetails(page)
  await page.getByRole('radiogroup', { name: 'Wind', exact: true }).getByText('Strong').click()
  await page.getByRole('radiogroup', { name: 'Wind from' }).getByText('NE', { exact: true }).click()
  await expectAxe(page)
  await page.goBack()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(groups(page)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Place and weather/ })).toHaveText(
    /Club range · 8 °C · Wind: Strong, NE, /,
  )
})

test('a new session left with nothing in it goes without a word, and is there again on Back', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await expect(cards(page)).toHaveCount(2)
  await startAtSession(page)
  // suggestions are only on offer: they are no change
  await openDetails(page, 'shared')
  await expect(page.getByText(/, not set yet/).last()).toBeVisible()
  await closeDetails(page)
  const title = (await page.getByRole('heading', { level: 1 }).textContent()) ?? ''
  await goTo(page, 'Settings')
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
  await expect(groups(page)).toBeVisible()
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(2)
  await expect(page.getByText('Session deleted.')).toHaveCount(0)
  // what was typed and taken out again counts as nothing
  await startSession(page)
  await fillPlace(page, 'North')
  await fillPlace(page, '')
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(2)
})

for (const [what, set] of [
  ['a place', (page: Page) => fillPlace(page, 'North range')],
  [
    'another date',
    async (page: Page) => {
      await openDetails(page)
      await page.getByRole('button', { name: /^Date: / }).click()
      await page.getByRole('button', { name: 'Previous month' }).click()
      await page.getByRole('button', { name: /^15 / }).click()
      await closeDetails(page)
    },
  ],
  [
    'a confirmed suggestion',
    async (page: Page) => {
      await groupAction(page, 'Show session')
      await page.getByRole('button', { name: /^Confirm Distance/ }).click()
    },
  ],
  [
    'a second group',
    async (page: Page) => {
      await groupAction(page, 'Add group')
      await expect(page.getByRole('heading', { name: 'Group 2', level: 1 })).toBeVisible()
    },
  ],
] as const)
  test(`a new session with ${what} stays`, async ({ page }) => {
    await start(page)
    await openOldFile(page, fixture)
    await startSession(page)
    await set(page)
    await goTo(page, 'Sessions')
    // a removal comes after the list is there, and reaches the store after that
    await page.waitForTimeout(500)
    await expect(page.getByRole('banner').getByRole('button', { name: /^(Saved|Changed)/ })).toBeVisible()
    await expect(cards(page)).toHaveCount(3)
    await page.reload()
    await expect(cards(page)).toHaveCount(3)
  })

test('an empty session of a file stays: nobody knows who set its date', async ({ page }) => {
  await start(page)
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Open file')
  const sessions = [{ id: 'a', date: '2026-11-14', groups: [] }]
  const buffer = Buffer.from(JSON.stringify({ format: 'shotbook', version: 4, sessions }))
  await (await chooser).setFiles({ name: 'x.shotbook.json', mimeType: 'application/json', buffer })
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(groups(page)).toBeVisible()
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(1)
})

test('Undo brings back the only group of a new session that was left at once', async ({ page }) => {
  await start(page)
  await startSession(page)
  await groupAction(page, 'Delete group')
  await page.getByRole('dialog', { name: 'Delete this group?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(groups(page)).toBeVisible()
  await goTo(page, 'Sessions')
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(page.getByRole('link', { name: /1 group/ })).toBeVisible()
})

test('Back to a blank session keeps the Undo of a session just deleted', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  const before = JSON.parse(await saveFile(page)).sessions
  await startAtSession(page)
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(2)
  await sessionAction(page, '14 November 2026, Club range', 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(cards(page)).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Session not found', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Undo delete' }).click()
  // the list shows that it worked
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeFocused()
  await expect(cards(page)).toHaveCount(2)
  expect(JSON.parse(await saveFile(page)).sessions).toEqual(before)
})

test('Undo delete at the address of the deleted session shows that session again', async ({ page }) => {
  await openNovember(page)
  await goTo(page, 'Sessions')
  await sessionAction(page, '14 November 2026, Club range', 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(cards(page)).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Session not found', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(groups(page)).toBeVisible()
  await page.waitForTimeout(500)
  await expect(page).toHaveURL(/#\/sessions\/[^/]+$/)
})

/** Holds the screen of a group back until the function it gives is called, from before the app loads it ahead. A small file of the same name goes through, as the start needs it. */
async function holdScreen(page: Page): Promise<() => void> {
  const { promise, resolve } = Promise.withResolvers<undefined>()
  await page.route(/assets\/sessions\._sessionId\.groups\._groupId-/, async (route) => {
    const response = await route.fetch()
    if ((await response.body()).length > 10_000) await promise
    await route.fulfill({ response })
  })
  return () => resolve(undefined)
}

test.describe('while the screen of the group loads slowly', () => {
  // a service worker would answer for it
  test.use({ serviceWorkers: 'block' })

  test('a second tap on Start without a photo makes no second one', async ({ page }) => {
    const goOn = await holdScreen(page)
    await start(page)
    await openOldFile(page, fixture)
    await startSession(page)
    await startSession(page)
    goOn()
    await groupAction(page, 'Add group')
    await goTo(page, 'Sessions')
    await expect(cards(page)).toHaveCount(3)
  })

  for (const back of ['Back', 'a tap on Sessions'])
    test(`Start without a photo works again after ${back} took the first one back`, async ({ page }) => {
      const goOn = await holdScreen(page)
      await start(page)
      await openOldFile(page, fixture)
      await startSession(page)
      await expect(page).toHaveURL(/\/groups\/[^/]+$/)
      if (back === 'Back') await page.goBack()
      else await goTo(page, 'Sessions')
      await expect(page).toHaveURL(/#\/sessions$/)
      await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
      await startSession(page)
      await expect(page).toHaveURL(/\/groups\/[^/]+$/)
      goOn()
      await expect(firstGroup(page)).toBeVisible()
    })
})

test('a double tap makes one session, and a blank one of another file stays out of the file opened now', async ({
  page,
}) => {
  await start(page)
  await page.getByRole('button', { name: 'Start without a photo' }).dblclick()
  await expect(firstGroup(page)).toBeVisible()
  await goTo(page, 'Sessions')
  await expect(page.getByText('Photo of a target')).toBeVisible()
  await openOldFile(page, fixture)
  await expect(cards(page)).toHaveCount(2)
  await page.goBack()
  await expect(page).toHaveURL(/#\/sessions$/)
  await expect(cards(page)).toHaveCount(2)
})

test('a new session is still there on the way to a photo for it', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await startSession(page)
  await expect(firstGroup(page)).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('no photo') })
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  // left from there with nothing in it, it goes too
  await goTo(page, 'Sessions')
  await expect(cards(page)).toHaveCount(2)
})

test('a tap adds a note to the session, another takes it out, and the next session offers it first', async ({
  page,
}) => {
  await start(page)
  await startSession(page)
  const notes = page.getByRole('textbox', { name: 'Session note', exact: true })
  const picks = page.getByRole('group', { name: 'Add or remove a note' })
  await openDetails(page, 'note')
  await notes.fill('Gusts at the berm')
  await picks.getByText('New scope', { exact: true }).click()
  await expect(notes).toHaveValue('Gusts at the berm; New scope')
  await picks.getByText('Barrel cleaned', { exact: true }).click()
  // by keys as well
  await picks.getByRole('checkbox', { name: 'Barrel cleaned' }).press('Space')
  await expect(notes).toHaveValue('Gusts at the berm; New scope')
  await expectAxe(page)
  await closeDetails(page)

  await goTo(page, 'Sessions')
  await startSession(page)
  await openDetails(page, 'note')
  await expect(notes).toHaveValue('')
  await expect(picks.locator('label').first()).toHaveText('Gusts at the berm')
  await expect(picks.getByRole('checkbox', { checked: true })).toHaveCount(0)
})

/** Shows a session with six groups and a long note, a word of it as wide as the screen. */
async function openGroups(page: Page, info: TestInfo, names: readonly string[], notes = ''): Promise<void> {
  const shots = [1, 2, 3, 4, 5].map((n) => ({ x: 0.004 * Math.cos(n * 2.4), y: 0.003 * Math.sin(n * 2.4) }))
  const all = names.map((name, i) => ({
    id: `g${i + 1}`,
    name,
    faceId: 'issf-50m-rifle',
    cartridgeId: '22-long-rifle',
    distance: 50,
    aim: { x: 0, y: 0 },
    shots,
  }))
  const path = info.outputPath('notes.shotbook.json')
  const session = { id: 's', date: '2026-11-14', place: 'Club range', notes, groups: all }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions: [session] }))
  await start(page)
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByRole('link', { name: /^Group 1/ }).first()).toBeVisible()
}

const numbered = (count: number) => Array.from({ length: count }, (_, i) => `Group ${i + 1}`)
const longNotes = `New scope; Barrel cleaned before the first group; ${'x'.repeat(60)}\nWind from the left later`
const openLongNotes = (page: Page, info: TestInfo) => openGroups(page, info, numbered(6), longNotes)

test('whatever way leads to a group, the strip or the list of the groups has it in view', async ({ page }, info) => {
  await openGroups(page, info, numbered(20))
  const nav = page.getByRole('navigation', { name: 'Groups' })
  const expectShown = async (name: string) => {
    const now = nav.getByRole('link', { name, exact: false }).and(page.locator('[aria-current]'))
    await expect(now).toBeInViewport({ ratio: 1 })
  }
  await page
    .getByRole('link', { name: /^Group 1\b/ })
    .first()
    .click()
  await expectShown('Group 1')
  await nav.getByRole('link', { name: 'Group 20' }).click()
  await expectShown('Group 20')
  await page.goBack()
  await expectShown('Group 1')
  await page.goForward()
  await expectShown('Group 20')
  await page.goto(page.url().replace(/g20$/, 'g12'))
  await expectShown('Group 12')
  await groupAction(page, 'Add group')
  await expectShown('Group 21')
  await page.goto(page.url().replace(/groups\/.*/, 'groups/g1'))
  await expectShown('Group 1')
  await page.getByRole('button', { name: 'Next target' }).click()
  await readQuestion(page)
  await pickPhoto(page, await facePhoto())
  await searched(page)
  await addMarked(page)
  await expectShown('Group 22')
})

test('with several groups a phone shows as much of the target at first as with one', async ({ page }, info) => {
  test.skip(!isPhone(page), 'a phone')
  await openGroups(page, info, numbered(6))
  await page
    .getByRole('link', { name: /^Group 1\b/ })
    .first()
    .click()
  const target = page.getByRole('group', { name: /^Target/ })
  for (const [width, height, least] of [
    [320, 568, 62],
    [360, 640, 153],
    [390, 664, 177],
    [390, 844, 264],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => window.scrollTo(0, 0))
    const room = async () => {
      const [drawn, bar] = [await target.boundingBox(), await page.getByRole('navigation').last().boundingBox()]
      return Math.min((drawn?.y ?? 0) + (drawn?.height ?? 0), bar?.y ?? 0) - (drawn?.y ?? 0)
    }
    await expect.poll(room, { message: `${width} x ${height}` }).toBeGreaterThanOrEqual(least)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  }
  await groupAction(page, 'Rename session')
  await page
    .getByRole('dialog')
    .getByRole('textbox', { name: 'Name' })
    .fill('The long evening with new loads '.repeat(4))
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('heading', { name: /evening.* Group 1$/, level: 1 })).toBeVisible()
  expect(await sideways(page)).toBeLessThanOrEqual(0)
  await expectAxe(page)
})

/** How many px of `words` do not show. */
const cut = (words: Locator) =>
  words.evaluate((e) => Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight))

test('on a phone the title is whole with large text, and a long name of the group on the screen takes no room from the target', async ({
  page,
}, info) => {
  test.skip(!isPhone(page), 'a phone')
  const long = 'Handloads with the heavier bullet, warm barrel'
  await openGroups(page, info, ['Group 1', long, 'Handloads with the heavier bullet, cold barrel'])
  await page.setViewportSize({ width: 320, height: 568 })
  const now = page.getByRole('navigation', { name: 'Groups' }).locator('[aria-current]')
  const targetTop = async (name: string) => {
    await page.getByRole('link', { name }).first().click()
    await expect(now).toContainText(name)
    await page.evaluate(() => window.scrollTo(0, 0))
    return (await page.locator('.group-left').boundingBox())?.y ?? Number.NaN
  }
  const top = await targetTop('Group 1')
  expect((await targetTop(long)) - top).toBeLessThanOrEqual(12)
  expect(await sideways(page)).toBeLessThanOrEqual(0)
  await doubleText(page)
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await cut(page.getByRole('heading', { level: 1 }))).toBeLessThanOrEqual(1)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  }
})

test('a long name without a blank stays out of the numbers beside it', async ({ page }, info) => {
  test.skip(isPhone(page), 'the table')
  const long = 'Handloads'.repeat(8)
  await openGroups(page, info, ['Group 1', long])
  await page.setViewportSize({ width: 768, height: 1024 })
  const link = page.getByRole('region', { name: 'Groups' }).getByRole('link', { name: long })
  const over = () =>
    link.evaluate((a) => {
      const range = document.createRange()
      range.selectNodeContents(a)
      const next = a.closest('td, th')?.nextElementSibling
      return next ? range.getBoundingClientRect().right - next.getBoundingClientRect().left : Number.NaN
    })
  await expect.poll(over).toBeLessThanOrEqual(0)
  // in lines of words, not letter by letter
  expect((await link.boundingBox())?.width).toBeGreaterThan(90)
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

test('on a phone a long note leaves the first group in view, and its row opens it', async ({ page }, info) => {
  test.skip(!isPhone(page), 'a phone')
  await openLongNotes(page, info)
  const row = page.getByRole('button', { name: /^Session note New scope/ })
  for (const [width, height] of [
    [320, 700],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    const group = await page.getByRole('link', { name: /^Group 1 .*5\sshots/ }).boundingBox()
    const bar = await page.locator('.action-bar').boundingBox()
    expect((group?.y ?? 0) + (group?.height ?? 0), `${width} px`).toBeLessThanOrEqual(bar?.y ?? 0)
    // the label and two lines, not more
    const { height: high = 0 } = (await row.boundingBox()) ?? {}
    expect(high).toBeGreaterThanOrEqual(44)
    expect(high).toBeLessThan(70)
    expect(await sideways(page)).toBeLessThanOrEqual(0)
  }
  await row.click()
  const sheet = page.getByRole('dialog', { name: 'Session note' })
  await expect(sheet.getByText('Session note', { exact: true })).toHaveCount(1)
  // more would fill the sheet
  await expect(sheet.getByRole('checkbox', { includeHidden: false })).toHaveCount(4)
  await page.keyboard.press('Escape')
  await expect(sheet).toHaveCount(0)
  await expect(row).toBeFocused()
})

test('on a computer all six groups and the note are in view, and a list beside the target leads from group to group', async ({
  page,
}, info) => {
  test.skip(isPhone(page), 'a computer')
  await openLongNotes(page, info)
  await page.setViewportSize({ width: 1280, height: 800 })
  const list = page.getByRole('navigation', { name: 'Groups' })
  const table = page.getByRole('region', { name: 'Groups' })
  for (const n of [1, 6]) await expect(table.getByRole('link', { name: `Group ${n}` })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: /^Session note New scope/ })).toBeInViewport({ ratio: 1 })
  await table.getByRole('link', { name: 'Group 6' }).click()
  const target = page.getByRole('group', { name: /^Target/ })
  await expect(target).toBeInViewport({ ratio: 1 })
  const now = list.getByRole('link', { name: 'Group 6' })
  await expect(now).toHaveAttribute('aria-current', 'page')
  const [side, drawn] = [await now.boundingBox(), await target.boundingBox()]
  expect((side?.x ?? 0) + (side?.width ?? 0)).toBeLessThan(drawn?.x ?? 0)
  await expectAxe(page)
  await list.getByRole('link', { name: 'All' }).click()
  await expect(table).toBeVisible()
})

test('on a phone a strip leads from group to group, with the one on the screen in view; a single group has none', async ({
  page,
}, info) => {
  test.skip(!isPhone(page), 'a phone')
  await openLongNotes(page, info)
  const strip = page.getByRole('navigation', { name: 'Groups' })
  await page.getByRole('link', { name: /^Group 6/ }).click()
  await expect(page.getByRole('heading', { name: 'Group 6', level: 1 })).toBeFocused()
  await expect(strip.getByRole('link', { name: 'Group 6' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('group', { name: /^Target/ })).toBeInViewport({ ratio: 1 })
  await strip.getByRole('link', { name: 'All' }).click()
  await expect(groups(page)).toBeVisible()

  await goTo(page, 'Sessions')
  await startSession(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(strip).toHaveCount(0)
  // the way to the actions of the session
  await groupAction(page, 'Show session')
  await expect(groups(page)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Actions: / }).first()).toBeVisible()
  await fillPlace(page, 'North range')
  await goTo(page, 'Sessions')
  // a card with one group opens it
  await page.getByRole('link', { name: /1 group/ }).click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await groupAction(page, 'Rename session')
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill('Club final')
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('heading', { name: 'Club final Group 1', level: 1 })).toBeVisible()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Club final' })).toHaveCount(0)
  await groupAction(page, 'Add group')
  await expect(strip.getByRole('link', { name: 'Group 2' })).toHaveAttribute('aria-current', 'page')
})

test('a new group is offered the distance of the session, also after one with its own, and the cartridge shot last', async ({
  page,
}) => {
  await openNovember(page)
  const row = page.getByRole('button', { name: /^For all groups/ })
  const setup = page.getByRole('group', { name: 'Setup' })
  const pick = async (distance: string) => {
    await page.getByRole('button', { name: /^Distance/ }).click()
    await readQuestion(page)
    await page.getByRole('button', { name: distance, exact: true }).click()
  }
  await openDetails(page, 'shared')
  await pick('300 m')
  await closeDetails(page)
  await addGroup(page)
  await openSetup(page)
  await expect(setup.getByRole('button', { name: /^Distance/ })).toHaveText(/300 m.*not set yet/)
  await pick('50 m')
  await expect(setup.getByRole('button', { name: /^Distance/ })).toHaveText('Distance 50 m, this target only')
  await closeSetup(page)
  await page.getByRole('navigation', { name: 'Groups' }).getByRole('link', { name: 'All' }).click()
  // the cartridge of the new one is only suggested, so not all have it
  await expect(row).toHaveText(/^For all groups 300\sm/)
  await addGroup(page)
  await openSetup(page)
  await expect(setup.getByRole('button', { name: /^Cartridge/ })).toHaveText(/^Cartridge 308 Win\. /)
  await expect(setup.getByRole('button', { name: /^Distance/ })).toHaveText(/^Distance 300 m .*not set yet/)
  await expect(setup.getByRole('button', { name: /^Discipline/ })).toHaveText(/Choose/)

  // what this target is given is offered once to the others, but not to the one with a distance of its own
  await pick('300 m')
  await readQuestion(page)
  await expect(page.getByRole('button', { name: /^Also for/ })).toHaveCount(0)
  await pick('100 m')
  await closeSetup(page)
  await page.getByRole('button', { name: /^Also for 3 other groups: 100\sm$/ }).click()
  await expect(page.getByRole('button', { name: /^Also for/ })).toHaveCount(0)
  await goToGroup(page, 'Group 1')
  await expect(setupRow(page)).toHaveText(/100\sm/)
  await goToGroup(page, 'Group 4')
  await expect(setupRow(page)).toHaveText(/50\sm/)
})

test('turning a tablet while a note is typed leaves its sheet open, and the next letters go into it', async ({
  page,
}, info) => {
  test.skip(isPhone(page), 'a tablet')
  await openLongNotes(page, info)
  await page.setViewportSize({ width: 834, height: 1194 })
  await page.getByRole('button', { name: /^Session note New scope/ }).click()
  const notes = page.getByRole('textbox', { name: 'Session note', exact: true })
  await notes.fill('Wind ')
  await page.setViewportSize({ width: 1194, height: 834 })
  await page.keyboard.type('left')
  await expect(notes).toHaveValue('Wind left')
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Session note Wind left' })).toBeVisible()
})

test('the row of the note shows words only: blanks count as none, and empty lines before them are left out', async ({
  page,
}, info) => {
  test.skip(!isPhone(page), 'a phone')
  await openLongNotes(page, info)
  const row = page.getByRole('button', { name: /^Session note / })
  const type = async (text: string) => {
    await row.click()
    await page.getByRole('dialog').getByRole('textbox', { name: 'Session note' }).fill(text)
    await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  }
  await type('  \n ')
  await expect(row).toHaveText(/Add a note$/)
  await type('\n\nNew scope')
  expect(await row.locator('span').last().textContent()).toBe('New scope')
})

test('a long own note fits a small phone', async ({ page }) => {
  test.skip(!isPhone(page), 'a phone')
  const long = 'Swapped the big heavy muzzle brake today'
  await start(page)
  await startSession(page)
  await openDetails(page, 'note')
  await page.getByRole('textbox', { name: 'Session note', exact: true }).fill(long)
  await closeDetails(page)
  await goTo(page, 'Sessions')
  await startSession(page)
  await openDetails(page, 'note')
  const pick = page.getByRole('group', { name: 'Add or remove a note' }).getByText(long)
  await expect(pick).toBeVisible()
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 568 })
    const box = await pick.boundingBox()
    expect((box?.x ?? 0) + (box?.width ?? 999), `${width} px`).toBeLessThanOrEqual(width)
  }
})
