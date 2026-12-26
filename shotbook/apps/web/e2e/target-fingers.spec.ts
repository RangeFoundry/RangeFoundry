/** The target under a finger and by keys: the loupe, a pinch, and the one tab stop. */
import { expect, type Locator, type Page, test } from '@playwright/test'
import { chooseTool, fixture, openOldFile, start, tool } from './app.ts'
import { type At, clicksOf, fingersOf, middleOf } from './fingers.ts'

const rows = (page: Page) => page.getByRole('button', { name: /^Edit shot \d+$/ })
const target = (page: Page) => page.getByRole('group', { name: /^Target: / })
const shots = (page: Page) => target(page).getByRole('button', { name: /^Shot \d/ })
const loupe = (page: Page) => target(page).locator('[data-loupe]')
/** The button between the whole target and the shots; it names what it does next. */
const whole = (page: Page) => page.getByRole('button', { name: /^(Whole target|Zoom to shots)$/ })
const viewBox = (page: Page) => target(page).getAttribute('viewBox')
async function openTarget(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(rows(page)).toHaveCount(5)
  await chooseTool(page, 'Add')
  await expect(whole(page)).toBeVisible()
  await target(page).scrollIntoViewIfNeeded()
  // the group was opened by a tap where a shot is now: a tap at once would be the second of a double tap
  await page.waitForTimeout(400)
}

/** A point of the target at a share of its width and height, on the screen. */
async function on(page: Page, x: number, y: number): Promise<At> {
  const box = await target(page).boundingBox()
  if (!box) throw new Error('no target')
  return { x: box.x + box.width * x, y: box.y + box.height * y }
}

test('a finger that rests gets the loupe and places a shot; one that moves scrolls the page', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await openTarget(page)
  const touch = await fingersOf(page)
  const from = await on(page, 0.2, 0.7)
  const to = await on(page, 0.7, 0.3)
  await touch('touchStart', [from])
  await expect(loupe(page)).toBeVisible()
  const scrolled = await page.evaluate(() => scrollY)
  for (const share of [0.25, 0.5, 0.75, 1])
    await touch('touchMove', [{ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }])
  await page.screenshot({ path: info.outputPath('loupe.png') })
  await touch('touchEnd', [])
  await expect(loupe(page)).toHaveCount(0)
  await expect(rows(page)).toHaveCount(6)
  expect(await page.evaluate(() => scrollY)).toBe(scrolled)
  const placed = await shots(page).last().boundingBox()
  expect(Math.abs((placed?.x ?? 0) + (placed?.width ?? 0) / 2 - to.x)).toBeLessThan(2)
  expect(Math.abs((placed?.y ?? 0) + (placed?.height ?? 0) / 2 - to.y)).toBeLessThan(2)

  const low = await on(page, 0.5, 0.9)
  await touch('touchStart', [low])
  for (const up of [30, 60, 90, 120, 150]) await touch('touchMove', [{ x: low.x, y: low.y - up }])
  await touch('touchEnd', [])
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrolled)
  await expect(rows(page)).toHaveCount(6)
})

test('two fingers enlarge the target in every mode and change no shot; a button goes back', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'two fingers')
  await openTarget(page)
  const touch = await fingersOf(page)
  const all = await viewBox(page)
  const names = () => shots(page).evaluateAll((es) => es.map((e) => e.getAttribute('aria-label')))
  const before = await names()
  for (const mode of ['Add', 'Move', 'Delete', 'Set aim'] as const) {
    await chooseTool(page, mode)
    await target(page).scrollIntoViewIfNeeded()
    const scrolled = await page.evaluate(() => scrollY)
    const pair = async (apart: number, y: number): Promise<[At, At]> => [
      await on(page, 0.5 - apart, y),
      await on(page, 0.5 + apart, y),
    ]
    const fingers = await pair(0.1, 0.5)
    await touch('touchStart', [fingers[0]])
    await touch('touchStart', fingers)
    for (const apart of [0.15, 0.2, 0.25, 0.3]) await touch('touchMove', await pair(apart, 0.5 + (apart - 0.1) / 2))
    await page.screenshot({ path: info.outputPath(`pinch-${mode}.png`) })
    await touch('touchEnd', [])
    await expect(whole(page)).toBeVisible()
    expect(await viewBox(page)).not.toBe(all)
    expect(await page.evaluate(() => [scrollY, visualViewport?.scale])).toEqual([scrolled, 1])
    expect(await names()).toEqual(before)
    await whole(page).click()
    // once more, and the shots show again
    await whole(page).click()
    expect(await viewBox(page)).toBe(all)
  }
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
})

for (const engine of ['', ' @webkit'])
  test(`a finger beside a hole sets a shot right where it touched${engine}`, async ({ page }, info) => {
    test.skip(info.project.name === 'desktop', 'a finger')
    await openTarget(page)
    // where a hole is 5 px in radius
    await page.setViewportSize({ width: 360, height: 640 })
    const tap = async ({ x, y }: At) => page.touchscreen.tap(x, y)
    const middle = () => target(page).evaluate((e) => e.scrollIntoView({ block: 'center' }))
    let count = 5
    for (const [px, x, y] of [
      [8, 0.15, 0.15],
      [10, 0.75, 0.15],
      [12, 0.15, 0.85],
      [15, 0.75, 0.85],
    ] as const) {
      await middle()
      await tap(await on(page, x, y))
      await expect(shots(page)).toHaveCount(++count)
      // slower than a double tap
      await page.waitForTimeout(300)
      await middle()
      const hole = await middleOf(shots(page).last())
      // whole px, as WebKit cuts off the rest
      const finger = { x: Math.round(hole.x) + px, y: Math.round(hole.y) }
      await tap(finger)
      await expect(shots(page), `${px} px beside it`).toHaveCount(++count)
      const placed = await middleOf(shots(page).last())
      expect(Math.hypot(placed.x - finger.x, placed.y - finger.y), `${px} px beside it`).toBeLessThan(0.75)
      await page.waitForTimeout(400)
    }
    // and right on the hole, as two bullets go through one
    await middle()
    await tap(await middleOf(shots(page).last()))
    await expect(shots(page)).toHaveCount(++count)
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

/** Taps with a finger every `ms`; in Chromium the time of each is exact, elsewhere at least that. */
async function tapEvery(page: Page, ms: number, points: At[]): Promise<void> {
  const chromium = page.context().browser()?.browserType().name() === 'chromium'
  const touch = chromium && (await page.context().newCDPSession(page))
  const from = Date.now() / 1000
  for (const [n, point] of points.entries()) {
    if (n > 0) await page.waitForTimeout(ms)
    if (!touch) {
      await page.touchscreen.tap(point.x, point.y)
      continue
    }
    const timestamp = from + (n * ms) / 1000
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point], timestamp })
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [], timestamp: timestamp + 0.02 })
  }
}

for (const engine of ['', ' @webkit'])
  test(`fast taps of a finger beside each other each set a shot, a double tap sets one${engine}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name === 'desktop', 'a finger')
    await openTarget(page)
    await page.setViewportSize({ width: 360, height: 640 })
    await target(page).evaluate((e) => e.scrollIntoView({ block: 'center' }))
    const wanted: Record<string, number> = {}
    const set: Record<string, number> = {}
    for (const [n, [times, px, ms, sets]] of (
      [
        [5, 14, 250, 5],
        [5, 14, 300, 5],
        [5, 14, 400, 5],
        [2, 12, 300, 2],
        [2, 15, 60, 1],
        [2, 15, 120, 1],
        // too close to the limit for a time that is not exact
        ...(engine ? [] : ([[2, 15, 200, 1]] as const)),
      ] as const
    ).entries()) {
      const { x, y } = await on(page, n % 2 ? 0.65 : 0.1, 0.06 + 0.07 * Math.floor(n / 2))
      const before = await shots(page).count()
      await tapEvery(
        page,
        ms,
        Array.from({ length: times }, (_, i) => ({ x: x + i * px, y })),
      )
      await page.waitForTimeout(400)
      const name = `${times} taps, ${px} px apart, every ${ms} ms`
      wanted[name] = sets
      set[name] = (await shots(page).count()) - before
    }
    expect(set).toEqual(wanted)
  })

test('two clicks beside each other set two shots, a double click one', async ({ page }, info) => {
  test.skip(info.project.name === 'phone', 'a mouse')
  await openTarget(page)
  const { x, y } = await on(page, 0.1, 0.1)
  for (const [n, px] of [13, 40].entries()) {
    await page.mouse.click(x, y + n * 60)
    await page.waitForTimeout(150)
    await page.mouse.click(x + px, y + n * 60)
    await expect(shots(page), `${px} px apart`).toHaveCount(7 + 2 * n)
  }
  await page.mouse.dblclick(x, y + 120)
  await page.waitForTimeout(400)
  await expect(shots(page)).toHaveCount(10)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

/** The middle of the loupe's cross and its radius, on the screen. */
async function glassOf(page: Page) {
  const box = await loupe(page).locator('> circle').first().boundingBox()
  if (!box) throw new Error('no loupe')
  return { top: box.y, bottom: box.y + box.height, r: box.width / 2 }
}

test('a finger that drifts after a rest sets the shot at the cross; one held while the phone turns sets none', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await openTarget(page)
  const touch = await fingersOf(page)
  const from = await on(page, 0.25, 0.6)
  const to = { x: from.x + 4, y: from.y - 3 }
  await touch('touchStart', [from])
  await expect(loupe(page)).toBeVisible()
  const cross = () => loupe(page).locator('g[transform]').first().getAttribute('transform')
  const before = await cross()
  await touch('touchMove', [to])
  await expect.poll(cross).not.toBe(before)
  await touch('touchEnd', [])
  await expect(rows(page)).toHaveCount(6)
  const placed = await middleOf(shots(page).last())
  expect(Math.hypot(placed.x - to.x, placed.y - to.y)).toBeLessThan(0.5)

  for (const slides of [false, true]) {
    await page.setViewportSize({ width: 390, height: 844 })
    await target(page).scrollIntoViewIfNeeded()
    const held = await on(page, 0.3, 0.7)
    await touch('touchStart', [held])
    await expect(loupe(page)).toBeVisible()
    if (slides) await touch('touchMove', [{ x: held.x + 30, y: held.y }])
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(loupe(page)).toHaveCount(0)
    await touch('touchEnd', [])
    await expect(rows(page)).toHaveCount(6)
  }
})

test('a finger that rests on a shot sets a second one there; without a pointer the shot opens', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await openTarget(page)
  const { x: clientX, y: clientY } = await middleOf(shots(page).first())
  await shots(page).first().dispatchEvent('click', { clientX, clientY })
  await expect(page.getByRole('dialog', { name: 'Shot 1' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const touch = await fingersOf(page)
  await touch('touchStart', [await middleOf(shots(page).first())])
  await expect(loupe(page)).toBeVisible()
  await touch('touchEnd', [])
  await expect(rows(page)).toHaveCount(6)
  // longer than a click takes
  await page.waitForTimeout(700)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

/** Where `item` stands once it has stopped moving. */
async function restingBox(item: Locator) {
  let box = await item.boundingBox()
  await expect
    .poll(async () => {
      const was = box?.y
      box = await item.boundingBox()
      return box?.y === was
    })
    .toBe(true)
  if (!box) throw new Error('not on the page')
  return box
}

// the button that can lie over the target there
for (const [name, size, item] of [
  ['the sheet of a phone', { width: 390, height: 844 }, 'Change the sign of Y'],
  ['the window of a phone on its side', { width: 844, height: 390 }, 'Delete'],
] as const)
  test(`a finger that rests on a shot opens its editor and presses no button of it, in ${name}`, async ({
    page,
  }, info) => {
    test.skip(info.project.name === 'desktop', 'a finger')
    await page.setViewportSize(size)
    await openTarget(page)
    // in Add it sets a second shot there
    await chooseTool(page, 'Move')
    const names = () => shots(page).evaluateAll((es) => es.map((e) => e.getAttribute('aria-label')))
    const before = await names()
    const editor = page.getByRole('dialog')
    const under = editor.getByRole('button', { name: item, exact: true })
    const touch = await fingersOf(page)
    // so that the page can scroll the shot to any height
    await page.addStyleTag({ content: 'main { margin-block: 400px }' })
    await target(page).scrollIntoViewIfNeeded()

    // where the button will be: a tap on the shot opens the same editor
    await touch('touchStart', [await middleOf(shots(page).first())])
    await touch('touchEnd', [])
    await expect(under).toBeVisible()
    const button = await restingBox(under)
    await page.keyboard.press('Escape')
    await expect(editor).toHaveCount(0)

    // one that can lie over it goes there
    const middle = button.y + button.height / 2
    const over = ({ x }: At) => x > button.x && x + 3 < button.x + button.width
    const all = await Promise.all((await shots(page).all()).map(middleOf))
    const shot = shots(page).nth(all.findIndex(over))
    const { y } = await middleOf(shot)
    await page.evaluate((by) => window.scrollBy(0, by), y - middle)
    const at = await middleOf(shot)
    expect(Math.abs(at.y - middle)).toBeLessThan(5)
    expect(over(at)).toBe(true)

    await touch('touchStart', [at])
    // longer than a tap
    await page.waitForTimeout(400)
    await touch('touchMove', [{ x: at.x + 2, y: at.y }])
    await touch('touchEnd', [])
    // longer than a click takes, and than the editor takes to close
    await page.waitForTimeout(700)
    await expect(under).toBeVisible()
    await page.screenshot({ path: info.outputPath('editor.png') })
    await page.keyboard.press('Escape')
    await expect(editor).toHaveCount(0)
    expect(await names()).toEqual(before)
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
  })

test('no click follows a finger that placed, moved, boxed or was dropped; one follows a tap', async ({
  page,
}, info) => {
  test.skip(info.project.name === 'desktop', 'a finger')
  await openTarget(page)
  const touch = await fingersOf(page)
  const clicks = await clicksOf(page)
  /** The clicks after a finger that rests at `from` and lifts 8 px beside it, which may still be a tap to the browser. */
  const drag = async (from: At, before?: (to: At) => Promise<unknown>) => {
    const to = { x: from.x + 8, y: from.y }
    const was = clicks()
    await touch('touchStart', [from])
    await page.waitForTimeout(400)
    await touch('touchMove', [to])
    await before?.(to)
    await touch('touchEnd', [])
    await page.waitForTimeout(300)
    return clicks() - was
  }
  const free = () => on(page, 0.25, 0.75)
  const inMode = async (mode: Parameters<typeof tool>[1]) => {
    await chooseTool(page, mode)
    await target(page).scrollIntoViewIfNeeded()
  }

  expect.soft(await drag(await free()), 'placed').toBe(0)
  await expect(rows(page)).toHaveCount(6)
  const second = (to: At) => touch('touchStart', [to, { x: to.x, y: to.y - 90 }])
  expect.soft(await drag(await free(), second), 'a second finger').toBe(0)

  await inMode('Move')
  const name = await shots(page).last().getAttribute('aria-label')
  expect.soft(await drag(await middleOf(shots(page).last())), 'moved').toBe(0)
  await expect(shots(page).last()).not.toHaveAttribute('aria-label', name ?? '')

  await inMode('Delete')
  // the box takes the shot that the finger came down on
  const { x, y } = await middleOf(shots(page).last())
  const box = (to: At) => touch('touchMove', [{ x: to.x, y: y + 4 }])
  expect.soft(await drag({ x: x - 1, y: y - 1 }, box), 'boxed').toBe(0)
  await expect(rows(page)).toHaveCount(5)

  await inMode('Add')
  const turn = async () => {
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(loupe(page)).toHaveCount(0)
  }
  expect.soft(await drag(await free(), turn), 'turned').toBe(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await target(page).scrollIntoViewIfNeeded()

  const was = clicks()
  await touch('touchStart', [await free()])
  await touch('touchEnd', [])
  await expect.poll(clicks).toBe(was + 1)
})

test('a second finger beside the target drops what the first one began', async ({ page }, info) => {
  test.skip(info.project.name === 'desktop', 'two fingers')
  await openTarget(page)
  const touch = await fingersOf(page)
  const names = () =>
    target(page)
      .locator('[aria-label]')
      .evaluateAll((es) => es.map((e) => e.getAttribute('aria-label')))
  for (const mode of ['Add', 'Move', 'Delete', 'Set aim'] as const) {
    await chooseTool(page, mode)
    const below = whole(page)
    await below.scrollIntoViewIfNeeded()
    const before = await names()
    const second = await middleOf(below)
    // in Move and Delete on a shot
    const isOnShot = mode === 'Move' || mode === 'Delete'
    const thumb = isOnShot ? await middleOf(shots(page).first()) : await on(page, 0.3, 0.8)
    await touch('touchStart', [thumb])
    if (mode === 'Add') await expect(loupe(page)).toBeVisible()
    await touch('touchStart', [thumb, second])
    await expect(loupe(page)).toHaveCount(0)
    for (const by of [10, 20, 30])
      await touch('touchMove', [
        { x: thumb.x - by, y: thumb.y - by },
        { x: second.x + by, y: second.y + by },
      ])
    await touch('touchEnd', [])
    expect(await names()).toEqual(before)
  }
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled()
})

for (const [name, size] of [
  ['upright', { width: 390, height: 844 }],
  ['on its side', { width: 844, height: 390 }],
] as const)
  test(`the loupe is never under the bar at the top of a phone ${name}`, async ({ page }, info) => {
    test.skip(info.project.name === 'desktop', 'a finger')
    // first, as the side rail moves the target when it comes
    await page.setViewportSize(size)
    await openTarget(page)
    // the strip, or on a phone on its side, where the target stays below it, the header
    const upright = size.width < size.height
    const strip = upright ? page.locator('.stats-strip') : page.getByRole('banner')
    const barEnd = async () => {
      const box = await strip.boundingBox()
      return (box?.y ?? 0) + (box?.height ?? 0)
    }
    // the bar is pinned, then the top 60 px of the target go under it
    await target(page).evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 60))
    const end = await barEnd()
    await target(page).evaluate((el, top) => window.scrollBy(0, el.getBoundingClientRect().top - top), end - 60)
    const box = await target(page).boundingBox()
    if (upright) expect(box?.y).toBeCloseTo(end - 60, 0)
    else expect(box?.y).toBeGreaterThanOrEqual(end)
    const touch = await fingersOf(page)
    for (const under of [24, 94]) {
      const finger = { x: (box?.x ?? 0) + (box?.width ?? 0) * 0.2, y: end + under }
      await touch('touchStart', [finger])
      await expect(loupe(page)).toBeVisible()
      const glass = await glassOf(page)
      await page.screenshot({ path: info.outputPath(`bar-${under}.png`) })
      expect(glass.r).toBeGreaterThan(30)
      expect(glass.top).toBeGreaterThanOrEqual(end - 2)
      expect(glass.bottom).toBeLessThanOrEqual(size.height)
      await touch('touchEnd', [])
      await expect(loupe(page)).toHaveCount(0)
    }
  })

test('Tab stops once at the shots; the arrows go along them, and with Alt move one', async ({ page }, info) => {
  await openTarget(page)
  await shots(page).first().focus()
  await page.keyboard.press('ArrowRight')
  await expect(shots(page).nth(1)).toBeFocused()
  await page.keyboard.press('End')
  await expect(shots(page).last()).toBeFocused()
  const name = await shots(page).last().getAttribute('aria-label')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Alt+ArrowRight')
  await page.keyboard.press('Alt+Shift+ArrowUp')
  await expect(shots(page).last()).not.toHaveAttribute('aria-label', name ?? '')
  // one run of presses is one step
  await page.keyboard.press('ControlOrMeta+z')
  await expect(shots(page).last()).toHaveAttribute('aria-label', name ?? '')
  await page.keyboard.press('Tab')
  await expect(target(page).locator(':focus')).toHaveCount(0)
  await page.keyboard.press('Shift+Tab')
  await expect(shots(page).last()).toBeFocused()

  await chooseTool(page, 'Set aim')
  const aim = target(page).getByRole('button', { name: /^Point of aim: / })
  const was = await aim.getAttribute('aria-label')
  await aim.focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowRight')
  await expect(aim).not.toHaveAttribute('aria-label', was ?? '')
  await page.screenshot({ path: info.outputPath('aim.png') })
  await page.keyboard.press('Enter')
  await expect(tool(page, 'Set aim')).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await chooseTool(page, 'Set aim')
  await expect(aim).toHaveAttribute('aria-label', was ?? '')
})
