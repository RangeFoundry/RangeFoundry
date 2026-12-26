/** What comes out of the printer: the paper is complete, whatever the screen folds away. */
import { writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test'
import { loadCartridges, loadDisciplines } from '@rangefoundry/range-catalog'
import { groupAction, openFile, start } from './app.ts'

const count = 60
const at = (i: number) => ({ x: (i - 30) / 1000, y: (i % 7) / 1000 })
const names = Array.from({ length: 15 }, (_, i) => `Group ${i + 1}`)

/** The print window itself is not for a test; both ways to it start with this event. */
async function startToPrint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.print = () => void window.dispatchEvent(new Event('beforeprint'))
  })
  await start(page)
}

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
  await startToPrint(page)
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

test('each kind of page of the Library reaches the paper with all its rows, and a guide with its answers', async ({
  page,
}) => {
  await startToPrint(page)
  /** Prints the page at `address`; gives the page made for it. */
  const printed = async (address: string) => {
    await page.goto(`./#/${address}`)
    await page.getByRole('button', { name: 'Print', exact: true }).click()
    await toPaper(page)
    return page.locator('.print-sheet')
  }
  /** Back to the screen, as with the next key. */
  const back = async () => {
    await page.emulateMedia({ media: null })
    await page.keyboard.press('Shift')
    await expect(page.locator('.print-sheet')).toHaveCount(0)
  }
  const [cartridges, disciplines] = await Promise.all([loadCartridges(), loadDisciplines()])
  const target = page.locator('.print-sheet svg[role="group"]')

  // a shell sold in several lengths: on screen one at a time
  const shell = await printed('library/cartridges/12')
  expect(await onPaper(shell.getByRole('heading', { name: '12/70' }))).toEqual(['12/70'])
  expect(await onPaper(shell.getByRole('rowheader', { name: 'DSU' }))).toEqual(['DSU'])
  await back()

  const face = await printed('library/faces/issf-10m-air-rifle')
  expect(await onPaper(target)).toHaveLength(1)
  expect(await onPaper(face.getByRole('rowheader', { name: /^(10|Inner ten|ISSF)$/ }))).toHaveLength(3)
  await back()

  const discipline = await printed('library/disciplines/issf-10m-air-rifle')
  expect(await onPaper(target)).toHaveLength(1)
  expect(await onPaper(discipline.getByText('4,5 mm Diabolo'))).toHaveLength(1)
  await back()

  const federation = await printed('library/federations/issf')
  const table = federation.locator('section').filter({ has: page.getByRole('heading', { name: /^Disciplines/ }) })
  const own = disciplines.filter((d) => d.federation === 'issf')
  expect(await onPaper(table.getByRole('rowheader'))).toHaveLength(own.length)
  await back()

  const list = await printed('library')
  expect(await onPaper(list.getByRole('rowheader'))).toHaveLength(cartridges.length)
  await back()

  await printed('guide/data')
  const answers = page.locator('main details > :not(summary)')
  expect(await answers.count()).toBeGreaterThan(1)
  expect(await onPaper(answers)).toHaveLength(await answers.count())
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
