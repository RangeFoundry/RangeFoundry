/** What comes out of the printer: the paper is complete, whatever the screen folds away. */
import { writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test'
import { groupAction, openFile, start } from './app.ts'

const count = 60
const at = (i: number) => ({ x: (i - 30) / 1000, y: (i % 7) / 1000 })
const names = Array.from({ length: 15 }, (_, i) => `Group ${i + 1}`)

/** A session of 15 groups, the first with 60 shots and as many velocities. */
async function openSession(page: Page, info: TestInfo): Promise<void> {
  const groups = names.map((name, g) => ({
    id: `g${g}`,
    name,
    aim: { x: 0, y: 0 },
    shots: Array.from({ length: g === 0 ? count : 5 }, (_, i) => at(i)),
    ...(g === 0 && { velocities: Array.from({ length: count }, (_, i) => ({ velocity: 700 + i })) }),
  }))
  const path = info.outputPath('many.shotbook.json')
  const sessions = [{ id: 's', date: '2026-11-14', place: 'Club range', notes: 'my note', groups }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions }))
  // the print window itself is not for a test; both ways to it start with this event
  await page.addInitScript(() => {
    window.print = () => void window.dispatchEvent(new Event('beforeprint'))
  })
  await start(page)
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByRole('heading', { name: /14 November 2026/, level: 1 })).toBeVisible()
}

/** What the printer draws, as wide as an A4 page is between its margins: 176 mm. */
async function toPaper(page: Page): Promise<void> {
  await page.setViewportSize({ width: 665, height: 985 })
  await page.emulateMedia({ media: 'print' })
}

/** The words of `all` that are on paper, whole: neither hidden, nor beside the page, nor cut off by what is around them. */
const onPaper = (all: Locator) =>
  all.evaluateAll((elements) =>
    elements
      .filter((e) => {
        const box = e.getBoundingClientRect()
        const isCut = (around: Element | null): boolean => {
          if (!around) return false
          const [style, { left, right, top, bottom }] = [getComputedStyle(around), around.getBoundingClientRect()]
          const isOut = box.left < left - 1 || box.right > right + 1 || box.top < top - 1 || box.bottom > bottom + 1
          return (style.overflow !== 'visible' && isOut) || isCut(around.parentElement)
        }
        const isOff = box.left < -1 || box.right > document.documentElement.clientWidth + 1
        return box.width > 0 && !isOff && e.checkVisibility({ visibilityProperty: true }) && !isCut(e.parentElement)
      })
      .map((e) => e.textContent?.trim()),
  )

test('every group and every shot reaches the paper', async ({ page }, info) => {
  await openSession(page, info)
  const print = page.getByRole('button', { name: 'Print', exact: true })
  if (info.project.name !== 'desktop') await page.getByRole('button', { name: /^Actions: / }).click()
  await expect(print).toBeEnabled()
  const screen = page.viewportSize()
  await print.click()
  await toPaper(page)
  expect(await onPaper(page.getByRole('heading', { level: 2 }))).toEqual(names)
  expect(await onPaper(page.getByRole('rowheader'))).toEqual(names)
  expect(await onPaper(page.locator('.print-target [data-numbers] text'))).toHaveLength(count + 14 * 5)

  await page.emulateMedia({ media: null })
  if (screen) await page.setViewportSize(screen)
  await page.keyboard.press('Escape')
  await page.goto('./#/sessions/s/groups/g0')
  await groupAction(page, 'Print')
  await toPaper(page)
  const numbers = Array.from({ length: count }, (_, i) => `${i + 1}`)
  const table = (name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name }) })
  expect(await onPaper(table('Shots').locator('td:first-child'))).toEqual(numbers)
  expect(await onPaper(table('Velocities').locator('td:first-child'))).toEqual(numbers)
  expect(await onPaper(page.getByText(/^1 SD long/))).toHaveLength(1)
  // nothing of the screen beside it
  expect(await onPaper(page.locator('button'))).toEqual([])
})

test('without the target faces the paper says that the catalogue is missing', async ({ page }, info) => {
  await page.route('**/assets/target-faces-*.js', (route) => route.abort())
  await openSession(page, info)
  // the print command of the browser: Print waits for the catalogue
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
    await expect(page.locator('.print-sheet')).toBeAttached({ timeout: 100 })
  }).toPass()
  await toPaper(page)
  expect(await onPaper(page.getByText(/^The catalogue could not be loaded/))).toHaveLength(1)
})
