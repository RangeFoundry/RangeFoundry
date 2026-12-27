/** The results over time: from the list to a discipline, what its sessions say together, and the table of the chart. */
import { expect, type Page, test } from '@playwright/test'
import { fileAction, start } from './app.ts'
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

async function open(page: Page, sessions: readonly object[]): Promise<void> {
  await start(page)
  const chooser = page.waitForEvent('filechooser')
  await fileAction(page, 'Open file')
  const buffer = Buffer.from(JSON.stringify({ format: 'shotbook', version: 5, sessions }))
  await (await chooser).setFiles({ name: 'x.shotbook.json', mimeType: 'application/json', buffer })
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(sessions.length)
}

const row = (page: Page) => page.getByRole('main').getByRole('link', { name: /^Results/ })

test('one session has no results over time in the list, but a link to them on its target', async ({ page }) => {
  const one = session(1, 0)
  await open(page, [{ ...one, groups: one.groups.slice(0, 1) }])
  await expect(row(page)).toHaveCount(0)
  // a session with one group opens on that
  await page.getByRole('main').getByRole('listitem').getByRole('link').first().click()
  await page.getByRole('button', { name: 'Show on the target' }).click()
  await page.getByRole('link', { name: 'Results over time' }).click()
  await expect(page.getByRole('heading', { name: 'Großkaliberpistole .38', level: 1 })).toBeVisible()
})

test('ten sessions of a discipline say that they went up, with a table of the chart', async ({ page }) => {
  await open(
    page,
    Array.from({ length: 10 }, (_, i) => session(i + 1, i < 5 ? 10 + (i % 2) : i % 2)),
  )
  await row(page).click()
  await expect(page.getByRole('heading', { name: 'Results', level: 1 })).toBeVisible()
  await expectAxe(page, 'results')
  await page.getByRole('link', { name: 'Großkaliberpistole .38' }).click()

  const main = page.getByRole('main')
  await expect(main).toContainText('Higher than before.')
  await expect(main.getByRole('img', { name: 'Points per shot of 10 sessions' })).toBeVisible()
  await expect(main).toContainText('Best complete: 400 of 400')

  await expect(main.getByRole('heading', { name: 'All shots, last 10 sessions' })).toBeVisible()
  await expect(main).toContainText('290×10\u00a0X · 55×8 · 55×6')
  await expect(main.getByRole('group', { name: /^25m .*Target/ })).toHaveCount(2)

  // the newest is picked, a tap picks the nearest, and the arrows go on from there
  const picker = main.getByRole('slider', { name: 'Session in the chart' })
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 October 2026: \d+ of 400$/)
  const chart = main.getByRole('img', { name: 'Points per shot of 10 sessions' })
  const { width = 0, height = 0 } = (await chart.boundingBox()) ?? {}
  await chart.click({ position: { x: width * 0.15, y: height / 2 } })
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 January 2026: /)
  await expect(main.getByRole('link', { name: '6 January 2026' })).toHaveCount(2)
  await page.keyboard.press('ArrowRight')
  await expect(picker).toHaveAttribute('aria-valuetext', /^6 February 2026: /)
  await expect(main.getByRole('link', { name: '6 February 2026' })).toHaveCount(2)

  const table = main.getByRole('table').last()
  await expect(table.getByRole('row')).toHaveCount(11)
  await expect(table.getByRole('row').nth(2)).toContainText('400 of 400')
  await expect(table.getByRole('row').nth(2)).toContainText('10.00')
  await expectAxe(page, 'results of a discipline')

  // at double text size a table scrolls in itself, not the page
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)

  await table.getByRole('link').first().click()
  await main.getByRole('link', { name: 'Results over time' }).click()
  await expect(page.getByRole('heading', { name: 'Großkaliberpistole .38', level: 1 })).toBeVisible()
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
  await row(page).click()
  await expect(page.getByRole('row', { name: /Five Targets/ })).toContainText('Sum so far from 2 of 3 targets')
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
    const chart = page.getByRole('img', { name: 'Points per shot of 15 sessions' })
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

test('the paper has every result, also those the screen leaves out at first', async ({ page }) => {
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
  expect(await list.evaluate((e) => e.getBoundingClientRect().right - innerWidth)).toBeLessThanOrEqual(0)

  await page.emulateMedia({ media: 'screen' })
  await page.goto('./#/sessions/results')
  await expect(page.getByRole('button', { name: 'Print', exact: true })).toBeEnabled()
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByText('Not a certificate.')).toBeVisible()
  const overview = page.getByRole('region', { name: 'By discipline' })
  await expect(overview).toContainText('Großkaliberpistole .38')
  // what scrolls would end with the page
  await expect(overview).toHaveCSS('overflow-x', 'visible')
})
