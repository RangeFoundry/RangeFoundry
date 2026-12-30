/** The layout of the group screen: what fits the window, and what stands beside what. */
import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import {
  changeHoles,
  closeSetup,
  editEntry,
  goToGroup,
  openFile,
  openSetup,
  openValues,
  readQuestion,
  setupRow,
  sideways,
  start,
  whole,
  withoutPickers,
} from './app.ts'

const setup = { cartridgeId: '308-win', distance: 100, faceId: 'issf-50m-rifle' }
const shots = [
  { x: 0.002, y: 0.014 },
  { x: -0.009, y: 0.006 },
  { x: 0.006, y: 0.003 },
]
const velocities = [{ velocity: 801 }, { velocity: 812 }, { velocity: 790 }]

const group = (id: string, more: object) => ({ id, name: `Group ${id}`, aim: { x: 0, y: 0 }, shots: [], ...more })

function book(info: TestInfo): string {
  const path = info.outputPath('groups.shotbook.json')
  const groups = [group('1', { ...setup, shots, velocities }), group('2', {})]
  writeFileSync(
    path,
    JSON.stringify({ format: 'shotbook', version: 4, sessions: [{ id: 's', date: '2026-11-14', groups }] }),
  )
  return path
}

async function openGroup(page: Page, info: TestInfo, id = '1'): Promise<void> {
  await start(page)
  await openFile(page, book(info))
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page, `Group ${id}`)
  await expect(page.getByRole('heading', { name: `Group ${id}`, level: 1 })).toBeVisible()
}

const target = (page: Page) => page.getByRole('group', { name: /^Target:/ })
async function boxOf(part: Locator) {
  const box = await part.boundingBox()
  if (!box) throw new Error('not on the page')
  return { ...box, right: box.x + box.width, bottom: box.y + box.height }
}

/** Whether one part lies on the other. */
async function overlap(a: Locator, b: Locator): Promise<boolean> {
  const [p, q] = [await boxOf(a), await boxOf(b)]
  return p.x < q.right - 1 && q.x < p.right - 1 && p.y < q.bottom - 1 && q.y < p.bottom - 1
}

test('a phone of 390 × 760 shows the values, all of the target as wide as the page and the way on without scrolling', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'desktop', 'a phone')
  await page.setViewportSize({ width: 390, height: 760 })
  await openGroup(page, info)
  const { y: end } = await boxOf(page.locator('.next-bar'))
  for (const part of [target(page), page.locator('.target-line').getByRole('status')])
    expect((await boxOf(part)).bottom).toBeLessThanOrEqual(end)
  expect((await boxOf(target(page))).width).toBeCloseTo(358, 0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

/** The size of all text, as set in the browser. */
const setText = (page: Page, px: number) => page.addStyleTag({ content: `html { font-size: ${px}px !important }` })

const placesOf = (page: Page) => page.getByRole('navigation', { name: 'Places' }).filter({ visible: true })

for (const px of [12, 24, 32])
  test(`with text of ${px} px the five places stay in reach, and no button is under 44 px`, async ({ page }, info) => {
    test.skip(info.project.name === 'desktop', 'a phone')
    await openGroup(page, info)
    await setText(page, px)
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [640, 360],
      [844, 390],
    ] as const) {
      const at = `${width} × ${height}`
      await page.setViewportSize({ width, height })
      const places = placesOf(page).getByRole('link')
      await expect(places).toHaveCount(5)
      for (const place of await places.all()) {
        await expect(place, at).toBeInViewport({ ratio: 1 })
        expect(await place.evaluate((e) => e.scrollWidth - e.clientWidth), at).toBeLessThanOrEqual(0)
      }
      const small = await page.locator('button:visible').evaluateAll((all) =>
        all
          .map((e) => [e.getAttribute('aria-label') ?? e.textContent, e.getBoundingClientRect()] as const)
          .filter(([, { width: w, height: h }]) => w < 43.9 || h < 43.9)
          .map(([name, { width: w, height: h }]) => `${name}: ${w} × ${h}`),
      )
      expect(small, at).toEqual([])
    }
  })

test('a place and the setup keep the focus when the phone is turned', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a phone')
  await openGroup(page, info)
  await page.setViewportSize({ width: 640, height: 360 })
  await expect(page.getByRole('banner').getByRole('navigation')).toBeVisible()
  // only large text takes the room of the logo, not a low view, as one with the browser's bars
  await page.setViewportSize({ width: 640, height: 300 })
  await expect(page.locator('header a > img').filter({ visible: true })).toHaveCount(1)
  const library = placesOf(page).getByRole('link', { name: 'Library' })
  await library.focus()
  for (const [width, height] of [
    [360, 640],
    [640, 360],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect(page.getByRole('banner').getByRole('navigation')).toHaveCount(width > height ? 1 : 0)
    await expect(library, `${width} × ${height}`).toBeFocused()
  }
  // sideways also as wide as a window with the setup in a bar
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(page.locator('.group-grid[data-side]')).toHaveCount(1)
  const choices = page.locator('.group-top').getByRole('button', { name: /^For statistics/ })
  await choices.focus()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.group-grid[data-side]')).toHaveCount(0)
  await expect(choices).toBeFocused()
})

test('the notice with an Undo stands in the page, covers no button, and can be closed', async ({ page }, info) => {
  await openGroup(page, info)
  const notice = page.locator('.undo-line').getByText('Shot 1 deleted.')
  const sizes =
    info.project.name === 'phone'
      ? [
          [390, 844],
          [320, 568],
          [640, 360],
        ]
      : [
          [1280, 800],
          [834, 1194],
        ]
  for (const px of [16, 32]) {
    await setText(page, px)
    for (const [width = 0, height = 0] of sizes) {
      const at = `${width} × ${height}, text of ${px} px`
      await page.setViewportSize({ width, height })
      await editEntry(page, 'shot 1', 'Delete')
      await expect(notice, at).toBeVisible()
      // nothing lies on what is next to it
      for (const part of [target(page), page.getByRole('button', { name: 'Change holes' })])
        expect(await overlap(page.locator('.undo-line'), part), at).toBe(false)
      await page.getByRole('button', { name: 'Undo', exact: true }).click()
      await expect(notice, at).toHaveCount(0)
    }
  }
  await editEntry(page, 'shot 1', 'Delete')
  await page.locator('.undo-line').getByRole('button', { name: 'Close' }).click()
  await expect(notice).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Shots' })).toBeFocused()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Edit shot 3' })).toBeVisible()
})

/** What is drawn of the values on the target. */
const drawn = (page: Page) =>
  target(page)
    .locator('[data-overlay]')
    .evaluateAll((all) =>
      [...new Set(all.map((e) => e.getAttribute('data-overlay') ?? ''))].toSorted((a, b) => a.localeCompare(b)),
    )

test('a group with shots opens on its result, all in view; a value is drawn by one tap, and stays chosen', async ({
  page,
}, info) => {
  await openGroup(page, info)
  await expect(whole(page)).toBeInViewport({ ratio: 1 })
  await expect(target(page)).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('Extreme spread').first()).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect.poll(() => drawn(page)).toEqual(['extremeSpread', 'offset'])
  const phone = info.project.name === 'phone'
  const show = page.getByRole('button', { name: 'View', exact: true })
  await show.click()
  // the sheet drops a tap while it still comes in
  await readQuestion(page)
  await page.getByRole('checkbox', { name: /^CEP/ }).click()
  await page.getByRole('checkbox', { name: /^Extreme spread/ }).click()
  await expect.poll(() => drawn(page)).toEqual(['cep', 'offset'])
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => v.id)).toEqual([])
  // the group is on the target above the switches
  const switches = await boxOf(page.getByRole('group', { name: 'Show on the target' }))
  const shot = await boxOf(page.getByRole('button', { name: /^Shot 1:?/ }))
  if (phone) expect(shot.bottom).toBeLessThan(switches.y)
  else expect(shot.right).toBeLessThan(switches.x)
  // on a hole stands what it scored, or its number
  const onHoles = () => target(page).locator('[data-numbers] text').allTextContents()
  const scores = await target(page)
    .locator('[data-shot]')
    .evaluateAll((all) => all.map((e) => /Score (\d+)/.exec(e.getAttribute('aria-label') ?? '')?.[1]))
  expect(scores).toHaveLength(3)
  await expect.poll(onHoles).toEqual(scores)
  // the input of a segment is hidden under its label
  await page.getByText('Numbers', { exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Ring values' })).not.toBeChecked()
  await expect.poll(onHoles).toEqual(['1', '2', '3'])
  await page.reload()
  await expect.poll(() => drawn(page)).toEqual(['cep', 'offset'])
  await expect.poll(onHoles).toEqual(['1', '2', '3'])
})

test('a tap picks out a shot on the target and in the list; a flyer stays, and counts in no value', async ({
  page,
}, info) => {
  await openGroup(page, info)
  await openValues(page)
  const line = page.getByRole('button', { name: 'Show shot 2 on the target' })
  const mark = page.locator('[data-shot="1"]')
  await expect(whole(page)).toBeAttached()
  await mark.click()
  await expect(line).toHaveAttribute('aria-pressed', 'true')
  const spread = () => target(page).locator('[data-overlay="extremeSpread"]').last().getAttribute('x1')
  const before = await spread()
  await page.getByRole('checkbox', { name: 'Flyer: do not count shot 2' }).click()
  await expect.poll(spread).not.toBe(before)
  await expect(line).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-picked]')).toHaveCount(1)
  await expect(mark).toHaveAccessibleName(/excluded/)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect.poll(spread).toBe(before)
  await line.click()
  await expect(page.locator('[data-picked]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Delete shot 2' }).click()
  await expect(page.getByRole('button', { name: /^Edit shot / })).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(page.getByRole('button', { name: /^Edit shot / })).toHaveCount(3)
})

test('an open list of the setup stays when the phone is turned, and when a wide window gets low', async ({
  page,
}, info) => {
  const phone = info.project.name === 'phone'
  // the third: a window that shows the setup in full only while it is sideways
  const turns = phone
    ? [
        [390, 844],
        [844, 390],
        [960, 600],
        [390, 844],
      ]
    : [
        [1024, 768],
        [1024, 480],
        [1024, 768],
      ]
  const turn = async ([width = 0, height = 0]: number[]) => page.setViewportSize({ width, height })
  await turn(turns[0] ?? [])
  await openGroup(page, info)
  await openSetup(page)
  await page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Cartridge/ })
    .click()
  const search = page.getByRole('dialog', { name: 'Cartridge' }).getByRole('searchbox')
  await search.fill('creed')
  for (const size of turns.slice(1)) {
    await turn(size)
    // the layout follows the size after a moment
    await page.waitForTimeout(300)
    await expect(search).toHaveValue('creed')
  }
  await page.keyboard.press('Escape')
  await expect(search).toHaveCount(0)
  await closeSetup(page)
  await expect(setupRow(page)).toBeVisible()
})

test('the offer of a discipline waits for its answer while the setup is closed', async ({ page }, info) => {
  await openGroup(page, info)
  await openSetup(page)
  await page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Discipline/ })
    .click()
  await page.getByRole('searchbox').fill('m1 carbine 25m')
  await page.getByRole('searchbox').press('Enter')
  const keep = page.getByRole('button', { name: 'Keep mine' })
  await expect(keep).toBeVisible()
  await closeSetup(page)
  await openSetup(page)
  await expect(keep).toBeVisible()
  await keep.click()
  await closeSetup(page)
  await openSetup(page)
  await expect(keep).toHaveCount(0)
})

test('a phone held sideways has the whole target beside all else, under two lines', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a phone')
  await page.setViewportSize({ width: 844, height: 390 })
  await openGroup(page, info)
  const face = await boxOf(target(page))
  expect(face.bottom).toBeLessThanOrEqual(390)
  expect((await boxOf(setupRow(page))).x).toBeGreaterThan(face.right)
  expect((await boxOf(whole(page))).bottom).toBeLessThanOrEqual(390)
  const title = await boxOf(page.getByRole('heading', { level: 1 }))
  for (const name of ['Undo', 'Actions: Group 1']) {
    const button = await boxOf(page.getByRole('button', { name, exact: true }))
    expect(button.y).toBeLessThan(title.bottom)
    expect(button.bottom).toBeGreaterThan(title.y)
  }
  // a long note does not push it out of view
  await page.getByRole('button', { name: 'Session note Add a note' }).click()
  const long = 'Wind picked up from the left, held into the gusts'
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('textbox', { name: 'Session note' }).fill(long)
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await expect(page.getByRole('button', { name: `Session note ${long}` })).toBeVisible()
  expect((await boxOf(target(page))).bottom).toBeLessThanOrEqual(390)
  await page.getByRole('link', { name: 'All', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Group 2' }).first()).toBeVisible()
})

test('a new group starts with the photo; one tap in the setup row confirms what it suggests', async ({
  page,
}, info) => {
  await openGroup(page, info, '2')
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeVisible()
  await expect(page.getByText(/, not set yet/).first()).toBeVisible()
  await page.getByRole('button', { name: /^Confirm For statistics/ }).click()
  await expect(page.getByText(/, not set yet/)).toHaveCount(0)
  await changeHoles(page)
  await expect(page.getByText(/^Suggested target face, not confirmed/)).toHaveCount(0)
})

test('an empty target keeps its size and the rest of the page as it gets its first hole', async ({ page }, info) => {
  await openGroup(page, info, '2')
  await expect(page.getByRole('group', { name: 'Change holes' })).toBeVisible()
  const before = await boxOf(target(page))
  await target(page).click({ position: { x: before.width / 3, y: before.height / 3 } })
  await expect(target(page).getByRole('button', { name: /^Shot 1: / })).toBeVisible()
  const { width, height } = await boxOf(target(page))
  expect([width, height]).toEqual([before.width, before.height])
  await expect(page.getByRole('button', { name: 'Edit shot 1' })).toBeVisible()
})

test('the pins show only while values are chosen for the strip', async ({ page }, info) => {
  await openGroup(page, info)
  const card = await openValues(page)
  const pins = card.getByRole('button', { name: /^Pin / })
  await expect(card.getByText('CEP', { exact: true }).first()).toBeVisible()
  await expect(pins).toHaveCount(0)
  await card.getByRole('button', { name: 'Choose values' }).click()
  await card.getByRole('button', { name: 'Pin CEP to the strip' }).click()
  await card.getByRole('button', { name: 'Done' }).click()
  await expect(pins).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Pinned statistics' }).getByText('CEP', { exact: true })).toBeVisible()
})

/** The words in a button, a switch or a value of the strip that reach out of it. */
const outOfBox = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const out: string[] = []
    const texts = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT)
    while (texts.nextNode()) {
      const text = texts.currentNode
      const e = text.parentElement
      const box = e?.closest('button, .mantine-SegmentedControl-control, .stats-strip')?.getBoundingClientRect()
      if (!e || !box || !e.checkVisibility() || e.closest('svg')) continue
      const range = document.createRange()
      range.selectNodeContents(text)
      const { left, right, top, bottom, width } = range.getBoundingClientRect()
      // text for screen readers only is one pixel wide
      if (width > 2 && (left < box.left || right > box.right || top < box.top - 1 || bottom > box.bottom + 1))
        out.push(`${text.textContent}: ${Math.round(width)} in ${Math.round(box.width)} px`)
    }
    return out
  })

for (const language of ['cs', 'de', 'en', 'es', 'fr', 'it', 'pl', 'sv'] as const)
  test(`in ${language} every word fits its button on a phone of 320 px, held upright and sideways`, async ({
    page,
  }, info) => {
    test.skip(info.project.name === 'desktop', 'a phone')
    const t = await loadTranslate(language)
    await page.addInitScript((l) => localStorage.setItem('shotbook.language', l), language)
    await withoutPickers(page)
    await page.goto('./')
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: t('file.open') }).click()
    await (await chooser).setFiles(book(info))
    await page.getByRole('link', { name: /2026/ }).click()
    await goToGroup(page)
    for (const size of [
      { width: 320, height: 640 },
      { width: 640, height: 320 },
    ]) {
      await page.setViewportSize(size)
      const at = `${size.width} px`
      await expect(page.locator('.next-bar')).toHaveCount(size.width === 320 ? 1 : 0)
      await expect.poll(() => outOfBox(page), at).toEqual([])
      expect(await sideways(page), at).toBeLessThanOrEqual(0)
    }
  })

test('a session has one note, on each of its groups, on its own screen and on its card', async ({ page }, info) => {
  await openGroup(page, info)
  await page.getByRole('button', { name: 'Session note Add a note' }).click()
  const sheet = page.getByRole('dialog', { name: 'Session note' })
  await sheet.getByText('New scope', { exact: true }).click()
  await expect(sheet.getByRole('textbox', { name: 'Session note' })).toHaveValue('New scope')
  await page.waitForTimeout(400)
  const { violations } = await new AxeBuilder({ page })
    .include('[role="dialog"]')
    // the levels every screen is checked for
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await sheet.getByRole('button', { name: 'Done' }).click()
  await page.waitForTimeout(100)
  await page.reload()
  const row = page.getByRole('button', { name: 'Session note New scope' })
  await expect(row).toBeVisible()
  await page.getByRole('link', { name: 'All', exact: true }).click()
  await expect(row).toBeVisible()
  await page.getByRole('link', { name: 'Group 2' }).first().click()
  await expect(page.getByRole('heading', { name: 'Group 2', level: 1 })).toBeVisible()
  await expect(row).toBeVisible()
  await page.getByRole('link', { name: 'Shotbook by RangeFoundry: sessions' }).click()
  await expect(page.getByRole('link', { name: /14 November 2026.*New scope$/ })).toBeVisible()
})

test('one Undo takes back the whole session note typed on a group, and Redo brings it again', async ({
  page,
}, info) => {
  await openGroup(page, info)
  await page.getByRole('button', { name: 'Session note Add a note' }).click()
  const sheet = page.getByRole('dialog')
  await sheet.getByRole('textbox', { name: 'Session note' }).pressSequentially('Windy')
  await sheet.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Session note Add a note' })).toBeVisible()
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Session note Windy' })).toBeVisible()
})

test('a second tap at the same spot takes an offered note out again, and leaves nothing to undo', async ({
  page,
}, info) => {
  await openGroup(page, info)
  const sheet = page.getByRole('dialog')
  const notes = sheet.getByRole('textbox', { name: 'Session note' })
  const offered = sheet.getByRole('group', { name: 'Add or remove a note' })
  await page.getByRole('button', { name: 'Session note Add a note', exact: true }).click()
  const chips = await offered.textContent()
  // typed words of its own are not offered either
  await notes.pressSequentially('Own')
  expect(await offered.textContent()).toBe(chips)
  await notes.clear()
  const chip = offered.getByText('Barrel cleaned', { exact: true })
  await chip.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const { x, y, width, height } = await boxOf(chip)
  const tap = () => page.mouse.click(x + width / 2, y + height / 2)
  await tap()
  await expect(notes).toHaveValue('Barrel cleaned')
  await tap()
  await expect(notes).toHaveValue('')
  await sheet.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(sheet).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
})

test('the zoom to a bull stays when its holes are changed', async ({ page }, info) => {
  const path = info.outputPath('sheet.shotbook.json')
  const groups = [group('1', { ...setup, faceId: 'bdmp-nr6', shots })]
  writeFileSync(
    path,
    JSON.stringify({ format: 'shotbook', version: 4, sessions: [{ id: 's', date: '2026-11-14', groups }] }),
  )
  await start(page)
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  const across = async () => Number(((await target(page).getAttribute('viewBox')) ?? '').split(' ')[2])
  const lines = target(page).locator('[data-overlay]')
  await expect(whole(page)).toBeAttached()
  await expect(lines).toHaveCount(0)
  // from all the shots a tap goes to a bull too, and its lines show
  await whole(page).click()
  await page.locator('[data-shot="0"]').click()
  await expect(lines).not.toHaveCount(0)
  const near = await across()
  await changeHoles(page)
  // the frame is as wide as the page, and has a little room around
  expect(await across()).toBeLessThan(near * 2)
})

test('on a small phone the texts can be read, and the switches leave the group in view', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'a phone')
  await page.setViewportSize({ width: 320, height: 568 })
  await openGroup(page, info)
  const texts = target(page).locator('[data-numbers] text, [data-values] text')
  const least = () =>
    texts.evaluateAll((all) =>
      Math.min(
        ...all.map(
          (e) =>
            Number(e.getAttribute('font-size')) * (e instanceof SVGGraphicsElement ? (e.getScreenCTM()?.a ?? 0) : 0),
        ),
      ),
    )
  await expect.poll(least).toBeGreaterThanOrEqual(10.9)
  await page.getByRole('button', { name: 'View', exact: true }).click()
  await readQuestion(page)
  await page.getByRole('checkbox', { name: /^Density/ }).click()
  await page.getByRole('button', { name: 'More lines' }).click()
  await page.getByRole('checkbox', { name: /^1 SD/ }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText(/39/).first()).toBeAttached()
  await expect.poll(async () => (await boxOf(sheet)).y).toBeGreaterThanOrEqual((await boxOf(target(page))).bottom - 1)
})

test('a bar lights the shots of its ring, and the arrows go from shot to shot', async ({ page }, info) => {
  const path = info.outputPath('many.shotbook.json')
  // twelve on a line from the centre outwards, over five rings
  const row = Array.from({ length: 12 }, (_, i) => ({ x: i * 0.0033, y: 0 }))
  // one more beside the rings, and two that missed the paper
  const groups = [group('1', { ...setup, shots: [...row, { x: 0.09, y: 0 }], misses: 2 })]
  writeFileSync(
    path,
    JSON.stringify({ format: 'shotbook', version: 5, sessions: [{ id: 's', date: '2026-11-14', groups }] }),
  )
  await start(page)
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page, 'Group 1')
  const bars = page.locator('.target-line').getByRole('button', { name: /^Ring / })
  const lit = target(page).locator('[data-shot]:not([opacity])')
  await expect(lit).toHaveCount(13)
  const names = await bars.evaluateAll((all) => all.map((e) => e.getAttribute('aria-label') ?? ''))
  const counts = names.map((name) => Number(/: (\d+) shots?$/.exec(name)?.[1]))
  expect(counts.reduce((sum, n) => sum + n, 0)).toBe(15)
  const line = page.locator('.target-line').getByRole('status')
  for (const [i, n] of counts.entries()) {
    await bars.nth(i).click()
    const isZero = i === counts.length - 1
    await expect(lit).toHaveCount(isZero ? 1 : n)
    await expect(line).toContainText(isZero ? 'Ring 0: 3 shots, 2 without a hole' : (names[i] ?? '-'))
  }
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => v.id)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(lit).toHaveCount(13)
  await expect(line).not.toContainText('Ring 0')

  await bars.first().click()
  await target(page).locator('[data-shot="11"]').click()
  await expect(lit).toHaveCount(13)
  await expect(line).toHaveText(/^Shot 12: \d/)
  // round at the end
  for (const shot of [/^Shot 13: 0/, /^Shot 1: 10/]) {
    await page.getByRole('button', { name: 'Next shot' }).click()
    await expect(line).toHaveText(shot)
  }
  await page.getByRole('button', { name: 'Previous shot' }).click()
  await expect(line).toHaveText(/^Shot 13: 0/)

  // on a phone held sideways the bars do not push the way to change the holes out of view
  if (info.project.name === 'desktop') return
  await page.setViewportSize({ width: 844, height: 390 })
  const change = page.getByRole('button', { name: 'Change holes' })
  await expect(change).toBeInViewport({ ratio: 1 })
  expect((await boxOf(change)).bottom).toBeLessThanOrEqual((await boxOf(bars.first())).y)
})

test('no value in All values is broken, in the narrow column of a wide screen too', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'sets its own sizes')
  await openGroup(page, info, '1')
  for (const width of [1280, 768]) {
    await page.setViewportSize({ width, height: 900 })
    const values = await openValues(page)
    const broken = await values.locator('[data-stat]:not([data-stat="offset"])').evaluateAll((cells) =>
      cells
        .map((cell) => cell.querySelector<HTMLElement>('[data-stat-value]'))
        .filter((e) => e && (e.clientHeight > 30 || e.scrollWidth > e.clientWidth + 1))
        .map((e) => e?.textContent),
    )
    expect(broken, `${width} px`).toEqual([])
    expect(await values.locator('[data-stat]').count()).toBeGreaterThan(5)
  }
})
