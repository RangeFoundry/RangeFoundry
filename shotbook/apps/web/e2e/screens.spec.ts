import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import type { Session } from '@rangefoundry/session-model'
import {
  changeHoles,
  fixture,
  goTo,
  groupAction,
  newPhoto,
  openDetails,
  openOldFile,
  openValues,
  pick,
  saveFile,
  showAll,
  start,
  startAtSession,
} from './app.ts'
import { discard } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

/** The step of every group in a saved file. */
const stepsOf = (text: string) =>
  JSON.parse(text).sessions.map((s: Session) => s.groups.map((g) => [g.id, g.step] as const))

/** The screens, each reached from the one before. */
const screens: [string, (page: Page) => Promise<void>][] = [
  ['sessions', async () => {}],
  ['session', async (page) => page.getByRole('link', { name: /14 November 2026/ }).click()],
  ['enter-shots', async (page) => page.getByRole('link', { name: 'Group 1' }).first().click()],
  ['target', async (page) => changeHoles(page)],
  [
    'photo',
    async (page) => {
      await showAll(page)
      await newPhoto(page)
      const chooser = page.waitForEvent('filechooser')
      await page.getByRole('button', { name: 'Choose photo' }).click()
      await (await chooser).setFiles(await facePhoto())
      await expect(page.getByRole('button', { name: /^Mark 1, / })).toBeVisible({ timeout: 30_000 })
      await expect(page.getByText('Searching')).toBeHidden({ timeout: 30_000 })
    },
  ],
  [
    'compare',
    async (page) => {
      await discard(page)
      await goTo(page, 'Compare')
      await pick(page, 'Sessions', /14 November/, /5 December/)
    },
  ],
  [
    'library',
    async (page) => {
      await goTo(page, 'Library')
      await page.getByRole('tab', { name: 'Target faces' }).click()
      await page.getByRole('textbox', { name: 'Search target faces' }).fill('50m rifle')
    },
  ],
  ['face', async (page) => page.getByRole('link', { name: '50m Rifle Target' }).click()],
  [
    'discipline',
    async (page) => page.getByRole('list', { name: 'Disciplines shot on this face' }).getByRole('link').first().click(),
  ],
  [
    'federation',
    async (page) =>
      page
        .getByRole('row', { name: /^Federation/ })
        .getByRole('link')
        .click(),
  ],
  [
    'cartridge',
    async (page) => {
      await goTo(page, 'Library')
      await page.getByRole('tab', { name: 'Cartridges' }).click()
      await page.getByRole('textbox', { name: 'Search cartridges' }).fill('300 win mag')
      await page.getByRole('link', { name: '300 Win. Mag.' }).click()
    },
  ],
  ['settings', async (page) => goTo(page, 'Settings')],
  [
    'guide',
    async (page) => {
      await page
        .getByRole('navigation', { name: 'Places' })
        .filter({ visible: true })
        .getByRole('link', { name: 'Guide' })
        .click()
      await expect(page.getByRole('heading', { name: 'Guides, step by step', level: 1 })).toBeVisible()
    },
  ],
  [
    'guide-score',
    async (page) => {
      await page.getByRole('link', { name: 'Score a target' }).click()
      await expect(page.getByRole('heading', { name: 'How a hole counts', level: 2 })).toBeVisible()
    },
  ],
]

for (const scheme of ['light', 'dark'] as const) {
  test(`every screen passes axe WCAG 2.2 AA (${scheme})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme: scheme })
    await start(page)
    await openOldFile(page, fixture)
    for (const [name, reach] of screens) {
      await reach(page)
      await page.waitForLoadState('networkidle')
      // let the catalogue and transitions settle before the scan and the picture
      await page.waitForTimeout(300)
      const scan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      expect(
        scan.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([])
      // one scroll area, no sideways scrolling of the page (WCAG 1.4.10)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(0)
      await page.screenshot({ path: info.outputPath(`${name}-${info.project.name}-${scheme}.png`), fullPage: true })
    }
  })
}

test('the library shows a tall target face whole: 300 by 630 mm paper, inside the window', async ({ page }, info) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('textbox', { name: 'Search target faces' }).fill('BDMP 1500 reduziert')
  await page.getByRole('link', { name: 'BDMP-Scheibe BDMP 1500 reduziert' }).click()
  const face = page.getByRole('group', { name: /BDMP 1500 reduziert/ })
  const box = await face.boundingBox()
  const paper = await face.locator('svg > rect').boundingBox()
  if (!box || !paper) throw new Error('the face has no box')
  expect(paper.width / paper.height).toBeCloseTo(300 / 630, 2)
  expect(Math.abs(paper.width - box.width) + Math.abs(paper.height - box.height)).toBeLessThan(1)
  expect(box.height).toBeLessThan(page.viewportSize()?.height ?? 0)
  await page.screenshot({ path: info.outputPath(`tall-face-${info.project.name}.png`) })
})

test('buttons and fields are at least 44 px high on the shot entry screen', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  // measure this screen, not the one it replaces
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  const heights = await page
    .locator(
      'main button:visible, main .link-line > a:visible, main input[type="text"]:visible, main input:not([type]):visible',
    )
    .evaluateAll((els) =>
      els.map((e) => [e.getAttribute('aria-label') ?? e.textContent ?? '', e.getBoundingClientRect().height] as const),
    )
  expect(heights.filter(([, h]) => h < 44)).toEqual([])
})

test('on a phone, six pins stand two by two above the target; no value is clipped', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone layout')
  const six = ['shots', 'score', 'extremeSpread', 'meanRadius', 'velocityMean', 'velocitySd']
  // the six pins on the first visit only: the clip check below pins every value
  await page.addInitScript((pins) => {
    if (localStorage.getItem('shotbook.pins') === null) localStorage.setItem('shotbook.pins', JSON.stringify(pins))
  }, six)
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  const strip = page.getByRole('region', { name: 'Pinned statistics' })
  await expect(strip).toBeInViewport()
  // all are seen at once, and the strip scrolls away with the page
  const tops = await strip
    .locator('.stats-strip-cells > *')
    .evaluateAll((cells) => cells.map((c) => Math.round(c.getBoundingClientRect().top)))
  expect(tops).toHaveLength(6)
  expect(new Set(tops).size).toBe(3)
  await expect(strip).toHaveCSS('position', 'static')

  // every value pinned, in metric and US units, at 390 and 320 px: no value or second line cut, in the card or the strip
  const every = [...six, 'cep', 'size', 'offset', 'velocityEs']
  // autosave runs 300 ms after a change; the reloads below read it
  await page.waitForTimeout(1000)
  for (const preset of ['metric-grams', 'us']) {
    await page.evaluate(
      ([pins, p]) => {
        localStorage.setItem('shotbook.pins', JSON.stringify(pins))
        localStorage.setItem('shotbook.units', JSON.stringify({ preset: p, overrides: {} }))
      },
      [every, preset] as const,
    )
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 })
      await page.reload()
      await openValues(page)
      await expect(page.getByText(preset === 'us' ? /^[\d.]+\s×\s[\d.]+\sin$/ : /^[\d.]+\s×\s[\d.]+\smm$/)).toHaveCount(
        2,
      )
      const clipped = await page
        .locator('[data-stat-value]')
        .evaluateAll((els) =>
          els
            .filter((e) => e.scrollWidth > e.clientWidth + 1)
            .map((e) => `${e.textContent} (${e.scrollWidth} > ${e.clientWidth})`),
        )
      expect(clipped, `${preset} at ${width} px`).toEqual([])
      expect(await page.locator('[data-stat-value]').count()).toBeGreaterThanOrEqual(every.length * 2)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBeLessThanOrEqual(0)
    }
  }
})

test('a group on a face shows its ring score', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  const card = await openValues(page)
  await expect(card.getByText('Score', { exact: true })).toBeVisible()
  await expect(card.getByText(/^\d+(\.\d)?$/).first()).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Shots', exact: true }).getByRole('columnheader', { name: 'Score' }),
  ).toBeVisible()
})

test('the score links to its guide, and Back returns to the group', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await openValues(page)
  await page.getByRole('link', { name: 'How scoring works' }).click()
  await expect(page.getByRole('heading', { name: 'Score a target', level: 1 })).toBeInViewport()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
})

test('a new screen names the tab and takes the focus, the first one does not, and Tab skips to the content', async ({
  page,
}) => {
  await start(page)
  await expect(page).toHaveTitle('Sessions, Shotbook by RangeFoundry')
  await expect(page.getByRole('heading', { level: 1 })).not.toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Skip to content' })).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeFocused()
  await goTo(page, 'Library')
  await expect(page).toHaveTitle('Library, Shotbook by RangeFoundry')
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeFocused()
})

test('deleting a group goes to its session and never shows the list of sessions on the way', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(page).toHaveTitle('Group 1, 14 November 2026, Shotbook by RangeFoundry')
  await page.evaluate(() => {
    const titles: string[] = []
    Reflect.set(window, 'titles', titles)
    new MutationObserver(() => titles.push(document.title)).observe(document.head, { childList: true, subtree: true })
  })
  await groupAction(page, 'Delete group')
  await page.getByRole('dialog', { name: 'Delete this group?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('link', { name: 'Group 2' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: 'Group 1' })).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  const titles = await page.evaluate(() => Reflect.get(window, 'titles'))
  expect(titles).toContain('14 November 2026, Shotbook by RangeFoundry')
  expect(titles).not.toContain('Sessions, Shotbook by RangeFoundry')
})

test('only the page itself is the current one, not the links to the pages above it', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(page.locator('header [aria-current], main a[aria-current]')).toHaveText([/^Group 1/])
})

test('the search of a picker stays in view over a long list', async ({ page }) => {
  await start(page)
  await startAtSession(page)
  await openDetails(page, 'shared')
  await page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: 'Cartridge' }).click()
  const sheet = page.getByRole('dialog', { name: 'Cartridge' })
  await sheet.getByRole('listitem').nth(40).scrollIntoViewIfNeeded()
  await expect(sheet.getByRole('searchbox')).toBeInViewport({ ratio: 1 })
})

test('an unknown address says so in the language of the user and leads to the sessions', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('shotbook.language', 'de'))
  await page.goto('./#/nowhere')
  await expect(page.getByRole('heading', { name: 'Seite nicht gefunden', level: 1 })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Sitzungen' }).click()
  await expect(page.getByRole('heading', { name: 'Sitzungen', level: 1 })).toBeVisible()
})

test('the charge step of a group in an older file shows nowhere, and is saved again after a change', async ({
  page,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByRole('link', { name: 'Group 3' }).first()).toBeVisible()
  await expect(page.getByText(/ladder|charge/i)).toHaveCount(0)
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await groupAction(page, 'Rename group')
  await page.getByRole('dialog').getByRole('textbox', { name: 'Name' }).fill('Cold group')
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveCount(1)
  await expect(page.getByText(/ladder|charge/i)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await goTo(page, 'Sessions')
  const text = await saveFile(page)
  expect(text).toContain('Cold group')
  expect(text).toContain('Charge (gr)')
  expect(stepsOf(text)).toEqual(stepsOf(readFileSync(fixture, 'utf8')))
})

test('the window for the name of a group passes axe and closes', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await groupAction(page, 'Rename group')
  const sheet = page.getByRole('dialog', { name: 'Rename group' })
  await sheet.getByRole('textbox', { name: 'Name' }).fill('Cold group')
  await page.waitForTimeout(300)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Cold group', level: 1 })).toBeVisible()
})
