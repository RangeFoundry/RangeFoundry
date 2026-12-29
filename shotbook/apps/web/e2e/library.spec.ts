import { writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { loadDisciplines } from '@rangefoundry/range-catalog'
import { doubleTap, goTo, openDetails, openFile, sideways, start, startAtSession } from './app.ts'

/** The filters: beside the list on the desktop, in a sheet on the phone. */
async function openFilters(page: Page) {
  const button = page.getByRole('button', { name: /^Filters/ })
  if (!(await button.isVisible())) return page.getByRole('complementary', { name: 'Filters' })
  await button.click()
  return page.getByRole('dialog', { name: 'Filters' })
}

test('from a filtered list to a discipline, its face and back, with the filters in the address', async ({ page }) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Disciplines' }).click()
  await expect(page.getByRole('heading', { name: 'All 1886' })).toBeVisible()

  const filters = await openFilters(page)
  await filters.locator('summary', { hasText: 'Federation' }).click()
  await filters.getByRole('checkbox', { name: /^ISSF \(/ }).check()
  await filters.locator('summary', { hasText: 'Distance' }).click()
  await filters.getByRole('checkbox', { name: /^50 m \(/ }).check()
  await expect(page).toHaveURL(/kind=disciplines.*federation=issf.*distance=50/)
  const show = page.getByRole('dialog').getByRole('button', { name: /^Show \d+$/ })
  if (await page.getByRole('dialog').isVisible()) await show.click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('textbox', { name: 'Search disciplines' }).fill('3 positions')
  await expect(page).toHaveURL(/q=3/)
  const address = page.url()
  await page.getByRole('tab', { selected: true }).click()

  const list = page.getByRole('list', { name: 'Found disciplines' })
  const first = list.getByRole('link').first()
  const name = (await first.textContent()) ?? ''
  expect(name).toMatch(/3 positions/i)
  await first.click()
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: '50m Rifle Target' }).first().click()
  await expect(page.getByRole('group', { name: 'Face 50m Rifle Target' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Disciplines \(\d+\)$/ })).toBeVisible()

  // Back twice is the list as it was, and so is the link at the top of the page
  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL(address)
  await expect(page.getByRole('textbox', { name: 'Search disciplines' })).toHaveValue('3 positions')
  await list.getByRole('link').first().click()
  await page.getByRole('main').getByRole('link', { name: 'Library' }).click()
  await expect(page).toHaveURL(address)

  // the address alone gives the same list
  await page.reload()
  await expect(list.getByRole('link').first()).toHaveText(name)
})

test('the plain list of disciplines loads no cartridges, one opened from a cartridge does', async ({ page }) => {
  const asked: string[] = []
  page.on('request', (r) => asked.push(r.url()))
  const cartridgeFiles = () => asked.filter((url) => /\/assets\/cartridge(s|-rules)-[^/]*\.js$/.test(url))
  await page.goto('./#/library?kind=disciplines')
  await expect(page.getByRole('heading', { name: 'All 1886' })).toBeVisible()
  expect(cartridgeFiles()).toEqual([])
  await page.goto('./#/library?kind=disciplines&cartridge=9-mm-luger')
  await expect(page.getByText('1 to 50 of 305')).toBeVisible()
  expect(cartridgeFiles().length).toBeGreaterThan(0)
})

test('the last item of an unfiltered list can be reached', async ({ page }) => {
  await page.goto('./#/library?kind=disciplines')
  await expect(page.getByRole('heading', { name: 'All 1886' })).toBeVisible()
  const pages = page.getByRole('navigation', { name: 'Pages' })
  await pages.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByText('51 to 100 of 1886')).toBeVisible()
  await pages.getByRole('button', { name: 'Page 38' }).click()
  await expect(page.getByText('1851 to 1886 of 1886')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Found disciplines' }).getByRole('listitem')).toHaveCount(36)
  await expect(page).toHaveURL(/page=38/)
  await page.goBack()
  await expect(page.getByText('51 to 100 of 1886')).toBeVisible()
})

test('every federation shot by is among those of the user, and one without a shot is not', async ({ page }, info) => {
  const byFederation = Map.groupBy(await loadDisciplines(), (d) => d.federation)
  const [unshot, ...shot] = ['cism', 'issf', 'dsb', 'bds', 'bdmp', 'assra', 'ntparc']
  const group = (federation = '', shots = [{ x: 0, y: 0 }]) => ({
    id: federation,
    name: federation,
    aim: { x: 0, y: 0 },
    disciplineId: byFederation.get(federation)?.[0]?.id,
    shots,
  })
  const groups = [group(unshot, []), ...shot.map((f) => group(f))]
  const path = info.outputPath('federations.shotbook.json')
  const sessions = [{ id: 's', date: '2026-11-14', groups }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions }))
  await start(page)
  await openFile(page, path)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await page.goto('./#/library?kind=federations')
  const yours = page.getByRole('list', { name: 'Yours' })
  await expect(yours.getByRole('listitem')).toHaveCount(shot.length)
  await expect(yours).not.toContainText('CISM')
})

test('a federation has its site, its rules and the lists of what it has', async ({ page }) => {
  await page.goto('./#/library?kind=federations')
  // the chosen tab is in view, whatever way led to it
  const federations = page.getByRole('tab', { name: 'Federations', selected: true })
  await expect(federations).toBeInViewport({ ratio: 1 })
  await goTo(page, 'Library')
  await expect(page.getByRole('tab', { name: 'Cartridges', selected: true })).toBeInViewport({ ratio: 1 })
  await page.goBack()
  await expect(federations).toBeInViewport({ ratio: 1 })
  await page.getByRole('textbox', { name: 'Search federations' }).fill('issf')
  await page.getByRole('list', { name: 'Found federations' }).getByRole('link').first().click()
  const links = page.getByRole('link', { name: /opens in a new tab/ })
  await expect(links).toHaveCount(2)
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', /^https:/)
    await expect(link).toHaveAttribute('target', '_blank')
  }
  await page
    .getByRole('row', { name: /^Disciplines/ })
    .getByRole('link')
    .click()
  await expect(page).toHaveURL(/kind=disciplines&federation=issf/)
  await expect(page.getByRole('list', { name: 'Found disciplines' }).getByRole('link').first()).toBeVisible()
})

test('all six tabs are in view with their whole words on the smallest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await start(page)
  // the longest words
  for (const [language, federations] of [
    ['es', 'Federaciones'],
    ['pl', 'Związki'],
  ] as const) {
    await page.evaluate((l) => localStorage.setItem('shotbook.language', l), language)
    await page.goto('./#/library?kind=federations')
    await page.reload()
    const tabs = page.getByRole('tab')
    await expect(tabs.last()).toHaveText(federations)
    await expect(tabs).toHaveCount(6)
    for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 })
    const cut = await tabs.evaluateAll((all) =>
      all.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent),
    )
    expect(cut, language).toEqual([])
    expect(await sideways(page), language).toBeLessThanOrEqual(0)
  }
})

test('a record the catalogue does not have says so', async ({ page }) => {
  for (const [path, text] of [
    ['faces', 'This target face is not in the catalogue.'],
    ['disciplines', 'This discipline is not in the catalogue.'],
    ['federations', 'This federation is not in the catalogue.'],
  ] as const) {
    await page.goto(`./#/library/${path}/none`)
    await expect(page.getByRole('heading', { name: text })).toBeVisible()
  }
})

test('a search typed into the address stays as typed, and an unknown parameter is no filter', async ({ page }) => {
  await page.goto('./#/library?kind=disciplines&q=1.10&foo=bar')
  await expect(page.getByRole('textbox', { name: 'Search disciplines' })).toHaveValue('1.10')
  const filters = await openFilters(page)
  await expect(filters.locator('details').first()).toBeVisible()
  await expect(filters.getByRole('button', { name: 'Clear filters', disabled: false })).toHaveCount(0)
})

test('a search that finds nothing is cleared with its filters by one button', async ({ page }) => {
  await page.goto('./#/library?kind=disciplines&federation=issf&q=zzz')
  await expect(page.getByText('Nothing matches the search and the filters.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Print' })).toHaveCount(0)
  // the second tap opens none of the records that come up under it
  await doubleTap(page.getByRole('button', { name: 'Clear search and filters' }))
  await expect(page.getByRole('heading', { name: 'All 1886' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Search disciplines' })).toHaveValue('')
})

test('a tap at the right end of a row opens its record', async ({ page }) => {
  await page.goto('./#/library')
  const row = page.getByRole('list', { name: 'Found cartridges' }).getByRole('listitem').nth(2)
  const name = (await row.getByRole('link').textContent()) ?? ''
  const box = await row.boundingBox()
  await row.click({ position: { x: (box?.width ?? 0) - 6, y: (box?.height ?? 0) - 6 } })
  await expect(page.getByRole('heading', { name, level: 1, exact: true })).toBeVisible()
})

test('says that the catalogue did not load, and loads it on a second try', async ({ page }) => {
  const data = /\/assets\/(cartridges|target-faces|disciplines|federations)-[^/]*\.js$/
  await page.route(data, (route) => route.abort())
  const notice = page.getByRole('alert').filter({ hasText: 'The catalogue could not be loaded.' })
  for (const path of [
    'library',
    'library?kind=disciplines',
    'library/cartridges/308-win',
    'library/faces/issf-10m-air-rifle',
    'library/disciplines/issf-50m-rifle-prone',
    'library/federations/issf',
  ]) {
    await page.goto(`./#/${path}`)
    await expect(notice).toBeVisible()
    await expect(page.getByText('Not loaded').first()).toBeVisible()
    await expect(page.getByText('Loading…')).toHaveCount(0)
  }
  // there are none yet
  await expect(notice).not.toContainText('Your sessions')
  // a screen without catalogue records has no notice
  await page.goto('./#/settings')
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(notice).toHaveCount(0)

  await goTo(page, 'Sessions')
  await startAtSession(page)
  await expect(notice).toContainText('Your sessions are still on this device.')
  await openDetails(page, 'shared')
  await expect(page.getByRole('button', { name: /^Cartridge.*Not loaded/ })).toBeDisabled()

  await page.goto('./#/library/cartridges/308-win')
  await page.unroute(data)
  await notice.getByRole('button', { name: 'Reload the app' }).click()
  await expect(page.getByRole('row', { name: 'L3 Case length 51.18 mm' })).toBeVisible()
  await expect(notice).toHaveCount(0)
})

test('Back returns to the row, also on a later page of a filtered list', async ({ page }) => {
  for (const list of ['library', 'library?kind=disciplines&federation=bds&page=2']) {
    await page.goto(`./#/${list}`)
    const row = page.getByRole('main').getByRole('listitem').nth(35).getByRole('link')
    await row.scrollIntoViewIfNeeded()
    const name = (await row.textContent()) ?? ''
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(500)
    await row.click()
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await page.goBack()
    await expect(row).toBeInViewport()
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThan(5)
  }
})
