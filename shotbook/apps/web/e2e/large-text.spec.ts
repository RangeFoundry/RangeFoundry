/** Text at 200 %: on a phone, upright and on its side, every button and every number stays in reach, and is as large. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { doubleText, fixture, goToGroup, openOldFile, readQuestion, sideways, start } from './app.ts'
import { add, openPhoto, pick, searched } from './photo-screen.ts'
import { coinPhoto, facePhoto } from './photos.ts'

const sizes = [
  { width: 390, height: 844 },
  { width: 360, height: 640 },
  { width: 640, height: 360 },
]

test.beforeEach(({ page: _ }, info) => {
  test.skip(info.project.name === 'desktop', 'a phone')
})

test('on a small phone the notices keep their words and buttons in the box', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await start(page)
  await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready
    if (active && active.state !== 'activated')
      await new Promise((resolve) => active.addEventListener('statechange', resolve, { once: true }))
    // the next start is the first of a new version, and finds a copy it cannot read
    await caches.open('shotbook-app-older')
    const own = (await caches.keys()).find((k) => k.startsWith('shotbook-app-') && k !== 'shotbook-app-older') ?? ''
    await (await caches.open(own)).put('./older-copies', Response.json(['shotbook-app-older']))
    localStorage.setItem('shotbook.language', 'de')
    await new Promise<void>((resolve) => {
      const open = indexedDB.open('shotbook')
      open.addEventListener('success', () => {
        const tx = open.result.transaction('files', 'readwrite')
        tx.objectStore('files').put('{"format":"shotbook","version":99,"sessions":[]}', 'current')
        tx.addEventListener('complete', () => {
          open.result.close()
          resolve()
        })
      })
    })
  })
  await page.reload()
  const update = page.getByRole('status').filter({ hasText: 'Shotbook wurde' })
  const lost = page.getByRole('alert')
  for (const notice of [update, lost]) {
    await expect(notice).toBeVisible()
    const box = await notice.boundingBox()
    // the words themselves: a box that hides what is too long has the right size
    const ends = await notice.locator('p, li, button').evaluateAll((all) =>
      all.map((e) => {
        const range = document.createRange()
        range.selectNodeContents(e)
        return range.getBoundingClientRect().right
      }),
    )
    const labels = await notice
      .locator('.mantine-Button-label')
      .evaluateAll((all) => all.map((e) => e.scrollWidth - e.clientWidth))
    expect(Math.max(...ends)).toBeLessThanOrEqual((box?.x ?? 0) + (box?.width ?? 0))
    expect(Math.max(...labels)).toBeLessThanOrEqual(0)
  }
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

/** Of these, the ones that something else lies over once they are scrolled into view. */
const covered = (these: Locator) =>
  these.evaluateAll(async (all) => {
    const names: string[] = []
    for (const e of all) {
      e.scrollIntoView({ block: 'center', inline: 'nearest' })
      await new Promise(requestAnimationFrame)
      const { x, y, width, height } = e.getBoundingClientRect()
      const top = document.elementFromPoint(x + width / 2, y + height / 2)
      if (!top || !(e.contains(top) || top.contains(e) || top.closest('label, td')?.contains(e)))
        names.push(e.getAttribute('aria-label') ?? e.textContent ?? '')
    }
    return names
  })

/** px */
const fontSize = (e: Element) => Number.parseFloat(getComputedStyle(e).fontSize)

/** The numbers of the shot table that are cut off or lie under another cell. */
const cut = (page: Page) =>
  page.locator('.shot-table tbody td').evaluateAll((cells) =>
    cells
      .filter((td) => {
        const range = document.createRange()
        range.selectNodeContents(td)
        // words for a screen reader only take no room
        const hidden = td.querySelector('.mantine-VisuallyHidden-root')
        if (hidden) range.setEndBefore(hidden)
        const [words, next] = [range.getBoundingClientRect(), td.nextElementSibling?.getBoundingClientRect()]
        return next !== undefined && words.right > next.left + 0.5
      })
      .map((td) => td.textContent),
  )

for (const language of ['English', 'Deutsch', 'Polski'])
  test(`the shots of a group are whole and all its buttons in reach, ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await doubleText(page)
    await start(page)
    await openOldFile(page, fixture)
    await page.getByRole('link', { name: /14 November 2026/ }).click()
    await goToGroup(page)
    if (language !== 'English') {
      const here = page.url()
      await page.goto('./#/settings')
      await page.getByRole('combobox', { name: 'Language' }).click()
      await page.getByRole('option', { name: language }).click()
      await page.goto(here)
    }
    for (const size of sizes) {
      await page.setViewportSize(size)
      const at = `${size.width}x${size.height}`
      const table = page.locator('.shot-table')
      // the fold stands open once it was opened
      if (!(await table.isVisible())) await page.locator('.fold-head').last().click()
      await expect(table).toBeVisible()
      expect(await sideways(page), at).toBeLessThanOrEqual(0)
      // twice the 14 px at 100 %; the table scrolls by itself
      expect(await table.locator('td').nth(2).evaluate(fontSize), at).toBe(28)
      expect(await table.locator('th').nth(2).evaluate(fontSize), at).toBe(28)
      expect(await cut(page), at).toEqual([])
      expect(await covered(page.locator('main :is(button, input):visible')), at).toEqual([])
      const places = page.locator('nav .nav-link:visible')
      await expect(places, at).toHaveCount(5)
      expect(await covered(places), at).toEqual([])
      if (size.width > 400) continue
      // the bars grow with the text, nearly twice the 12 and 14 px at 100 %
      expect(await places.first().evaluate(fontSize), at).toBeGreaterThan(22)
      expect(await page.locator('.look-chips button').first().evaluate(fontSize), at).toBeGreaterThan(25)
    }
  })

test('a page of the catalogue is no wider than the phone, and the click of a weapon can be typed', async ({ page }) => {
  await doubleText(page)
  await start(page)
  for (const place of ['disciplines/bds-1101', 'faces/bds-z9-25m-kurzwaffe', 'federations/bds']) {
    await page.goto(`./#/library/${place}`)
    await expect(page.getByRole('table').first()).toBeVisible()
    expect(await sideways(page), place).toBeLessThanOrEqual(0)
  }
  await page.goto('./#/library?kind=weapons')
  await page.getByRole('button', { name: 'New weapon' }).click()
  const click = page.getByRole('textbox', { name: '1 click' })
  await expect(click).toBeVisible()
  expect((await click.boundingBox())?.width).toBeGreaterThanOrEqual(100)
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

test('while a photo is checked all its buttons are in reach', async ({ page }) => {
  await doubleText(page)
  await start(page)
  await openOldFile(page, fixture)
  await openPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  for (const size of sizes) {
    await page.setViewportSize(size)
    const at = `${size.width}x${size.height}`
    expect(await sideways(page), at).toBeLessThanOrEqual(0)
    await expect(add(page), at).toBeInViewport({ ratio: 1 })
    expect(await covered(page.locator('main button:visible').filter({ hasNotText: 'Mark the middle' })), at).toEqual([])
  }
})

test('a photo that still needs its point of aim says so beside Save, with the way to set it', async ({
  page,
}, info) => {
  const path = info.outputPath('coin.shotbook.json')
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  delete book.sessions[0].groups[0].faceId
  writeFileSync(path, JSON.stringify(book))
  await start(page)
  await openOldFile(page, path)
  await openPhoto(page)
  await pick(page, await coinPhoto())
  await searched(page)
  const bar = page.locator('.photo-check-bar')
  await expect(add(page)).toBeDisabled()
  await expect(bar.getByText('Positions count from your point of aim')).toBeInViewport({ ratio: 1 })
  const way = bar.getByRole('button', { name: 'Set aim point' })
  await expect(way).toBeInViewport({ ratio: 1 })
  await readQuestion(page)
  await way.click()
  await page.getByRole('group', { name: /^Photo:/ }).click({ position: { x: 150, y: 90 } })
  await expect(way).toHaveCount(0)
  await expect(add(page)).toBeEnabled()
})
