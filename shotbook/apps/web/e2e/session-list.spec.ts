/** The list of sessions: empty on the first start, and with a search and months once it is long. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { fileAction, fillPlace, goTo, readQuestion, saveFile, sessionAction, start, startSession } from './app.ts'

/** The cards that show: those a search did not find are only hidden. */
const cards = (page: Page) => page.locator('main li a[href^="#/sessions/"]').filter({ visible: true })
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search sessions' })
const cardButtons = (page: Page) => page.getByRole('main').getByRole('listitem').first().getByRole('button')
const saveButton = (page: Page) => page.getByRole('button', { name: 'Save file' })

const shots = (size: number) => [0, size].map((x) => ({ x, y: 0 }))

/** `n` sessions, two a month from December 2026 back; the first one shot with a cartridge, the second one with a note and a long place. */
const sessions = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `s${i}`,
    date: `2026-${String(12 - Math.floor(i / 2)).padStart(2, '0')}-${i % 2 === 0 ? '20' : '06'}`,
    place: i === 1 ? 'The long distance range behind the old quarry in the north' : `Range ${i}`,
    ...(i === 1 && { notes: 'Gusts at the berm' }),
    groups: [
      {
        id: 'g',
        name: 'Group 1',
        aim: { x: 0, y: 0 },
        distance: 100,
        ...(i === 0 && { cartridgeId: '308-win' }),
        shots: shots(0.0121),
      },
    ],
  }))

async function openSessions(page: Page, n: number): Promise<void> {
  await start(page)
  await openList(page, sessions(n))
}

async function openList(page: Page, list: readonly object[]): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Open file')
  const buffer = Buffer.from(JSON.stringify({ format: 'shotbook', version: 2, sessions: list }))
  await (await chooser).setFiles({ name: 'x.shotbook.json', mimeType: 'application/json', buffer })
  await expect(cards(page)).toHaveCount(list.length)
}

test('the first start says what the app does, with nothing that cannot be used', async ({ page }) => {
  await start(page)
  const main = page.getByRole('main')
  await expect(main).toContainText('Shotbook marks the holes. Add any it misses.')
  await expect(main.getByRole('button', { name: 'Choose photo' })).toBeInViewport({ ratio: 1 })
  await expect(main.getByRole('button', { name: 'Start without a photo' })).toBeInViewport({ ratio: 1 })
  await expect(main.getByRole('button', { name: 'Open file' })).toBeInViewport({ ratio: 1 })
  await expect(saveButton(page)).toHaveCount(0)
  await expect(main.locator('button:disabled')).toHaveCount(0)
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
})

test('seven sessions have no search and no months', async ({ page }) => {
  await openSessions(page, 7)
  expect(JSON.parse(await saveFile(page)).sessions).toHaveLength(7)
  await expect(search(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(0)
})

test('the way to the results shows from the first session with a discipline, above the search', async ({ page }) => {
  await openSessions(page, 1)
  const results = page.getByRole('link', { name: /^Results/ })
  await expect(results).toHaveCount(0)
  const air = 'issf-10m-air-rifle'
  const group = { id: 'g', name: '', aim: { x: 0, y: 0 }, distance: 10, faceId: air, disciplineId: air }
  const scored = { id: 'scored', date: '2026-12-24', groups: [{ ...group, shots: shots(0.001) }] }
  await openList(page, [...sessions(8), scored])
  const [above, below] = [await results.boundingBox(), await search(page).boundingBox()]
  expect(above?.y).toBeLessThan(below?.y ?? 0)
})

test('on a phone the other actions are in a menu, and the first session is near the top', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'there they are buttons in one row')
  // two would have results, with the way to them above the list
  await openSessions(page, 1)
  // Back closes a sheet only where the app has a screen before it
  await goTo(page, 'Settings')
  await goTo(page, 'Sessions')
  await expect(saveButton(page)).toHaveCount(0)
  expect((await cards(page).first().boundingBox())?.y).toBeLessThan(160)
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: 'Actions: Sessions' }).click()
  const sheet = page.getByRole('dialog', { name: 'Sessions' })
  await expect(sheet.locator('.mantine-Stack-root').getByRole('button')).toHaveText([
    'Start without a photo',
    'Open file',
    'Save file',
    'Save shots as CSV',
    'Print',
  ])
  // once it has faded in
  await readQuestion(page)
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(scan.violations).toEqual([])
  await page.goBack()
  await expect(sheet).toBeHidden()

  // unsaved work leads to the file from the top of every screen
  const download = page.waitForEvent('download')
  await startSession(page)
  await goTo(page, 'Sessions')
  await page.getByRole('banner').getByRole('button').first().click()
  await page.getByRole('button', { name: 'Save to a file' }).click()
  await download
})

test('eight sessions stand under their months, and a search finds place, date, cartridge and note', async ({
  page,
}) => {
  await openSessions(page, 8)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'December 2026',
    'November 2026',
    'October 2026',
    'September 2026',
  ])
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
  for (const [query, ids] of [
    ['quarry', ['s1']],
    ['november', ['s2', 's3']],
    ['20.12.2026', ['s0']],
    ['berm', ['s1']],
    ['308 win', ['s0']],
  ] as const) {
    await search(page).fill(query)
    await expect(cards(page), query).toHaveCount(ids.length)
    const links = await cards(page).evaluateAll((all) => all.map((a) => a.getAttribute('href')?.split('/')[2]))
    expect(links, query).toEqual(ids)
  }
  // said by a screen reader too
  const found = page.getByRole('main').getByRole('status').filter({ hasText: /\S/ })
  await search(page).fill('november')
  await expect(found).toHaveText('2 of 8 sessions')
  await search(page).fill('nowhere')
  await expect(found).toHaveText('Nothing found')
  await search(page).fill('')
  await expect(cards(page)).toHaveCount(8)
})

test('an old search hides no list: neither that of another file nor one that grows to eight again', async ({
  page,
}) => {
  await openSessions(page, 9)
  await search(page).fill('Range 4')
  await expect(cards(page)).toHaveCount(1)
  // all shown: `openList` counts them
  await openList(
    page,
    sessions(12).map((s) => ({ ...s, id: `other-${s.id}`, place: 'Elsewhere' })),
  )
  await expect(search(page)).toHaveValue('')

  await openList(page, sessions(8))
  await search(page).fill('Range 4')
  await expect(cards(page)).toHaveCount(1)
  // a file with the same sessions, such as an older copy
  await openList(page, sessions(8))
  await expect(search(page)).toHaveValue('')
  await search(page).fill('Range 4')
  await expect(cards(page)).toHaveCount(1)
  await sessionAction(page, '20 October 2026, Range 4', 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(cards(page)).toHaveCount(7)
  await expect(search(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(cards(page)).toHaveCount(8)
  await expect(search(page)).toHaveValue('')
})

test('a session that comes in while a search is typed is shown', async ({ page }) => {
  await openSessions(page, 10)
  await sessionAction(page, '6 November 2026, Range 3', 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(cards(page)).toHaveCount(9)
  await search(page).fill('Range 4')
  await expect(cards(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(cards(page)).toHaveCount(10)
  await expect(search(page)).toHaveValue('')
  // the copy of one that is found is found too
  await search(page).fill('Range 4')
  await expect(cards(page)).toHaveCount(1)
  await sessionAction(page, '20 October 2026, Range 4', 'Duplicate')
  await expect(cards(page)).toHaveCount(2)
})

test('a letter in the search draws no card again', async ({ page }) => {
  // each card writes its date when it is drawn
  await page.addInitScript(() => {
    const { prototype } = Intl.DateTimeFormat
    const format = Object.getOwnPropertyDescriptor(prototype, 'format') ?? {}
    Reflect.set(window, 'drawn', 0)
    Object.defineProperty(prototype, 'format', {
      ...format,
      get() {
        Reflect.set(window, 'drawn', Number(Reflect.get(window, 'drawn')) + 1)
        return format.get?.call(this)
      },
    })
  })
  await openSessions(page, 9)
  await expect(cardButtons(page).filter({ visible: true }).first()).toBeVisible()
  const counted = page.getByRole('status').filter({ hasText: 'of 9 sessions' })
  await search(page).fill('r')
  await expect(counted).toHaveText('9 of 9 sessions')
  const drawn = () => page.evaluate(() => Number(Reflect.get(window, 'drawn')))
  const before = await drawn()
  expect(before).toBeGreaterThanOrEqual(9)
  for (const query of ['range', 'range 4', 'november', '']) {
    await search(page).fill(query)
    await expect(cards(page)).toHaveCount({ 'range 4': 1, november: 2 }[query] ?? 9)
  }
  expect(await drawn()).toBe(before)
})

test('at 320 px a long place wraps, and the best group stays on the right', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  await openSessions(page, 2)
  const card = cards(page).nth(1)
  const place = card.getByText(/behind the old quarry in the north\s· 100\sm/)
  expect(await place.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
  const [title, size] = [card.getByText('6 December 2026'), card.getByText(/^12\.10\smm$/)]
  const [left, right] = [await title.boundingBox(), await size.boundingBox()]
  expect(right?.x).toBeGreaterThanOrEqual((left?.x ?? 0) + (left?.width ?? 0))
  expect(right?.y).toBe(left?.y)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

/** Holds the late parts back until the function it gives is called. */
async function holdParts(page: Page): Promise<() => void> {
  const { promise, resolve } = Promise.withResolvers<undefined>()
  for (const part of [/assets\/list-actions-/, /assets\/session-search-/])
    await page.route(part, async (route) => {
      await promise
      await route.continue()
    })
  return () => resolve(undefined)
}

test.describe('while the late parts of the list load, or do not', () => {
  // a service worker would answer for them
  test.use({ serviceWorkers: 'block' })

  test('without the actions the list says so once, still opens a session and saves the file', async ({ page }) => {
    await page.route('**/assets/list-actions-*.js', (route) => route.abort())
    await openSessions(page, 2)
    const notice = page.getByRole('alert').filter({ hasText: 'The buttons on the sessions could not be loaded' })
    await expect(notice).toHaveCount(1)
    // on a phone in place of the menu
    await expect(saveButton(page)).toBeVisible()
    expect(JSON.parse(await saveFile(page)).sessions).toHaveLength(2)
    await cards(page).first().click()
    await expect(page).toHaveURL(/#\/sessions\/s0/)
    await goTo(page, 'Sessions')
    await expect(notice).toHaveCount(1)
    await expect(notice).toContainText('Your sessions are still on this device.')
  })

  test('without the actions and the file reader the list does not say that the sessions are kept, and asks before a reload', async ({
    page,
  }) => {
    await page.route(/assets\/(list-actions|file)-[^/]*\.js$/, (route) => route.abort())
    await start(page)
    await startSession(page)
    await fillPlace(page, 'North range')
    await goTo(page, 'Sessions')
    const notice = page.getByRole('alert').filter({ hasText: 'The buttons on the sessions could not be loaded' })
    await expect(notice).toBeVisible()
    await expect(notice).not.toContainText('still on this device')
    await notice.getByRole('button', { name: 'Reload the app' }).click()
    await page.getByRole('dialog', { name: 'Reload the sessions?' }).getByRole('button', { name: 'Cancel' }).click()
    await expect(cards(page)).toHaveCount(1)
  })

  test('without the search the list says so and shows every session', async ({ page }) => {
    await page.route('**/assets/session-search-*.js', (route) => route.abort())
    await openSessions(page, 8)
    await expect(page.getByRole('alert').filter({ hasText: 'The search could not be loaded' })).toHaveCount(1)
    await expect(search(page)).toHaveCount(0)
    await expect(cards(page)).toHaveCount(8)
  })

  test('nothing moves when they come', async ({ page }) => {
    const letThemCome = await holdParts(page)
    await openSessions(page, 8)
    const places = () =>
      page
        .locator('main :is(a, h1, h2, input)')
        .evaluateAll((all) => all.map((e) => JSON.stringify(e.getBoundingClientRect())))
    await expect(page.getByText('308 Win')).toBeVisible()
    const before = await places()
    expect(before.length).toBeGreaterThan(12)
    await expect(cardButtons(page)).toHaveCount(0)
    letThemCome()
    await expect(cardButtons(page).filter({ visible: true }).first()).toBeVisible()
    expect(await places()).toEqual(before)
  })

  test('a search that comes late and hides the card with the focus moves it to the field', async ({ page }) => {
    const letThemCome = await holdParts(page)
    await openSessions(page, 8)
    await search(page).fill('quarry')
    await cards(page).first().focus()
    letThemCome()
    await expect(cards(page)).toHaveCount(1)
    await expect(search(page)).toBeFocused()
  })

  test('what was typed and tapped before they come counts', async ({ page }, info) => {
    const letThemCome = await holdParts(page)
    await openSessions(page, 8)
    await search(page).fill('quarry')
    const phone = info.project.name !== 'desktop'
    if (phone) await page.getByRole('button', { name: 'Actions: Sessions' }).click()
    await expect(cards(page)).toHaveCount(8)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    letThemCome()
    await expect(cards(page)).toHaveCount(1)
    if (phone) await expect(page.getByRole('dialog', { name: 'Sessions' })).toBeVisible()
  })
})

test('turning a phone leaves the open actions of a session open', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 768, 'a phone')
  await openSessions(page, 2)
  await page.getByRole('button', { name: /^Actions: .*Range 0/ }).click()
  const duplicate = page.getByRole('dialog').getByRole('button', { name: 'Duplicate' })
  await expect(duplicate).toBeVisible()
  await page.setViewportSize({ width: 844, height: 390 })
  // the button of a wide screen, behind the sheet
  await expect(page.locator('main').getByText('Compare', { exact: true }).first()).toBeAttached()
  await expect(duplicate).toBeVisible()
})
