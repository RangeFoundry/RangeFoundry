import { writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import { isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import {
  closeSetup,
  cutOff,
  doubleText,
  goTo,
  openFile,
  openSetup,
  pick,
  pickList,
  saveFile,
  sessionAction,
  start,
  withoutPickers,
} from './app.ts'
import { openSession } from './one-session.ts'

const day = (i: number) => new Date(Date.UTC(2026, 11, 6 - 7 * i)).toISOString().slice(0, 10)
/** On the steps of typed places: others are taken for measured ones, whose sizes are shown coarser. */
const onStep = (m: number) => Math.round(m * 1e6) / 1e6
const shots = (size: number, seed: number) =>
  Array.from({ length: 5 }, (_, i) => ({
    x: onStep(size * Math.cos(seed + i * 2.4)),
    y: onStep(size * Math.sin(seed + i * 1.7)),
  }))
const velocities = (seed: number) => Array.from({ length: 5 }, (_, i) => ({ velocity: 800 + ((seed + i * 7) % 12) }))

const inMetres = (mm: number[][]) => mm.map(([x = 0, y = 0]) => ({ x: x / 1000, y: y / 1000 }))

/** 60 sessions with 3 groups of 5 shots, one a week, the newest on 6 December 2026; the oldest at 50 m, all others at 100 m. */
function largeFile(info: TestInfo): string {
  const sessions = Array.from({ length: 60 }, (_, i) => ({
    id: `s${i}`,
    date: day(i),
    place: i % 2 === 0 ? 'Club range' : 'Quarry',
    cartridgeId: i === 40 ? '6-5-creedmoor' : '308-win',
    distance: i === 59 ? 50 : 100,
    groups: [1, 2, 3].map((n) => ({
      id: `g${n}`,
      name: `Group ${n}`,
      faceId: 'issf-50m-rifle',
      aim: { x: 0, y: 0 },
      shots: shots(0.004 + 0.002 * n, i + n),
      velocities: velocities(i + n),
    })),
  }))
  const path = info.outputPath('large.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  return path
}

async function openLarge(page: Page, info: TestInfo): Promise<void> {
  await start(page)
  await openFile(page, largeFile(info))
  await expect(page.getByRole('link', { name: /6 December 2026/ })).toBeVisible()
  await goTo(page, 'Compare')
}

/** An address of the compare screen with groups picked. */
const address = (...ids: string[]) => `./#/compare?pick=${encodeURIComponent(JSON.stringify(ids))}`
const removeA = (page: Page) => page.getByRole('button', { name: 'Remove A: Group 1' })
const newest: [RegExp, RegExp] = [/^6 December 2026/, /Group 1/]
const second: [RegExp, RegExp] = [/^29 November 2026/, /Group 2/]

test('two groups of a large file: the result is in view without scrolling, too few shots first', async ({
  page,
}, info) => {
  await openLarge(page, info)
  await pick(page, 'Groups', newest, second)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await expect(page.getByText('Too few shots to tell B apart from A.')).toBeInViewport({ ratio: 1 })
  await expect(page.getByText('Shot on different days')).toBeInViewport({ ratio: 1 })
  const row = page.getByRole('row', { name: /^Extreme spread \(mm\) [\d.]+ [\d.]+ [+−][\d.]+$/ })
  const picture = page.getByRole('group', { name: 'Shots of the compared groups' })
  const isPhone = info.project.name === 'phone'
  await expect(picture).toBeInViewport({ ratio: 1 })
  if (!isPhone) await expect(row).toBeInViewport({ ratio: 1 })
  // on a phone the picture stands before the values, also for a screen reader and the keyboard
  const isAfter = await picture.evaluate(
    (e, r) => {
      return r !== null && (e.compareDocumentPosition(r) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    },
    await row.elementHandle(),
  )
  expect(isAfter).toBe(isPhone)
  // the bottom bar covers the end of a phone, not the picture
  const bar = await page.getByRole('navigation', { name: 'Places' }).filter({ visible: true }).boundingBox()
  const box = await picture.boundingBox()
  if (isPhone) expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(bar?.y ?? 0)
  await page.screenshot({ path: info.outputPath('result.png') })
})

test('a group without a distance: the page says so and where to set it, not that the shots are too few', async ({
  page,
}, info) => {
  const group = { name: 'Group', aim: { x: 0, y: 0 }, shots: shots(0.004, 1) }
  const groups = [
    { ...group, id: 'g1', distance: 100 },
    { ...group, id: 'g2' },
  ]
  const path = info.outputPath('nowhere.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions: [{ id: 's', date: day(0), groups }] }))
  await start(page)
  await openFile(page, path)
  await page.goto(address('s/g1', 's/g2'))
  await expect(page.getByText(/^B: a group has no distance.* set Distance at the top\.$/)).toBeInViewport({ ratio: 1 })
  await expect(page.getByText(/^Too few/)).toHaveCount(0)
  // both of one day
  await expect(page.getByText('Shot on different days')).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('nowhere.png') })
})

test('a suggested distance is not called missing: Compare says to confirm it, and one tap in the setup does', async ({
  page,
}, info) => {
  const group = { aim: { x: 0, y: 0 }, faceId: 'issf-25m-precision-50m-pistol', cartridgeId: '9-mm-luger' }
  const groups = [
    { ...group, id: 'g1', name: 'Group 1', distance: 25, shots: shots(0.04, 1) },
    { ...group, id: 'g2', name: 'Group 2', shots: shots(0.05, 2) },
  ]
  const path = info.outputPath('suggested.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [{ id: 's', date: day(0), groups }] }))
  await start(page)
  await openFile(page, path)
  await page.goto(address('s/g1', 's/g2'))
  await expect(page.getByText(/^B: the distance of a group is only suggested/)).toBeVisible()
  // the size it knows is there
  await expect(page.getByRole('row', { name: /^Extreme spread \(mm\) [\d.]+ [\d.]+ –$/ })).toBeVisible()
  await page.goto('./#/sessions/s/groups/g2')
  await openSetup(page)
  await page.getByRole('button', { name: /^Confirm Distance: 25/ }).click()
  await closeSetup(page)
  await page.goto(address('s/g1', 's/g2'))
  await expect(page.getByRole('row', { name: /^Extreme spread/ })).toBeVisible()
  await expect(page.getByText(/only suggested/)).toHaveCount(0)
})

test('of four picks at two distances the size of a group without one shows its unit, whole and in view', async ({
  page,
}, info) => {
  const group = { aim: { x: 0, y: 0 }, faceId: 'issf-25m-precision-50m-pistol', cartridgeId: '9-mm-luger' }
  const groups = [
    { ...group, id: 'g1', name: 'Group 1', distance: 25, shots: shots(0.3, 1) },
    { ...group, id: 'g2', name: 'Group 2', distance: 50, shots: shots(0.9, 2) },
    { ...group, id: 'g3', name: 'Group 3', shots: shots(0.1, 3) },
    { ...group, id: 'g4', name: 'Group 4', shots: shots(0.21, 4) },
  ]
  // the narrowest phone in use
  if (info.project.name === 'phone') await page.setViewportSize({ width: 360, height: 640 })
  const path = info.outputPath('units.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [{ id: 's', date: day(0), groups }] }))
  await start(page)
  await openFile(page, path)
  await page.goto(address('s/g1', 's/g2', 's/g3', 's/g4'))
  const row = page.getByRole('row', { name: /^Extreme spread \(mrad\)/ })
  await expect(row).toBeVisible()
  const region = page.getByRole('region', { name: 'Compared values' })
  await page.screenshot({ path: info.outputPath('units.png'), fullPage: true })
  for (const i of [2, 3]) {
    const cell = row.getByRole('cell').nth(i)
    await expect(cell).toHaveText(/^\d{3}\.\d\d mm$/)
    // both lines of the text end before the edge of the table
    const over = await cell.evaluate(
      (e, edge) => {
        const range = document.createRange()
        range.selectNodeContents(e)
        return Math.max(...[...range.getClientRects()].map((r) => r.right)) - (edge?.getBoundingClientRect().right ?? 0)
      },
      await region.elementHandle(),
    )
    expect(over).toBeLessThanOrEqual(0)
  }
  // the longest names of the rows
  await page.goto('./#/settings')
  await page.getByRole('combobox', { name: 'Language' }).click()
  await page.getByRole('option', { name: 'Español' }).click()
  const t = await loadTranslate('es')
  await expect(page.getByRole('heading', { name: t('nav.settings'), level: 1 })).toBeVisible()
  await page.goto(address('s/g1', 's/g2', 's/g3', 's/g4'))
  const table = page.getByRole('region', { name: t('compare.compared') })
  await expect(table).toBeVisible()
  expect(await table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
})

test('a difference that rests on one stray shot names it below the sentence, and stays shaded', async ({
  page,
}, info) => {
  const group = { aim: { x: 0, y: 0 }, distance: 100 }
  // mm; the second group is a little wider, and only with its shot 4 does it show
  const first = [
    [14, 12],
    [-5, -3],
    [11, -11],
    [-4, 4],
    [11, 1],
    [3, -3],
    [4, 2],
    [-14, 6],
    [-15, 17],
    [0, -3],
    [0, -1],
    [9, 7],
  ]
  const wider = [
    [-6, -4],
    [-18, 2],
    [15, 15],
    [80, 0],
    [18, 7],
    [-17, 4],
    [-4, -13],
    [-12, 5],
    [-1, -30],
    [1, -7],
    [9, 12],
    [-15, -4],
  ]
  const groups = [
    { ...group, id: 'g1', name: 'Group 1', shots: inMetres(first) },
    { ...group, id: 'g2', name: 'Group 2', shots: inMetres(wider) },
  ]
  const path = info.outputPath('stray.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions: [{ id: 's', date: day(0), groups }] }))
  await start(page)
  await openFile(page, path)
  await page.goto(address('s/g1', 's/g2'))
  await expect(page.getByText('B is wider than A.')).toBeInViewport({ ratio: 1 })
  await expect(page.getByText(/^CEP: shot 4 of Group 2 \(B\) lies far from the others/)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('row', { name: /^CEP .*\(meaningful\)$/ })).toBeVisible()
  // the picture has it too, with a ring
  const target = await page.getByRole('group', { name: 'Shots of the compared groups' }).boundingBox()
  const ringed = await page.locator('[data-stray]').boundingBox()
  expect(ringed?.x).toBeGreaterThan(target?.x ?? Number.POSITIVE_INFINITY)
  expect((ringed?.x ?? 0) + (ringed?.width ?? 0)).toBeLessThan((target?.x ?? 0) + (target?.width ?? 0))
  await page.screenshot({ path: info.outputPath('stray.png') })
  await page.goto(address('s/g2', 's/g1'))
  await expect(page.getByText(/^CEP: shot 4 of Group 2 \(A\)/)).toBeVisible()
})

test('the first screen offers pairs, and one tap compares them', async ({ page }, info) => {
  await openLarge(page, info)
  const pairs = page.getByRole('region', { name: 'Compare right away' }).getByRole('button')
  await expect(pairs).toHaveCount(3)
  for (const pair of await pairs.all()) await expect(pair).toBeInViewport({ ratio: 1 })
  const first = pairs.filter({ hasText: 'Same cartridge, target face and distance' })
  await expect(first).toContainText(/A: Group 3\s*29 November 2026.*B: Group 3\s*6 December 2026/)
  await first.click()
  await expect(page.getByRole('button', { name: 'Remove A: Group 3' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'B − A' })).toBeInViewport()
  await expect(pairs).toHaveCount(0)
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY')
})

test('pairs are offered without the disciplines too, but not while they load', async ({ page }, info) => {
  const settled = Promise.withResolvers<undefined>()
  await page.route('**/assets/disciplines-*.js', async (route) => {
    await settled.promise
    await route.abort()
  })
  await page.route('**/assets/cartridges-*.js', (route) => route.abort())
  await openLarge(page, info)
  const pairs = page.getByRole('region', { name: 'Compare right away' }).getByRole('button')
  await expect(page.getByText(/The catalogue could not be loaded/)).toBeVisible()
  await expect(pairs).toHaveCount(0)
  settled.resolve(undefined)
  await expect(pairs).toHaveCount(3)
})

test('at 320 px a long name leaves the date of a pair in view', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the width is set here')
  const group = {
    id: 'g',
    name: 'The longest name a group can have, with a new load, another scope and the wind from the left side now',
    cartridgeId: '308-win',
    faceId: 'issf-50m-rifle',
    distance: 100,
    aim: { x: 0, y: 0 },
    shots: shots(0.006, 1),
  }
  const sessions = ['a', 'b'].map((id, i) => ({ id, date: day(i), place: 'Club range', groups: [group] }))
  const path = info.outputPath('names.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await start(page)
  await openFile(page, path)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(address())
  const pair = page.getByRole('region', { name: 'Compare right away' }).getByRole('button')
  for (const date of ['29 November 2026', '6 December 2026']) {
    const below = await pair.getByText(date).evaluate((e, words) => {
      const part = [...e.childNodes].find((node) => node.textContent?.includes(words))
      const range = document.createRange()
      if (part) range.selectNode(part)
      return range.getBoundingClientRect().bottom - e.getBoundingClientRect().bottom
    }, date)
    expect(below).toBeLessThanOrEqual(1)
  }
})

test('at 320 px two groups of one session can be told apart by their names, and the day stands once', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone', 'the width is set here')
  const group = { cartridgeId: '308-win', faceId: 'issf-50m-rifle', distance: 100, aim: { x: 0, y: 0 } }
  const groups = [1, 2].map((n) => ({ ...group, id: `g${n}`, name: `Gruppe ${n}`, shots: shots(0.006, n) }))
  const path = info.outputPath('one.shotbook.json')
  const sessions = [{ id: 's', date: day(0), place: 'Club range', groups }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await start(page)
  await openFile(page, path)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(address())
  const pair = page.getByRole('region', { name: 'Compare right away' }).getByRole('button')
  for (const name of ['A: Gruppe 1', 'B: Gruppe 2']) {
    const text = pair.getByText(name, { exact: true })
    expect(await text.evaluate((e) => e.scrollWidth - e.clientWidth), name).toBeLessThanOrEqual(0)
  }
  await expect(pair).toContainText(/^(?!.*6 December 2026.*6 December 2026).*6 December 2026/)
})

test('on a low screen the picture keeps a width, and the text of its grid the size of the others', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone', 'the size is set here')
  await openLarge(page, info)
  await page.goto(address('s0/g1', 's1/g2'))
  const picture = page.getByRole('group', { name: 'Shots of the compared groups' })
  const heightOf = (text: RegExp) =>
    picture
      .getByText(text)
      .first()
      .evaluate((e) => e.getBoundingClientRect().height)
  for (const size of [
    { width: 320, height: 568 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(size)
    await expect.poll(async () => (await picture.boundingBox())?.width).toBeGreaterThanOrEqual(200)
    await expect.poll(async () => (await heightOf(/^□ = /)) - (await heightOf(/^CEP A /))).toBeGreaterThan(-1)
  }
})

test('Back and reload keep the picks, and one Back leaves the screen', async ({ page }, info) => {
  await openLarge(page, info)
  await pick(page, 'Groups', newest, second)
  await goTo(page, 'Library')
  await page.goBack()
  // the older one is A, though it was picked last
  const older = page.getByRole('button', { name: 'Remove A: Group 2' })
  await expect(older).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove B: Group 1' })).toBeVisible()
  // autosave runs 300 ms after a change; the reload reads it
  await page.waitForTimeout(1000)
  await page.reload()
  await expect(older).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'B − A' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Statistics', level: 1 })).toBeVisible()
})

test('sessions are kept in the address too', async ({ page }, info) => {
  await openLarge(page, info)
  await pick(page, 'Sessions', /^6 December/, /^29 November/)
  await expect(page).toHaveURL(/kind=sessions/)
  await goTo(page, 'Library')
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Remove B: 6 December 2026' })).toBeVisible()
  await page.getByText('How this is worked out').click()
  await expect(page.getByText(/^Sizes and the velocity SD of a session are within its groups/)).toBeVisible()
})

test('sizes are lengths at one distance, else angles with the reason', async ({ page }, info) => {
  await openLarge(page, info)
  const reason = page.getByText('Different distances, so sizes are angles.')
  await page.goto(address('s0/g1', 's1/g1'))
  await expect(page.getByRole('row', { name: /^Mean radius \(mm\) [\d.]+/ })).toBeVisible()
  await expect(reason).toHaveCount(0)
  await page.goto(address('s0/g1', 's59/g1'))
  await expect(page.getByRole('row', { name: /^Mean radius \(mrad\) [\d.]+/ })).toBeVisible()
  await expect(reason).toBeInViewport()
  await expect(page.getByText(/^□ = [\d.]+ mrad$/)).toBeAttached()
  await page.goto(address('s0/g1', 's1/g1', 's2/g2', 's3/g3'))
  await expect(page.getByRole('rowheader', { name: 'Mean radius (mm)' })).toBeVisible()
  const region = page.getByRole('region', { name: 'Compared values' })
  expect(await region.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
})

test('sizes in inches have 3 decimals, in the list and in the table', async ({ page }, info) => {
  await page.addInitScript(() =>
    localStorage.setItem('shotbook.units', JSON.stringify({ preset: 'us', overrides: {} })),
  )
  await openLarge(page, info)
  await expect((await pickList(page)).getByText(/^5 shots · \.\d{3} in$/).first()).toBeVisible()
  await page.goto(address('s0/g1', 's1/g1'))
  await expect(page.getByRole('row', { name: /^Extreme spread \(in\) \.\d{3} \.\d{3} [+−]?\.\d{3}$/ })).toBeVisible()
})

test('a deleted pick and an unknown address are left out', async ({ page }, info) => {
  await openLarge(page, info)
  await pick(page, 'Groups', newest, second)
  const kept = page.url()
  await goTo(page, 'Sessions')
  await sessionAction(page, '6 December 2026', 'Delete')
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await page.goto(kept)
  await expect(page.getByText('A pick was not found on this device, so it is left out.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Group 2' })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  // the next pick drops it from the address
  await pick(page, 'Groups', [/^22 November 2026/, /Group 1/])
  await expect(page.getByRole('columnheader', { name: 'B − A' })).toBeVisible()
  await expect(page.getByText(/^A pick was not found/)).toHaveCount(0)
  for (const search of [
    'pick=5',
    'pick=%7B%22a%22%3A1%7D&kind=x',
    'pick=%5B1%2Cnull%2C%22no%22%5D',
    'kind=sessions&pick=%5B',
  ]) {
    await page.goto(`./#/compare?${search}`)
    await expect(page.getByText(/^Pick 2 to 4/).first()).toBeVisible()
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0)
  }
})

test('the list finds a group by its cartridge, place and date, and takes four', async ({ page }, info) => {
  await openLarge(page, info)
  const sheet = await pickList(page)
  const boxes = sheet.getByRole('checkbox')
  // the first of 180 rows, and more once the end of them is in view
  await expect(boxes).toHaveCount(50)
  await sheet.getByText(/^130 more/).scrollIntoViewIfNeeded()
  await expect(boxes).toHaveCount(100)
  const search = sheet.getByRole('searchbox')
  await search.fill('creedmoor')
  await expect(boxes).toHaveCount(3)
  for (const typed of ['6.12.2026', '06.12.2026']) {
    await search.fill(typed)
    await expect(boxes).toHaveCount(3)
    await expect(sheet.getByRole('group').first()).toHaveAccessibleName(/^6 December 2026/)
  }
  // 308 is the cartridge of 59 sessions; 16 and 223 are not "Group 1, 6 December" and 22 March
  for (const [typed, count] of [
    ['16', 0],
    ['308', 177],
    ['223', 0],
  ] as const) {
    await search.fill(typed)
    await expect(boxes).toHaveCount(Math.min(count, 50))
    if (count > 50) await expect(sheet.getByText(`${count - 50} more`)).toBeAttached()
  }
  await search.fill('quarry november 2026')
  await expect(boxes).toHaveCount(9)
  for (const n of [0, 1, 2, 3]) await boxes.nth(n).check()
  await expect(sheet.getByText('4 of 4 picked')).toBeInViewport({ ratio: 1 })
  await expect(boxes.nth(4)).toBeDisabled()
  await search.fill('nowhere')
  await expect(sheet.getByText('Nothing found')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Clear search' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Clear', exact: true }).click()
  await expect(sheet.getByText('0 of 4 picked')).toBeVisible()
})

test('groups shot with a pellet are found, compared and saved', async ({ page }, info) => {
  const groups = [1, 2].map((n) => ({
    id: `g${n}`,
    name: `Group ${n}`,
    faceId: 'issf-10m-air-rifle',
    aim: { x: 0, y: 0 },
    shots: shots(0.001 * n, n),
  }))
  const session = { id: 'air', date: day(0), cartridgeId: '4-5-mm-diabolo', distance: 10, groups }
  const path = info.outputPath('air.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions: [session] }))
  await start(page)
  await openFile(page, path)
  expect(JSON.parse(await saveFile(page)).sessions[0].cartridgeId).toBe('4-5-mm-diabolo')
  await page.goto(address('air/g1', 'air/g2'))
  await expect(page.getByRole('row', { name: /^Extreme spread/ })).toBeVisible()
  const sheet = await pickList(page)
  await sheet.getByRole('searchbox').fill('diabolo')
  await expect(sheet.getByRole('checkbox')).toHaveCount(2)
})

test('a pick is removed with its button, and what goes with the other is one tap away', async ({ page }, info) => {
  await openLarge(page, info)
  await page.goto(address('s0/g1', 's1/g2'))
  await removeA(page).click()
  await expect(page.getByRole('button', { name: 'Remove Group 2' })).toBeVisible()
  // the focus moves to what stays
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY')
  const offers = page.getByRole('region', { name: 'From other sessions' })
  await expect(offers.getByText('Same cartridge, target face and distance')).toBeVisible()
  await offers.getByRole('button').first().click()
  await expect(page.getByRole('button', { name: 'Remove A: Group 2' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'B − A' })).toBeVisible()
})

test('of its session five groups are offered, each with what tells it from the pick, and the list has all', async ({
  page,
}, info) => {
  const groups = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    groupOf(n, { distance: 100, cartridgeId: n === 3 ? '6-5-creedmoor' : '308-win' }),
  )
  await openSession(page, info, groups)
  await page.goto(address('s/g1'))
  const offers = page.getByRole('region', { name: 'From this session' }).getByRole('button')
  await expect(offers).toHaveText([
    /^Group 2 +›$/,
    /^Group 3 6[.,]5\sCreedmoor +›$/,
    /^Group 4/,
    /^Group 5/,
    /^Group 6/,
  ])
  const sheet = await pickList(page)
  await expect(sheet.getByRole('checkbox')).toHaveCount(8)
  await sheet.getByRole('checkbox', { name: /Group 8/ }).check()
  await sheet.getByRole('button', { name: 'Compare', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Remove B: Group 8' })).toBeVisible()
})

test('a session is compared with an earlier one of its discipline in one tap, the older as A', async ({
  page,
}, info) => {
  const rifle = { faceId: 'issf-10m-air-rifle', disciplineId: 'issf-10m-air-rifle', cartridgeId: '4-5-mm-diabolo' }
  /** So many targets of 10 shots, each `x` m beside the middle. */
  const targets = (n: number, x: number) =>
    Array.from({ length: n }, (_, i) => ({
      ...oneShot(`g${i}`, x, rifle),
      shots: Array.from({ length: 10 }, () => ({ x, y: 0 })),
    }))
  const sessions = [
    { id: 'new', date: day(0), name: 'Final', groups: targets(6, 0) },
    { id: 'part', date: day(1), groups: targets(2, 0) },
    { id: 'old', date: day(2), groups: targets(6, 0.0026) },
  ]
  const path = info.outputPath('discipline.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 7, sessions }))
  await start(page)
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /6 December 2026/ })).toBeVisible()
  // a part of the programme says so, and is not offered
  await page.goto('./#/compare?kind=sessions&pick=["part"]')
  await expect(page.getByText(/of\s654\.0 · incomplete$/)).toBeVisible()
  await page.goto('./#/compare?kind=sessions&pick=["new"]')
  const offers = page.getByRole('region', { name: 'Compare with an earlier session' }).getByRole('button')
  await expect(offers).toHaveCount(1)
  await expect(offers).toContainText(/22 November 2026.*594\.0 of 654\.0/)
  await offers.click()
  await expect(page.getByRole('button', { name: 'Remove A: 22 November 2026' })).toBeVisible()
  await expect(page.getByRole('row', { name: 'Score (of 654.0) 594.0 654.0 +60.0' })).toBeVisible()
})

test('with one session the screen points to its groups', async ({ page }, info) => {
  await start(page)
  const path = info.outputPath('one.shotbook.json')
  const group = { name: 'Group', aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0 }] }
  const sessions = [{ id: 's', date: '2026-11-14', distance: 50, groups: ['a', 'b'].map((id) => ({ ...group, id })) }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await page.goto('./#/compare?kind=sessions')
  await expect(page.getByText(/^Only one session so far. Switch to Groups/).first()).toBeVisible()
  await pickList(page).then((list) => list.getByText('Groups', { exact: true }).click())
  await expect(page.getByText(/^Pick 2 to 4/).first()).toBeVisible()
})

test('with one session of one group the screen asks for another group', async ({ page }, info) => {
  await start(page)
  const path = info.outputPath('single.shotbook.json')
  const group = { id: 'a', name: 'Group', aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0 }] }
  const sessions = [{ id: 's', date: '2026-11-14', distance: 50, groups: [group] }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await page.goto('./#/compare?kind=sessions')
  await expect(page.getByText(/^Only one group so far/).first()).toBeVisible()
  await expect(page.getByText(/^Only one session/)).toHaveCount(0)
})

test('of an address with five picks the first four are compared, and the page says so', async ({ page }, info) => {
  await openLarge(page, info)
  await page.goto(address('s0/g1', 's1/g1', 's2/g1', 's3/g1', 's4/g1'))
  await expect(page.getByText('Only the first 4 picks are compared.')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(4)
  await removeA(page).click()
  await expect(page.getByText('Only the first 4 picks are compared.')).toHaveCount(0)
})

test('Back closes the sheet and keeps the picks', async ({ page }, info) => {
  await openLarge(page, info)
  const sheet = await pickList(page)
  for (const n of [0, 1]) await sheet.getByRole('checkbox').nth(n).check()
  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(removeA(page)).toBeVisible()
  // the button that opened it is gone, so the focus is on what took its place: Tab goes on to the picks
  await expect(page.locator('div:focus').getByRole('button', { name: /^Remove A/ })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(removeA(page)).toBeFocused()
  // a button that stays has it back
  await pickList(page)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Change selection' })).toBeFocused()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Statistics', level: 1 })).toBeVisible()
})

test('Back closes the sheet too after an address typed into the open app', async ({ page }, info) => {
  await openLarge(page, info)
  await goTo(page, 'Library')
  await page.evaluate((hash) => {
    window.location.hash = hash
  }, address('s0/g1').slice(3))
  const sheet = await pickList(page)
  await sheet
    .getByRole('checkbox', { name: /Group 2/ })
    .first()
    .check()
  await page.goBack()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(2)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible()
})

test('on a phone 320 px wide the table fits, and long names leave the result in view', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the width is set here')
  await start(page)
  const path = info.outputPath('long.shotbook.json')
  const sessions = [0, 1, 2, 3].map((i) => ({
    id: `s${i}`,
    date: day(i),
    place: 'Municipal shooting range of the old quarry behind the northern forest',
    distance: 100,
    groups: [
      {
        id: 'g',
        name: `Load ${i} with 42.5 grains and the long seating depth`,
        faceId: 'issf-50m-rifle',
        aim: { x: 0, y: 0 },
        shots: shots(0.01, i),
        velocities: velocities(i),
      },
    ],
  }))
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /6 December 2026/ })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 568 })
  const region = page.getByRole('region', { name: 'Compared values' })
  const barTop = async () =>
    (await page.getByRole('navigation', { name: 'Places' }).filter({ visible: true }).boundingBox())?.y
  for (const n of [2, 4]) {
    await page.goto(address(...sessions.slice(0, n).map((s) => `${s.id}/g`)))
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(n)
    // four scroll sideways beside their names, which stay
    if (n === 2) expect(await region.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0)
    const name = region.getByRole('rowheader', { name: /^Mean radius/ })
    const left = (await name.boundingBox())?.x
    await region.evaluate((e) => e.scrollTo({ left: e.scrollWidth }))
    expect((await name.boundingBox())?.x).toBe(left)
    await region.evaluate((e) => e.scrollTo({ left: 0 }))
    // the sentence on top ends above the bottom bar
    const seen = page.getByText(/^Too few shots to tell/)
    const box = await seen.boundingBox()
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual((await barTop()) ?? 0)
  }
  const line = page.getByRole('switch', { name: 'Only differences' })
  expect((await line.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  await line.click()
  await expect(line).toBeChecked()
  await doubleText(page)
  expect(await cutOff(page.getByRole('button', { name: 'Change selection' }))).toEqual([0])
})

/** What a heading of a table in `main` does that is hard to read: a word broken inside, or more than two lines. */
const badHeads = (page: Page): Promise<string[]> =>
  page.getByRole('main').evaluate((main) => {
    return [...main.querySelectorAll('th')].flatMap((head) => {
      // each word with the tops of the lines it is on
      const words: { word: string; tops: number[] }[] = []
      const texts = document.createTreeWalker(head, NodeFilter.SHOW_TEXT)
      while (texts.nextNode()) {
        const text = texts.currentNode
        for (const { 0: word, index } of (text.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange()
          range.setStart(text, index)
          range.setEnd(text, index + word.length)
          const tops = [...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))
          words.push({ word, tops: [...new Set(tops)] })
        }
      }
      const broken = words.filter((w) => w.tops.length > 1).map((w) => `${w.word} is broken`)
      const lines = new Set(words.flatMap((w) => w.tops)).size
      return lines > 2 ? [...broken, `${head.textContent} has ${lines} lines`] : broken
    })
  })

/** A session of four groups. */
function groupsFile(info: TestInfo): string {
  const groups = [0, 1, 2, 3].map((i) => ({
    id: `g${i}`,
    name: `G${i}`,
    distance: 100,
    faceId: 'issf-50m-rifle',
    aim: { x: 0, y: 0 },
    shots: shots(0.01, i),
    velocities: velocities(i),
  }))
  const path = info.outputPath('groups.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions: [{ id: 's', date: day(0), groups }] }))
  return path
}

for (const locale of Object.keys(languageNames).filter(isLanguage))
  test.describe(`in ${locale}`, () => {
    test.use({ locale })
    test('no table breaks a word of a heading, with two picks or four, nor the table of a session', async ({
      page,
    }, info) => {
      await withoutPickers(page)
      await page.goto('./')
      const t = await loadTranslate(locale)
      const chooser = page.waitForEvent('filechooser')
      await page
        .getByRole('main')
        .getByRole('button', { name: t('file.open') })
        .first()
        .click()
      await (await chooser).setFiles(groupsFile(info))
      await expect(page.getByRole('main').getByRole('link').first()).toBeVisible()
      const { height = 800, width = 1280 } = page.viewportSize() ?? {}
      const places = [
        address('s/g0', 's/g1'),
        address('s/g0', 's/g1', 's/g2', 's/g3'),
        // on a phone its groups are cards
        ...(width < 600 ? [] : ['./#/sessions/s']),
      ]
      for (const place of places) {
        await page.goto(place)
        const table = page.getByRole('main').getByRole('table', { includeHidden: true })
        await expect(table.first()).toBeAttached()
        await page.locator('main details').evaluateAll((all) => all.forEach((d) => d.setAttribute('open', '')))
        for (const w of width < 600 ? [320, 390] : [1280]) {
          await page.setViewportSize({ width: w, height })
          await expect.poll(() => badHeads(page), `${place} at ${w} px`).toEqual([])
        }
      }
    })
  })

for (const scheme of ['light', 'dark'] as const)
  test(`the sheet and four picks pass axe WCAG 2.2 AA (${scheme})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: scheme })
    await openLarge(page, info)
    const scan = async (name: string) => {
      // let the sheet settle before the scan and the picture
      await page.waitForTimeout(400)
      await page.screenshot({ path: info.outputPath(`${name}-${scheme}.png`) })
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
    }
    await scan('empty')
    await page.goto(address('s0/g1', 's1/g1', 's2/g2', 's59/g3'))
    await scan('four')
    await pickList(page)
    await scan('sheet')
  })

/** Shots on bulls 3 and 17 of BDS Z18, `off` m beside their middles, and one on a sighting bull. */
const onSheet = (off: number) => [
  { x: 0.05715 + off, y: 0.17145 },
  { x: -off, y: 0 },
  { x: -0.19935 + 0.02, y: 0.17145 },
]

test('a sheet of several bulls: each shot counts from its bull, sighting shots for nothing', async ({ page }, info) => {
  const groups = [0.001, 0.003].map((off, i) => ({
    id: `g${i + 1}`,
    name: `Group ${i + 1}`,
    faceId: 'bds-z18-pg',
    aim: { x: 0, y: 0 },
    shots: onSheet(off),
  }))
  const session = { id: 's', date: day(0), cartridgeId: '308-win', distance: 100, groups }
  const path = info.outputPath('bulls.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions: [session] }))
  await start(page)
  await openFile(page, path)
  await goTo(page, 'Compare')
  await expect((await pickList(page)).getByText('2 shots · 2.00 mm')).toBeVisible()
  await page.goto(address('s/g1', 's/g2'))
  await expect(page.getByRole('row', { name: /^Extreme spread \(mm\) 2\.00 6\.00 \+4\.00$/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Points per shot 10\.00 / })).toBeVisible()
  await expect(page.getByRole('row', { name: /^Shots 2 2/ })).toBeVisible()
})

/** A group of one shot `x` m beside the middle. */
const oneShot = (id: string, x: number, more: object) => {
  return { id, name: id, aim: { x: 0, y: 0 }, distance: 10, shots: [{ x, y: 0 }], ...more }
}

test('points per shot in whole rings for all, and in tenths where every target of a session has them', async ({
  page,
}, info) => {
  const rifle = { faceId: 'issf-10m-air-rifle', disciplineId: 'issf-10m-air-rifle', cartridgeId: '4-5-mm-diabolo' }
  const pistol = { faceId: 'bds-z9-25m-kurzwaffe', disciplineId: 'bds-1201', cartridgeId: '9-mm-luger' }
  const sessions = [
    { id: 'both', date: day(0), groups: [oneShot('rifle', 0, rifle), oneShot('pistol', 0, pistol)] },
    { id: 'issf', date: day(1), groups: [oneShot('rifle', 0.0026, rifle)] },
    { id: 'issf-2', date: day(2), groups: [oneShot('rifle', 0, rifle)] },
    { id: 'dsb', date: day(3), groups: [oneShot('rifle', 0, { ...rifle, disciplineId: 'dsb-gewehr-10m' })] },
  ]
  const path = info.outputPath('both.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions }))
  await start(page)
  await openFile(page, path)
  const whole = page.getByRole('row', { name: /^Points per shot \d/ })
  const tenths = page.getByRole('row', { name: /^Points per shot \(in tenths\)/ })
  const compared = (...ids: string[]) =>
    page.goto(`./#/compare?kind=sessions&pick=${encodeURIComponent(JSON.stringify(ids))}`)
  await compared('both', 'issf')
  await expect(whole).toHaveAccessibleName('Points per shot 10.00 9.00 −1.00')
  await expect(tenths).toHaveAccessibleName('Points per shot (in tenths) – 9.90 –')
  await page.screenshot({ path: info.outputPath('both.png'), fullPage: true })
  // one counts whole rings, the other tenths
  await compared('dsb', 'issf')
  await expect(whole).toHaveAccessibleName('Points per shot 10.00 9.00 −1.00')
  await expect(tenths).toHaveAccessibleName('Points per shot (in tenths) 10.90 9.90 −1.00')
  // both count tenths
  await compared('issf-2', 'issf')
  await expect(tenths).toHaveAccessibleName('Points per shot (in tenths) 10.90 9.90 −1.00')
  await expect(whole).toHaveCount(0)
})

const groupOf = (n: number, own: object = {}) => ({
  id: `g${n}`,
  name: `Group ${n}`,
  aim: { x: 0, y: 0 },
  shots: shots(0.005, n),
  ...own,
})

test('held sideways a phone shows rows to pick and the button; a group without a shot is not offered', async ({
  page,
}, info) => {
  await start(page)
  const session = { id: 's', date: day(0), groups: [groupOf(1), groupOf(2), groupOf(3, { shots: [] })] }
  const path = info.outputPath('low.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions: [session] }))
  await openFile(page, path)
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('./#/compare')
  const sheet = await pickList(page)
  await expect(sheet.getByRole('checkbox')).toHaveCount(2)
  // the sheet has come to rest
  await sheet.getByRole('checkbox').first().click({ trial: true })
  // a tap would scroll to a row that the bar covers
  for (const row of await sheet.getByRole('checkbox').all()) {
    await expect(row).toBeInViewport({ ratio: 1 })
    const before = await sheet.getByRole('searchbox').boundingBox()
    await row.check()
    expect(await sheet.getByRole('searchbox').boundingBox()).toEqual(before)
  }
  const compare = sheet.getByRole('button', { name: 'Compare', exact: true })
  await expect(compare).toBeInViewport({ ratio: 1 })
  await compare.click()
  await expect(page.getByRole('row', { name: /^Extreme spread/ })).toBeVisible()
})
