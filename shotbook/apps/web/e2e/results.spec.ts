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

test('one session has a link to its results over time on its target', async ({ page }) => {
  const one = session(1, 0)
  await open(page, [{ ...one, groups: one.groups.slice(0, 1) }])
  // a session with one group opens on that
  await page.getByRole('main').getByRole('listitem').getByRole('link').first().click()
  await page.getByRole('button', { name: 'View', exact: true }).click()
  await page.getByRole('link', { name: 'Results over time' }).click()
  await expect(page.getByRole('heading', { name: 'Großkaliberpistole .38', level: 1 })).toBeVisible()
})

test('ten sessions of a discipline say that they went up, with a table of the chart', async ({ page }) => {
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
  await expect(main).toContainText('290×10\u00a0X · 55×8 · 55×6')
  await expect(main.getByRole('group', { name: /^25m .*Target/ })).toHaveCount(2)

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
  await main.getByRole('link', { name: 'Results over time' }).click()
  await expect(page.getByRole('heading', { name: 'Großkaliberpistole .38', level: 1 })).toBeVisible()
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

test('hits without a discipline have a way to them, by weapon and in a period that stays chosen', async ({ page }) => {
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
  const hits = page.locator('section').filter({ has: page.getByRole('heading', { name: /Where the hits lie$/ }) })
  const period = page.getByRole('combobox', { name: 'Period' })
  await expect(hits.getByRole('combobox')).toHaveCount(1)
  await expect(period.locator('option')).toHaveText(['Week', '6 months', 'Last 12 months'])
  await expect(hits).toContainText('4 sessions · 60 shots')
  await expectAxe(page, 'hits without a discipline')
  await hits.getByRole('combobox', { name: 'Weapon' }).selectOption('New pistol')
  await expect(hits).toContainText('2 sessions · 20 shots')
  await hits.getByRole('combobox', { name: 'Weapon' }).selectOption('Old pistol')
  await period.selectOption('Week')
  await expect(hits).toContainText('2 sessions · 20 shots')

  await page.goto('./#/library/weapons/one')
  await expect(period).toHaveValue('week')
  await expect(hits).toContainText('2 sessions · 20 shots')
  await page.reload()
  await expect(period).toHaveValue('week')
})

const load = (id: string, primer: string) => ({ id, name: 'My load', kind: 'load', load: { primer } })

test('hits are narrowed to one ammunition: without a discipline, of a weapon and on its own page', async ({ page }) => {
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
  const hits = page.locator('section').filter({ has: page.getByRole('heading', { name: /Where the hits lie$/ }) })
  const filter = hits.getByRole('combobox', { name: 'Ammunition' })
  for (const address of [undefined, './#/library/weapons/one']) {
    if (address) await page.goto(address)
    await expect(hits).toContainText('4 sessions · 80 shots')
    // two of one name are told apart
    await expect(filter.locator('option')).toHaveText(['All ammunition', 'My load (First)', 'My load (Second)'])
    await filter.selectOption('My load (Second)')
    await expect(hits).toContainText('2 sessions · 20 shots')
  }
  await page.goto('./#/library/ammunition/a')
  await expect(hits).toContainText('4 sessions · 40 shots')
  await expect(filter).toHaveCount(0)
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
  await page.getByRole('combobox', { name: 'Weapon' }).selectOption('Old pistol')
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
      pistol(3, false, a, b),
      pistol(4, false, { ...known, ...a }, b),
      pistol(5, false, { ...known, ...b }),
      // the third choice, which has no result
      pistol(9, false, { faceId: 'nra-b-33', distance: 15.24 }),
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
  await page.getByRole('combobox', { name: 'Weapon' }).selectOption('Pistol b')
  await expect(rows).toHaveText([/^5 May/, /^4 May 2026.*20 shots$/, /^3 May 2026.*20 shots$/])
  await variant.selectOption({ index: 1 })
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
