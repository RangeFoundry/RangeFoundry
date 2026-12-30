import { writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { loadTranslate, pickLanguage } from '@rangefoundry/shotbook-texts'
import {
  fixture,
  goTo,
  openDetails,
  openFile,
  openOldFile,
  openSetup,
  readQuestion,
  start,
  startAtSession,
  startSession,
} from './app.ts'

/** Opens what is folded under `name` on the page of a cartridge. */
const unfold = (page: Page, name: string) =>
  page.getByRole('button', { name: new RegExp(`^${name}`), expanded: false }).click()

test('from the list to a cartridge and back', async ({ page }) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('textbox', { name: 'Search cartridges' }).fill('308 winchester')
  await page.getByRole('link', { name: '308 Win.' }).click()
  await expect(page).toHaveURL(/#\/library\/cartridges\/308-win$/)
  await expect(page.getByRole('heading', { name: '308 Win.', level: 1 })).toBeVisible()
  await expect(page.getByText('Also called 308 Winchester, 7,62 x 51')).toBeVisible()

  // the whole drawing is in the window's width
  const drawing = page.getByRole('img', { name: 'Side view of 308 Win.' })
  const box = await drawing.boundingBox()
  expect(box && box.x >= 0 && box.x + box.width <= (page.viewportSize()?.width ?? 0)).toBe(true)
  await expect(page.getByRole('row', { name: 'L3 Case length 51.18 mm' })).toBeVisible()
  await unfold(page, 'All dimensions')
  await expect(page.getByRole('row', { name: /Shoulder diameter 11\.53 mm/ })).toBeVisible()

  // a tap on a dimension says what it is
  await drawing.getByText('L3 51.18').click()
  await expect(page.getByText('L3: Case length, 51.18 mm')).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible()
  // the list is as it was left
  await expect(page.getByRole('textbox', { name: 'Search cartridges' })).toHaveValue('308 winchester')
  await page.getByRole('textbox', { name: 'Search cartridges' }).fill('10 mm auto')
  await page.getByRole('link', { name: '10 mm Auto' }).click()
  await page.getByRole('main').getByRole('link', { name: 'Library' }).click()
  await expect(page.getByRole('textbox', { name: 'Search cartridges' })).toBeVisible()
})

test('on the smallest phone the labels stay readable, in German too', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.addInitScript(() => localStorage.setItem('shotbook.language', 'de'))
  await page.goto('./#/library/cartridges/50-browning')
  await expect(page.getByText('Randdurchmesser').first()).toBeVisible()
  const label = page.getByRole('img').getByText(/^∅R1/)
  const size = await label.evaluate((e: SVGTextElement) => {
    const at = e.getScreenCTM()
    return at ? Number.parseFloat(getComputedStyle(e).fontSize) * Math.hypot(at.a, at.b) : 0
  })
  expect(size).toBeGreaterThanOrEqual(10.95)
  // the drawing scrolls in its own box, the page does not
  expect(await page.getByRole('group').evaluateAll((all) => all.some((e) => e.scrollWidth > e.clientWidth))).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0)
})

test('a cartridge page writes the units of the settings and names its disciplines', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('shotbook.units', JSON.stringify({ preset: 'us', overrides: {} })),
  )
  await page.goto('./#/library/cartridges/22-long-rifle')
  await expect(page.getByRole('row', { name: /Overall length 1\.0000 in/ })).toBeVisible()
  await expect(page.getByText('True proportions, dimensions in in.')).toBeVisible()
  await unfold(page, 'Allowed by the rules')
  await expect(page.getByRole('region', { name: 'Allowed by the rules' }).getByRole('listitem')).toHaveCount(5)
})

test('the page of a pistol cartridge leads to the disciplines that allow it and to those to check', async ({
  page,
}) => {
  await page.goto('./#/library/cartridges/9-mm-luger')
  const allowed = page.getByRole('region', { name: 'Allowed by the rules' })
  const check = page.getByRole('region', { name: 'Check the rule book first' })
  const count = async (group: typeof allowed) =>
    Number(/\d+/.exec((await group.getByRole('link', { name: /^Show all/ }).textContent()) ?? '')?.[0])
  await unfold(page, 'Allowed by the rules')
  await unfold(page, 'Check the rule book first')
  const [free, open] = [await count(allowed), await count(check)]
  expect(free).toBeGreaterThan(50)
  expect(open).toBeGreaterThan(50)
  // the second group says why it is not the first
  for (const row of await check.getByRole('listitem').all())
    await expect(row).toContainText(/only|own calibres|also limit|not checked/)

  await check.getByRole('link', { name: 'Show all' }).click()
  await expect(page.getByText(`1 to 50 of ${open}`)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Found disciplines' }).getByRole('listitem').first()).toContainText(
    /only|own calibres|also limit|not checked/,
  )
  await page.goBack()
  await unfold(page, 'Allowed by the rules')
  const federation = allowed.getByRole('link', { name: /^BDS \(\d+\)$/ })
  const n = /\d+/.exec((await federation.textContent()) ?? '')?.[0]
  await federation.click()
  await expect(page).toHaveURL(/cartridge=9-mm-luger&rules=allowed&federation=bds/)
  await expect(page.getByText(`${n} found`)).toBeVisible()
})

test('a cartridge no rule fits says what was looked at', async ({ page }) => {
  await page.goto('./#/library/cartridges/10')
  await expect(page.getByText(/^None of the calibre rules .* limits by size could not be compared\.$/)).toBeVisible()
  await expect(page.getByText(/^Disciplines without a calibre rule/)).toBeVisible()
})

test('a discipline shows the cartridges its rules cover, and what else they ask for', async ({ page }) => {
  await page.goto('./#/library/disciplines/bdmp-1500-carbine')
  await expect(page.getByText('Check the rule book first · the rules also limit the power')).toBeVisible()
  const list = page.getByRole('list', { name: 'Cartridges' })
  // all common ones at once, the rare ones behind the button
  await expect(list.getByRole('link', { name: '9 mm Luger' })).toBeVisible()
  await expect(list.getByRole('listitem')).toHaveCount(20)
  await page.getByRole('button', { name: /^Show all/ }).click()
  await expect.poll(() => list.getByRole('listitem').count()).toBeGreaterThan(20)
  await page.goto('./#/library/disciplines/bdmp-f-class-tr-300m')
  await expect(page.getByText('Allowed by the rules', { exact: true })).toBeVisible()
  await page.goto('./#/library/disciplines/mlaic-1-miquelet')
  await expect(page.getByText('The catalogue has no calibre rule for this discipline.')).toBeVisible()
})

test('a target face no discipline is linked to shows its own events', async ({ page }) => {
  await page.goto('./#/library/faces/nsra-air-11-10m')
  await expect(page.getByRole('list', { name: 'Disciplines shot on this face' })).toContainText('Air rifle, 10 metres')
})

test('a cartridge without dimensions or an unknown one says so', async ({ page }) => {
  await page.goto('./#/library/cartridges/50-gi')
  await expect(page.getByText('No drawing: the catalogue has no dimensions for this cartridge.')).toBeVisible()
  await page.goto('./#/library/cartridges/4-5-mm-diabolo')
  await expect(page.getByText(/an air gun pellet has no case\..* 4\.50\smm\.$/)).toBeVisible()
  await expect(page.getByRole('main').getByRole('img')).toHaveCount(0)
  // the rules link a pellet to its disciplines, both ways
  await unfold(page, 'Allowed by the rules')
  await expect(page.getByRole('heading', { name: 'Disciplines', exact: true })).toBeVisible()
  await page
    .getByRole('region', { name: 'Allowed by the rules' })
    .getByRole('listitem')
    .getByRole('link')
    .first()
    .click()
  await expect(page.getByRole('heading', { name: 'Air gun pellets' })).toBeVisible()
  await expect(page.getByRole('link', { name: '4,5 mm Diabolo' })).toBeVisible()
  await page.goto('./#/library/cartridges/none')
  await expect(page.getByRole('heading', { name: 'This cartridge is not in the catalogue.' })).toBeVisible()
})

test('the cartridge picker links to the page of the chosen cartridge', async ({ page }) => {
  await start(page)
  await startAtSession(page)
  await openDetails(page, 'shared')
  await page.getByRole('button', { name: /^Cartridge/ }).click()
  await page.getByRole('searchbox', { name: 'Search cartridge' }).fill('308 win')
  await page.getByRole('searchbox', { name: 'Search cartridge' }).press('Enter')
  await page.getByRole('button', { name: /^Cartridge.*308 Win\./ }).click()
  await readQuestion(page)
  await page.getByRole('link', { name: '308 Win.: drawing and dimensions' }).click()
  await expect(page.getByRole('heading', { name: '308 Win.', level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

/** The federations of the first disciplines of a group on the page of 9 mm Luger. */
async function firstOf(page: Page, group: string): Promise<string[]> {
  await unfold(page, group)
  const rows = page.getByRole('region', { name: group }).getByRole('listitem')
  await expect(rows).toHaveCount(5)
  const facts = await rows.locator('p:last-child').allTextContents()
  return facts.map((text) => text.split(/\s· /)[0] ?? '')
}

// how many of the five first rows of each group are of the country
for (const [locale, own, toCheck, allowed] of [
  ['de-DE', /^(BDMP|BDS|BHDS|BKV|BSB|DSB|DSU|KYF|VdRBw)$/, 5, 5],
  ['en-US', /^(NRA|CMP)$/, 5, 0],
  ['es-ES', /^RFEDETO$/, 3, 0],
  ['de-AT', /^ÖSB$/, 4, 1],
] as const)
  test.describe(`on a device set to ${locale}`, () => {
    test.use({ locale })
    test('the disciplines of its country come first', async ({ page }) => {
      const t = await loadTranslate(pickLanguage([locale]))
      await page.goto('./#/library/cartridges/9-mm-luger')
      const counts = [
        [t('cartridge.check'), toCheck],
        [t('cartridge.allowed'), allowed],
      ] as const
      for (const [group, n] of counts) {
        const federations = await firstOf(page, group)
        expect(federations.map((f) => own.test(f))).toEqual(federations.map((_, i) => i < n))
      }
    })
  })

test('the federations shot by before come before those of the country', async ({ page }, info) => {
  const path = info.outputPath('1.json')
  const session = { id: 's', date: '2026-11-14', disciplineId: 'rfedeto-pistola-9mm', groups: [] }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 2, sessions: [session] }))
  await start(page)
  await openFile(page, path)
  await expect(page.getByText(/14 November/).first()).toBeVisible()
  await page.goto('./#/library/cartridges/9-mm-luger')
  const federations = await firstOf(page, 'Check the rule book first')
  expect(federations.slice(0, 4)).toEqual(['RFEDETO', 'RFEDETO', 'RFEDETO', expect.stringMatching(/NRA|CMP/)])
})

test('a browser language that is no language tag leaves the page working', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'languages', { value: ['en-US@posix'] }))
  await page.goto('./#/library/cartridges/9-mm-luger')
  await unfold(page, 'Allowed by the rules')
  await expect(page.getByRole('region', { name: 'Allowed by the rules' }).getByRole('listitem')).toHaveCount(5)
})

/** Picks the first match of `query` for a value of the setup. */
async function pickValue(page: Page, what: string, query: string, picked: RegExp): Promise<void> {
  const button = page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: new RegExp(`^${what}`) })
  await button.click()
  const search = page.getByRole('searchbox', { name: `Search ${what}` })
  await search.fill(query)
  await search.press('Enter')
  await expect(button).toHaveText(picked)
}

test('the note on a cartridge outside the rules names their calibre only where the cartridge lies outside it', async ({
  page,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await openSetup(page)
  const note = page.getByText(/^(The rules of this discipline ask|This cartridge is not among)/)
  await pickValue(page, 'Discipline', 'md pistole bis 9 mm', /MD Pistole bis 9 mm/)
  await page.getByRole('button', { name: 'Keep mine' }).click()
  await pickValue(page, 'Cartridge', '45 auto', /45 Auto/)
  await expect(note).toHaveText('The rules of this discipline ask for ≤ 9 mm (.38).')
  await pickValue(page, 'Cartridge', '32 s&w long', /32 S&W long/i)
  await expect(note).toHaveText('This cartridge is not among those the rules of this discipline allow.')
  await pickValue(page, 'Cartridge', '9 mm luger', /9 mm Luger/)
  await expect(note).toHaveCount(0)
})

test('a discipline for loose powder asks for a cartridge of the size of the ball, and objects to none', async ({
  page,
}) => {
  await start(page)
  await startSession(page)
  await openSetup(page)
  const note = page.getByText(
    'Shot with loose powder and ball. For the score, pick a cartridge with the bullet diameter of your ball.',
  )
  await pickValue(page, 'Discipline', '6141', /Perkussionsrevolver I/)
  await expect(note).toBeVisible()
  await pickValue(page, 'Cartridge', '45 colt', /45 Colt/)
  await expect(note).toBeVisible()
  await expect(page.getByText(/^(The rules of this discipline ask|This cartridge is not among)/)).toHaveCount(0)
})
