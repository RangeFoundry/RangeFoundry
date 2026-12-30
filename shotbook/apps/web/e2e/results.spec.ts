/** The results over time: from the statistics to a discipline, what its sessions say together, and the table of the chart. */
import { expect, type Page, test } from '@playwright/test'
import { fileAction, goTo, start } from './app.ts'
import { fingersOf } from './fingers.ts'
import { expectAxe } from './photo-screen.ts'

/** A session of 40 shots on the two faces of a discipline, `off` of them on each face far from the centre. */
const session = (month: number, off: number) => ({
  id: `s${month}`,
  date: `2026-${String(month).padStart(2, '0')}-06`,
  disciplineId: 'dsb-25m-grosskaliber-38',
  groups: ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol'].map((faceId) => ({
    id: faceId,
    name: faceId,
    faceId,
    disciplineId: 'dsb-25m-grosskaliber-38',
    cartridgeId: '38-special',
    distance: 25,
    aim: { x: 0, y: 0 },
    shots: Array.from({ length: 20 }, (_, i) => ({ x: i < off ? 0.12 : 0, y: 0 })),
  })),
})

async function open(page: Page, sessions: readonly object[], more: object = { version: 5 }): Promise<void> {
  await start(page)
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Open file')
  const buffer = Buffer.from(JSON.stringify({ format: 'shotbook', ...more, sessions }))
  await (await chooser).setFiles({ name: 'x.shotbook.json', mimeType: 'application/json', buffer })
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(sessions.length)
}

test('ten sessions of a discipline say that they went up, with a table of the chart', async ({ page }) => {
  // so that some periods have fewer of them, whenever this runs
  await page.clock.setFixedTime('2026-12-01T12:00')
  await open(
    page,
    Array.from({ length: 10 }, (_, i) => session(i + 1, i < 5 ? 10 + (i % 2) : i % 2)),
  )
  await goTo(page, 'Statistics')
  await expect(page.getByRole('list', { name: 'Disciplines' })).toContainText('394 of 400')
  await expectAxe(page, 'statistics')
  await page.getByRole('link', { name: 'Großkaliberpistole .38' }).click()

  const main = page.getByRole('main')
  await expect(main).toContainText('Higher than before.')
  await expect(main.getByRole('img', { name: 'Points of 10 sessions' })).toBeVisible()
  await expect(main).toContainText('Best: 400 of 400')

  await expect(main.getByRole('heading', { name: 'Where the hits lie' })).toBeVisible()
  // one target at a time
  const faces = main.getByRole('combobox', { name: 'Target', exact: true })
  await expect(faces.locator('option')).toHaveCount(2)
  await expect(main.getByRole('group', { name: /^25m .*Target/ })).toHaveCount(1)
  await faces.selectOption({ index: 1 })
  await expect(main.getByRole('group', { name: /^25m Rapid-Fire/ })).toBeVisible()
  await expect(main).toContainText('10 sessions · 200 shots')

  // the newest is picked, a tap picks the nearest, and the arrows go on from there
  const picker = main.getByRole('slider', { name: 'Session in the chart' })
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 October 2026: \d+ of 400$/)
  const chart = main.getByRole('img', { name: 'Points of 10 sessions' })
  const { width = 0, height = 0 } = (await chart.boundingBox()) ?? {}
  await chart.click({ position: { x: width * 0.15, y: height / 2 } })
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 January 2026: /)
  await expect(main.getByRole('link', { name: '6 January 2026' })).toHaveCount(2)
  await page.keyboard.press('ArrowRight')
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 February 2026: /)
  await expect(main.getByRole('link', { name: '6 February 2026' })).toHaveCount(2)

  const table = main.getByRole('region', { name: 'Sessions', exact: true })
  await expect(table.getByRole('row')).toHaveCount(10)
  await expect(table.getByRole('row').nth(1)).toContainText('400 of 400')
  await expectAxe(page, 'results of a discipline')

  // at double text size a table scrolls in itself, not the page
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

  await table.getByRole('link').first().click()
  await expect(main.getByRole('table', { name: 'Shot with' }).getByRole('link')).toHaveText(['38 Special'])
  await main.getByRole('link', { name: 'Großkaliberpistole .38' }).click()
  await expect(page.getByRole('heading', { name: 'Großkaliberpistole .38', level: 1 })).toBeVisible()
  // everything, and the way back leads to the session, also with a filter and after a reload
  await expect(main).toContainText('10 sessions · 400 shots')
  await main.getByRole('combobox', { name: 'Period' }).selectOption('3 months')
  await expect(main).toContainText('2 sessions · 80 shots')
  await page.reload()
  await main.locator('.back-line').getByRole('link', { name: '6 October 2026' }).click()
  await expect(page.getByRole('heading', { name: '6 October 2026', level: 1 })).toBeVisible()
})

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10)

/** Ten shots without a discipline. */
const freeTarget = (weaponId: string, x: number) => ({
  id: weaponId,
  name: weaponId,
  faceId: 'issf-25m-precision-50m-pistol',
  distance: 25,
  weaponId,
  aim: { x: 0, y: 0 },
  shots: Array.from({ length: 10 }, (_, i) => ({ x, y: i / 1000 })),
})

/** The filter `name`: beside the others on a wide page, in a sheet on a phone. */
async function choose(page: Page, name: string, option: string | RegExp): Promise<void> {
  const select = page.getByRole('combobox', { name })
  const button = page.getByRole('button', { name: /^Filters/ })
  const isPhone = await button.isVisible()
  if (isPhone) await button.click()
  const value = await select.locator('option').filter({ hasText: option }).getAttribute('value')
  await select.selectOption(value)
  if (isPhone) await page.getByRole('button', { name: /^Show \d+ sessions?$/ }).click()
}

const hitsOf = (page: Page) =>
  page.locator('section').filter({ has: page.getByRole('heading', { name: /Where the hits lie$/ }) })

test('hits without a discipline stand on the page of their cartridge, narrowed as the statistics are', async ({
  page,
}) => {
  const sessions = [3, 5, 100].map((n) => ({
    id: `c${n}`,
    date: daysAgo(n),
    groups: [{ ...freeTarget('one', 0.01), cartridgeId: '9-mm-luger' }],
  }))
  await open(page, sessions, { version: 6, weapons: [{ id: 'one', name: 'Pistol' }] })
  await goTo(page, 'Statistics')
  await page.getByRole('combobox', { name: 'Period' }).selectOption('Week')
  const size = page.getByRole('list', { name: 'Without a discipline' })
  await expect(size).toContainText('2 sessions · 20 shots')
  await expect(hitsOf(page)).toHaveCount(0)
  await size.getByRole('link', { name: /^9 mm Luger/ }).click()
  await expect(page.getByRole('heading', { name: '9 mm Luger', level: 1 })).toBeVisible()
  await expect(hitsOf(page)).toContainText('2 sessions · 20 shots')
  await expectAxe(page, 'cartridge that was shot')
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled()
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  await expect(hitsOf(page).locator('visible=true')).toHaveCount(1)
  await expect(page.locator('.print-sheet').getByRole('group', { name: /^25m Precision/ })).toBeVisible()
})

const lugerTarget = (weaponId: string) => ({ ...freeTarget(weaponId, 0.01), cartridgeId: '9-mm-luger' })

test('hits that no row of a cartridge leads to stay on the statistics, also under a filter', async ({ page }) => {
  const { distance: _, ...without } = lugerTarget('two')
  const ladders = [3, 5].map((n) => ({ id: `l${n}`, date: daysAgo(n), test: 'ladder', groups: [lugerTarget('one')] }))
  const sessions = [...ladders, { id: 'w', date: daysAgo(4), groups: [without] }]
  const weapons = [
    { id: 'one', name: 'Old pistol' },
    { id: 'two', name: 'New pistol' },
  ]
  await open(page, sessions, { version: 6, weapons })
  await goTo(page, 'Statistics')
  await expect(page.getByRole('list', { name: 'Without a discipline' })).toHaveCount(0)
  await expect(hitsOf(page)).toContainText('2 sessions · 20 shots')
  await expect(hitsOf(page)).toContainText('1 group')
  await choose(page, 'Weapon', 'Old pistol (2)')
  await expect(hitsOf(page)).toContainText('2 sessions · 20 shots')
  await expect(hitsOf(page)).not.toContainText('1 group')
})

test('the page of a face has a result only where all of it was shot there, and says that a row counts more', async ({
  page,
}) => {
  const match = session(1, 0)
  // as many shots as the match has, half of them on another face
  const training = [
    { ...freeTarget('one', 0), id: 'a' },
    { ...freeTarget('one', 0), id: 'b' },
  ]
  await open(page, [{ ...match, groups: [...match.groups, ...training] }])
  const note = page.getByText('Each row counts the whole discipline, its other targets too.')
  await page.goto('./#/library/faces/issf-25m-precision-50m-pistol')
  await expect(page.getByRole('list', { name: 'Disciplines', exact: true })).toContainText('400 of 400')
  await expect(page.getByRole('list', { name: 'Sessions' })).toContainText('40 shots')
  await expect(page.getByRole('list', { name: 'Sessions' })).not.toContainText('of 400')
  await expect(note).toBeVisible()
  // an address with a period that there is none of
  await page.goto('./#/library/disciplines/dsb-25m-grosskaliber-38?period=bogus')
  await expect(page.getByRole('main')).toContainText('400 of 400')
})

test('hits without a discipline follow the weapon and the period of the page, which stays chosen', async ({ page }) => {
  const sessions = [3, 5, 100, 120].map((n, i) => ({
    id: `f${n}`,
    date: daysAgo(n),
    groups: [freeTarget('one', 0.01), ...(i < 2 ? [freeTarget('two', -0.03)] : [])],
  }))
  const weapons = [
    { id: 'one', name: 'Old pistol' },
    { id: 'two', name: 'New pistol' },
  ]
  await open(page, sessions, { version: 6, weapons })
  await goTo(page, 'Statistics')
  const hits = hitsOf(page)
  const period = page.getByRole('combobox', { name: 'Period' })
  await expect(period.locator('option')).toHaveText(['Week', '6 months', 'Last 12 months'])
  await expect(hits).toContainText('4 sessions · 60 shots')
  await expectAxe(page, 'hits without a discipline')
  await choose(page, 'Weapon', 'New pistol (2)')
  await expect(hits).toContainText('2 sessions · 20 shots')
  await choose(page, 'Weapon', 'Old pistol (4)')
  await period.selectOption('Week')
  await expect(hits).toContainText('2 sessions · 20 shots')

  // its page says what its row says
  await page.getByRole('list', { name: 'Weapons' }).getByRole('link', { name: 'Old pistol' }).click()
  await expect(period).toHaveValue('week')
  await expect(hits).toContainText('2 sessions · 20 shots')
  // from elsewhere it has everything, and the statistics keep their period
  await page.goto('./#/library/weapons/one')
  await expect(period).toHaveValue('all')
  await expect(hits).toContainText('4 sessions · 40 shots')
  await page.goto('./#/stats')
  await page.reload()
  await expect(period).toHaveValue('week')
})

test('the hits go month by month with the keys, and nothing plays with reduced motion', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the same on a wide page')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(
    page,
    Array.from({ length: 8 }, (_, i) => session(i + 1, i % 2 ? 0 : 10)),
  )
  await page.goto('./#/library/disciplines/dsb-25m-grosskaliber-38')
  const hits = hitsOf(page)
  await hits.getByText('By month').click()
  // 20 shots a month on this target: two make a step
  const slider = hits.getByRole('slider', { name: 'Step in the chart' })
  await expect(slider).toHaveAttribute('aria-valuetext', /^July and August 2026: 40\sshots\. Centre .* right\. CEP /)
  await expect(hits.getByRole('button', { name: 'Play' })).toHaveCount(0)
  const before = hits.locator('[data-trail] > g')
  await expect(before).toHaveCount(3)
  await slider.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuetext', /^May and June 2026: /)
  await expect(hits.locator('[aria-live]')).toHaveText(/^May and June 2026: /)
  await expect(before).toHaveCount(2)
  await expectAxe(page, 'hits by month')
})

const load = (id: string, primer: string) => ({ id, name: 'My load', kind: 'load', load: { primer } })

test('ammunition of one name is told apart in the filter: of all, of a weapon and on its own page', async ({
  page,
}) => {
  const sessions = [3, 5, 7, 9].map((n) => ({
    id: `f${n}`,
    date: daysAgo(n),
    groups: ['a', 'b'].map((id) => ({
      ...freeTarget('one', id === 'a' ? 0.01 : -0.03),
      id,
      ...((id === 'a' || n < 6) && { ammunitionId: id }),
    })),
  }))
  const weapons = [{ id: 'one', name: 'Old pistol' }]
  await open(page, sessions, { version: 8, weapons, ammunition: [load('a', 'First'), load('b', 'Second')] })
  await goTo(page, 'Statistics')
  const hits = hitsOf(page)
  for (const address of [undefined, './#/library/weapons/one']) {
    if (address) await page.goto(address)
    await expect(hits).toContainText('4 sessions · 80 shots')
    await choose(page, 'Ammunition', 'My load (Second) (2)')
    await expect(hits).toContainText('2 sessions · 20 shots')
  }
  await page.goto('./#/library/ammunition/a')
  await expect(hits).toContainText('4 sessions · 40 shots')
  await expect(page.getByRole('button', { name: /^Filters/ })).toBeHidden()
  await expect(page.getByRole('combobox', { name: 'Ammunition' })).toHaveCount(0)
})

test('one shot far off leaves the target large, also on paper, and shows when it is asked for', async ({ page }) => {
  const sessions = [3, 5].map((n) => ({ id: `f${n}`, date: daysAgo(n), groups: [freeTarget('one', 0.01)] }))
  sessions[0]?.groups[0]?.shots.push({ x: 1.8, y: 0 })
  await open(page, sessions)
  await goTo(page, 'Statistics')
  const hits = hitsOf(page)
  const target = hits.getByRole('group', { name: /^25m Precision/ })
  const widthOf = async () => Number((await target.getAttribute('viewBox'))?.split(' ')[2])
  await expect(hits).toContainText('2 sessions · 21 shots')
  // mm; the outer ring has 500
  expect(await widthOf()).toBeLessThan(500)
  const outside = hits.getByText('1 shot lies outside the view.')
  const all = hits.getByRole('button', { name: 'Show all shots' })
  await page.emulateMedia({ media: 'print' })
  await expect(outside).toBeVisible()
  await expect(all).toBeHidden()
  await page.emulateMedia({ media: null })
  await all.click()
  await expect(outside).toHaveCount(0)
  expect(await widthOf()).toBeGreaterThan(1800)
})

test('many sessions in one month say whether the centre moved, though they have no dots', async ({ page }) => {
  const sessions = Array.from({ length: 14 }, (_, i) => ({
    id: `m${i}`,
    date: daysAgo(1),
    groups: [freeTarget('one', 0.01), freeTarget('two', -0.03)],
  }))
  const weapons = [
    { id: 'one', name: 'Old pistol' },
    { id: 'two', name: 'New pistol' },
  ]
  await open(page, sessions, { version: 6, weapons })
  await goTo(page, 'Statistics')
  await expect(page.getByText('Several weapons: choose one')).toBeVisible()
  await choose(page, 'Weapon', 'Old pistol')
  await expect(page.getByText('Last 7 sessions')).toBeVisible()
})

test('who never enters a distance gets to the results and reads what is missing', async ({ page }) => {
  const sessions = [3, 5].map((n) => {
    const { distance: _, ...group } = freeTarget('one', 0.01)
    return { id: `d${n}`, date: daysAgo(n), groups: [group] }
  })
  await open(page, sessions, { version: 6 })
  await goTo(page, 'Statistics')
  await expect(page.getByText('Left out until their distance or target face is set: 2 groups')).toBeVisible()
})

test('a sum so far says so also in a discipline without a number of shots, in the overview and to a screen reader', async ({
  page,
}) => {
  const own = { disciplineId: 'bdmp-five-targets-kurzwaffen', cartridgeId: '9-mm-luger', distance: 25 }
  const face = { faceId: 'bdmp-nr8' }
  const target = (id: number, set: object) => ({
    ...session(1, 0).groups[0],
    faceId: undefined,
    id: `${id}`,
    ...own,
    ...set,
  })
  const groups = [target(1, face), target(2, face)]
  await open(
    page,
    [1, 2, 3].map((n) => ({ id: `s${n}`, date: `2026-0${n}-06`, groups: n < 3 ? groups : [...groups, target(3, {})] })),
  )
  await goTo(page, 'Statistics')
  await expect(page.getByRole('listitem').filter({ hasText: 'Five Targets' })).toContainText(
    'Sum so far from 2 of 3 targets',
  )
  await page.getByRole('link', { name: /Five Targets/ }).click()
  const picker = page.getByRole('slider', { name: 'Session in the chart' })
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 March 2026: .* · Sum so far from 2 of 3 targets$/)
})

test('a filter goes along to the page of a discipline and back, and a result of two weapons is of neither', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'desktop', 'its filters are in the row')
  // the last of twelve with another weapon on its second target
  const sessions = Array.from({ length: 12 }, (_, i) => {
    const { groups, ...of } = session(i + 1, i < 6 ? 10 + (i % 2) : i % 2)
    const weaponId = (j: number) => (i === 11 && j === 1 ? 'b' : 'a')
    return { ...of, date: daysAgo(100 - i), groups: groups.map((g, j) => ({ ...g, weaponId: weaponId(j) })) }
  })
  await open(page, sessions, { version: 6, weapons: ['a', 'b'].map((id) => ({ id, name: `Pistol ${id}` })) })
  await goTo(page, 'Statistics')
  const main = page.getByRole('main')
  await choose(page, 'Weapon', 'Pistol a (12)')
  const row = main.getByRole('list', { name: 'Disciplines' })
  await expect(row).toContainText('12 sessions')
  await expect(main).toContainText('Scores: only sessions shot with this weapon alone.')
  await expectAxe(page, 'statistics with a filter')
  await row.getByRole('link').click()

  await expect(page).toHaveURL(/weapon=a/)
  await expect(main).toContainText('12 sessions · 460 shots')
  const rows = main.getByRole('region', { name: 'Sessions', exact: true }).getByRole('row')
  await expect(rows).toHaveCount(12)
  await expect(rows.first()).toContainText('20 shots')
  await expect(main.getByRole('img', { name: 'Points of 11 sessions' })).toBeVisible()
  await expect(main).toContainText('Whether you are getting better shows here only without a filter.')
  await expect(main).not.toContainText('Higher than before.')
  await page.getByRole('button', { name: 'Remove choice: Pistol a' }).click()
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeFocused()
  await expect(main).toContainText('Higher than before.')

  await main.getByRole('link', { name: 'Statistics' }).click()
  await expect(page.getByRole('button', { name: 'Filters (1)' })).toBeVisible()
  await expect(row).toContainText('12 sessions')
  // the place in the bar starts without one
  await goTo(page, 'Statistics')
  await expect(page.getByRole('button', { name: 'Filters', exact: true })).toBeVisible()
  // an unknown id is dropped, and what fits nothing has a way out
  await page.goto('./#/stats?weapon=x')
  await expect(row).toContainText('12 sessions')
  await page.goto('./#/library/disciplines/dsb-25m-grosskaliber-38?weapon=b&period=week')
  await expect(main).toContainText('Nothing matches')
  await main.getByRole('button', { name: 'Clear filters' }).click()
  await expect(rows).toHaveCount(12)
})

const dayInJune = (i: number) => `2026-06-${String(i + 1).padStart(2, '0')}`

for (const engine of ['', ' @webkit'])
  test(`a finger on a point of the chart picks its session, and one that scrolls picks none${engine}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name === 'desktop', 'a finger')
    await open(
      page,
      Array.from({ length: 15 }, (_, i) => ({ ...session(1, i % 3), id: `n${i}`, date: dayInJune(i) })),
    )
    await page.goto('./#/sessions/results/dsb-25m-grosskaliber-38')
    const chart = page.getByRole('img', { name: 'Points of 15 sessions' })
    const picker = page.getByRole('slider', { name: 'Session in the chart' })
    await chart.evaluate((e) => e.scrollIntoView({ block: 'center' }))
    const box = await chart.boundingBox()
    if (!box) throw new Error('no chart')
    // the points lie between 40 and 352 of the 360 parts of its width
    const pointAt = (i: number) => ({
      x: box.x + (box.width * (40 + (312 * (i + 0.5)) / 15)) / 360,
      y: box.y + box.height / 2,
    })
    for (const i of [0, 1, 4, 8, 14, 0]) {
      await page.touchscreen.tap(pointAt(i).x, pointAt(i).y)
      await expect(picker).toHaveAttribute('aria-valuetext', new RegExp(`^${i + 1} June 2026: `))
    }
    // Playwright moves a finger in Chromium alone; in WebKit the taps show that the slider gets no finger
    if (engine) return
    const touch = await fingersOf(page)
    const scrolled = await page.evaluate(() => scrollY)
    const from = pointAt(10)
    await touch('touchStart', [from])
    for (const up of [20, 40, 80, 120, 160]) await touch('touchMove', [{ x: from.x + up / 5, y: from.y - up }])
    await touch('touchEnd', [])
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrolled + 50)
    await expect(picker).toHaveAttribute('aria-valuetext', /^1 June 2026: /)
  })

/** A session of a discipline with four stages on one face; `counts`: the shots of its groups. */
const kombi = (month: number, counts: readonly number[]) => ({
  id: `k${month}`,
  date: `2026-0${month}-06`,
  groups: counts.map((n, i) => ({
    id: `k${month}-${i}`,
    name: `${i}`,
    faceId: 'bds-z9-25m-kurzwaffe',
    disciplineId: 'bkv-1101',
    cartridgeId: '9-mm-luger',
    distance: 25,
    aim: { x: 0, y: 0 },
    shots: Array.from({ length: n }, () => ({ x: 0, y: 0 })),
  })),
})

test('on paper the scores of a session stand under their own stages, also beside one that has them as one', async ({
  page,
}) => {
  await open(page, [kombi(1, [20, 10, 5, 5]), kombi(2, [20, 10])])
  await page.goto('./#/sessions/results/bkv-1101')
  // the page before has a Print too
  await expect(page.getByRole('heading', { name: /^1101/, level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled()
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  const rows = page.getByRole('table').filter({ hasText: 'Cartridge' }).getByRole('row')
  const numbersOf = async (n: number) => (await rows.nth(n).locator('.print-number').allTextContents()).slice(0, 6)
  await expect(rows).toHaveCount(3)
  expect(await numbersOf(0)).toEqual(['Präzision', 'Intervall', 'Zeitserie 20 s', 'Zeitserie 10 s', 'Shots', 'Score'])
  expect(await numbersOf(1)).toEqual(['–', '–', '–', '–', '30', '300 of 400'])
  expect(await numbersOf(2)).toEqual(['200', '100', '50', '50', '40', '400 of 400'])
})

/** Twenty shots of a discipline whose rules leave a choice of distance, `off` of them outside all rings. */
const prone = (day: number, metres: boolean, off: number) => ({
  id: `p${day}`,
  date: `2026-05-0${day}`,
  groups: [
    {
      id: `p${day}`,
      name: '',
      faceId: metres ? 'issf-50m-rifle' : 'nsra-1989-long-range-50-yd',
      disciplineId: 'nsra-50-yd-prone-20',
      cartridgeId: '22-long-rifle',
      distance: metres ? 50 : 45.72,
      aim: { x: 0, y: 0 },
      shots: Array.from({ length: 20 }, (_, i) => ({ x: i < off ? 0.5 : 0, y: 0 })),
    },
  ],
})

test('each choice of a discipline has its own results, and an earlier address opens the one it names', async ({
  page,
}) => {
  const last = prone(3, false, 1)
  // shots without a target may be of either choice
  const any = last.groups.map(({ faceId: _, ...g }) => ({ ...g, id: 'any', shots: g.shots.slice(0, 7) }))
  await open(page, [
    prone(1, true, 0),
    { ...prone(2, true, 4), date: '2026-05-01' },
    { ...last, groups: [...last.groups, ...any] },
  ])
  const main = page.getByRole('main')
  const variant = main.getByRole('combobox', { name: 'Variant' })
  await page.goto('./#/sessions/results/nsra-50-yd-prone-20~2')
  await expect(page).toHaveURL(/library\/disciplines\/nsra-50-yd-prone-20\?choice=2$/)
  await expect(main.locator('.results-tiles')).toContainText('160 of 200')
  // of one day the one made last comes first, as in the last result
  const rows = main.getByRole('region', { name: 'Sessions', exact: true }).getByRole('row')
  await expect(rows).toHaveText([/7 shots/, /160 of 200/, /200 of 200/])
  await variant.selectOption({ index: 0 })
  await expect(page).toHaveURL(/choice=1$/)
  await expect(main.locator('.results-tiles')).toContainText('190 of 200')
  // without a choice the one shot last
  await page.goto('./#/library/disciplines/nsra-50-yd-prone-20')
  await expect(variant).toHaveValue('1')
  await expect(main.getByText('Variant: 1989 series long range, 50 yards')).toBeVisible()
  // nor with one that is no number
  await page.goto('./#/sessions/results/nsra-50-yd-prone-20~x')
  await expect(page).toHaveURL(/nsra-50-yd-prone-20$/)
  await expect(variant).toHaveValue('1')
})

/** The same of a discipline on targets where a hole counts by the size of its cartridge, one group for each of `sets`. */
const pistol = (day: number, metres: boolean, ...sets: readonly object[]) => {
  const { groups, ...of } = prone(day, metres, 0)
  const faceId = metres ? 'issf-25m-precision-50m-pistol' : 'nra-b-19'
  const own = { faceId, disciplineId: 'nra-international-standard-pistol', distance: metres ? 25 : 22.86 }
  const without = groups.map(({ cartridgeId: _, ...g }) => ({ ...g, ...own }))
  return { ...of, groups: sets.flatMap((set, i) => without.map((g) => ({ ...g, id: `${g.id}-${i}`, ...set }))) }
}

test('shots without a score stand with the choice of their target and their distance, and with their weapon', async ({
  page,
}) => {
  const [a, b] = [{ weaponId: 'a' }, { weaponId: 'b' }]
  const known = { cartridgeId: '9-mm-luger' }
  // both choices on one target, which only the distance tells apart
  const rifle = (day: number, metres: boolean, set: object) => {
    const own = { faceId: 'nsra-pistol-pl14', disciplineId: 'nsra-light-sport-rifle', distance: metres ? 25 : 18.288 }
    const { id, ...of } = pistol(day, metres, { cartridgeId: '22-long-rifle', ...own, ...set })
    return { ...of, id: `r${id}` }
  }
  const excluded = { shots: Array.from({ length: 20 }, () => ({ x: 0, y: 0, excluded: true })) }
  await open(
    page,
    [
      pistol(1, true, known),
      pistol(2, false, { ...known, ...a }),
      pistol(3, false, { ...a, ...excluded }, { ...b, ...excluded }),
      pistol(4, false, { ...known, ...a }, { ...b, ...excluded }),
      pistol(5, false, { ...known, ...b }),
      // the third choice, which has no result
      pistol(9, false, { faceId: 'nra-b-33', distance: 15.24, ...excluded }),
      rifle(6, false, {}),
      rifle(7, true, {}),
      rifle(8, true, excluded),
    ],
    { version: 6, weapons: ['a', 'b'].map((id) => ({ id, name: `Pistol ${id}` })) },
  )
  const rows = page.getByRole('region', { name: 'Sessions', exact: true }).getByRole('row')
  const variant = page.getByRole('combobox', { name: 'Variant' })
  await page.goto('./#/library/disciplines/nra-international-standard-pistol?choice=2')
  await expect(rows).toHaveText([/^9 May/, /^5 May/, /^4 May/, /^3 May 2026.*40 shots/, /^2 May/])
  // the one with a result of the other weapon and the one without any have the shots of this one
  await choose(page, 'Weapon', 'Pistol b')
  await expect(rows).toHaveText([/^5 May/, /^4 May 2026.*20 shots$/, /^3 May 2026.*20 shots$/])
  // the filter stays for the other choice, which was never shot with that weapon
  await variant.selectOption({ index: 1 })
  await expect(page.getByText('Nothing matches')).toBeVisible()
  await page.getByRole('main').getByRole('button', { name: 'Clear filters' }).click()
  await expect(rows).toHaveText([/^9 May/, /^1 May/])

  await page.goto('./#/library/disciplines/nsra-light-sport-rifle?choice=1')
  await expect(rows).toHaveText([/^6 May/])
  await variant.selectOption({ index: 0 })
  await expect(rows).toHaveText([/^8 May 2026.*20 shots$/, /^7 May/])
})

test('results print also when the rules on cartridges do not load', async ({ page }) => {
  await page.route('**/assets/cartridge-rules-*.js', (route) => route.abort())
  await open(page, [session(1, 0)])
  await page.goto('./#/library/disciplines/dsb-25m-grosskaliber-38')
  await expect(page.locator('.results-tiles')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled()
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await expect(page.locator('.print-sheet').getByText('Not a certificate.')).toBeAttached()
})

const assumed = (month: number, cartridgeId?: string) => {
  const { groups, ...rest } = session(month, 0)
  const shot = groups.map(({ cartridgeId: _, ...g }) => ({
    ...g,
    cartridgeId,
    disciplineId: 'bdmp-dg-1',
    // near a line of the rings
    shots: Array.from({ length: 20 }, () => ({ x: 0.0285, y: 0 })),
  }))
  return { ...rest, disciplineId: 'bdmp-dg-1', groups: shot.slice(0, 1) }
}

test('a session scored on an assumption says so in the list, as the last one and on paper, and does not count', async ({
  page,
}) => {
  const says = 'Scored on an assumption.'
  await open(
    page,
    [1, 2, 3].map((month) => assumed(month)),
  )
  await page.goto('./#/stats')
  await expect(page.getByRole('list', { name: 'Disciplines' })).toContainText(says)
  await page.goto('./#/library/disciplines/bdmp-dg-1')
  const main = page.getByRole('main')
  await expect(main.locator('.results-tiles')).toContainText(says)
  await expect(main.getByRole('region', { name: 'Sessions' }).getByText(says)).toHaveCount(3)
  await expect(main).toContainText('do not count for the chart, the average, the best result and the hits per ring.')
  await expect(main).not.toContainText('Best')
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.print-list').getByText(says)).toHaveCount(3)
})

test('the hits per ring leave out a session scored on an assumption, which the picture keeps', async ({ page }) => {
  await open(page, [assumed(1), assumed(2, '9-mm-luger'), assumed(3, '9-mm-luger')])
  await page.goto('./#/library/disciplines/bdmp-dg-1')
  const hits = hitsOf(page)
  await expect(hits).toContainText('3 sessions · 60 shots')
  const ring = hits.locator('.ring-bars').getByRole('button')
  await expect(ring).toHaveCount(1)
  await expect(ring).toHaveAccessibleName(/40 shots/)
  // a tap lights only the hits it counts
  await ring.click()
  // one path with a dot for each
  await expect(hits.locator('[data-lit] path').last()).toHaveAttribute('d', /^(M[^M]+){40}$/)
})

test('the paper has every result, also those the screen leaves out at first, and then the rules', async ({ page }) => {
  const all = Array.from({ length: 41 }, (_, i) => ({ ...session(1 + (i % 12), 0), id: `n${i}` }))
  await open(page, all)
  await page.goto('./#/sessions/results/dsb-25m-grosskaliber-38')
  await expect(page.getByRole('button', { name: 'Show all 41' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled()
  // both ways to the print window start with this event
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.setViewportSize({ width: 665, height: 985 })
  await page.emulateMedia({ media: 'print' })
  const list = page.getByRole('table').filter({ hasText: 'Cartridge' })
  await expect(list.getByRole('row')).toHaveCount(42)
  await expect(page.getByText('Not a certificate.')).toBeVisible()
  await expect(page.locator('.print-sheet').getByText('Deutscher Schützenbund')).toBeVisible()
  expect(await list.evaluate((e) => e.getBoundingClientRect().right - innerWidth)).toBeLessThanOrEqual(0)

  await page.emulateMedia({ media: 'screen' })
  await page.goto('./#/sessions/results')
  await expect(page).toHaveURL(/#\/stats$/)
  await expect(page.getByRole('heading', { name: 'Statistics', level: 1, exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled()
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('Not a certificate.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Disciplines' })).toContainText('Großkaliberpistole .38')
  // the period in words
  await expect(page.getByText(/^(Last 12 months|5 years|Decade|All)$/).filter({ visible: true })).toBeVisible()
})
