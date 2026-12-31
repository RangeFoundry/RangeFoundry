/** What comes out of the printer: the paper is complete, whatever the screen folds away. */
import { writeFileSync } from 'node:fs'
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test'
import { loadCartridges, loadDisciplines } from '@rangefoundry/range-catalog'
import { goTo, groupAction, openFile, readQuestion, start } from './app.ts'
import { facePhoto } from './photos.ts'

const count = 60
// apart enough for a number on each
const at = (i: number) => ({ x: ((i % 5) - 2) * 0.008, y: Math.floor(i / 5) * 0.008 })
const names = Array.from({ length: 15 }, (_, i) => `Group ${i + 1}`)

/** The print window itself is not for a test; both ways to it start with this event. */
async function startToPrint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.print = () => void window.dispatchEvent(new Event('beforeprint'))
  })
  await start(page)
}

/** Does `press` and waits for the print window that it asks for: the menu closes first. */
async function untilPrinted(page: Page, press: () => Promise<void>): Promise<void> {
  const started = page.evaluate(
    () => new Promise<void>((resolve) => addEventListener('beforeprint', () => resolve(), { once: true })),
  )
  await press()
  await started
}

/** Opens a file with `sessions` in the list of them. */
async function open(page: Page, info: TestInfo, sessions: readonly object[], more: object = {}): Promise<void> {
  const path = info.outputPath('print.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions, ...more }))
  await startToPrint(page)
  await openFile(page, path)
}

/** How many pages the printer gets of the screen, on A4. */
async function pagesOf(page: Page): Promise<number> {
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
    await expect(page.locator('.print-sheet h1')).toBeAttached({ timeout: 100 })
    const drawn = await page
      .locator('.print-sheet img')
      .evaluateAll((all: HTMLImageElement[]) => all.every((e) => e.naturalWidth > 0))
    expect(drawn).toBe(true)
  }).toPass()
  const margin = { top: '15mm', right: '10mm', bottom: '14mm', left: '20mm' }
  const pdf = await page.pdf({ format: 'A4', margin })
  return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0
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
  await open(page, info, [{ id: 's', date: '2026-11-14', place: 'Club range', notes: 'my note', groups }])
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByRole('heading', { name: /14 November 2026/, level: 1 })).toBeVisible()
}

/** What the printer draws, as wide as an A4 page is between its margins: 180 mm. */
async function toPaper(page: Page): Promise<void> {
  await page.setViewportSize({ width: 680, height: 1010 })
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
  await untilPrinted(page, () => print.click())
  await toPaper(page)
  expect(await onPaper(page.getByRole('rowheader'))).toEqual(names)
  expect(await onPaper(page.locator('figcaption b'))).toEqual(names)
  // every shot with its number
  expect(await onPaper(page.locator('figure [data-shot]'))).toHaveLength(count + 14 * 5)
  expect(await onPaper(page.locator('figure [data-numbers] text'))).toHaveLength(count + 14 * 5)

  await page.emulateMedia({ media: null })
  if (screen) await page.setViewportSize(screen)
  await page.keyboard.press('Escape')
  await page.goto('./#/sessions/s/groups/g0')
  await untilPrinted(page, () => groupAction(page, 'Print'))
  await toPaper(page)
  const numbers = Array.from({ length: count }, (_, i) => `${i + 1}`)
  const table = (name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name }) })
  expect(await onPaper(table('Shots').locator('td:first-child'))).toEqual(numbers)
  expect(await onPaper(table('Velocities').locator('li small:first-child'))).toEqual(numbers)
  expect(await onPaper(page.getByText(/^1 SD long/))).toHaveLength(1)
  // nothing of the screen beside it
  expect(await onPaper(page.locator('button'))).toEqual([])
})

test('an open menu stays off the paper', async ({ page }, info) => {
  await openSession(page, info)
  await page.goto('./#/sessions/s/groups/g0')
  await expect(page.getByRole('heading', { name: / Group 1/, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: /^Actions: / }).click()
  const menu = page.getByRole('dialog').getByRole('button')
  await expect(menu.first()).toBeVisible()
  // the print command of the browser, which closes nothing
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await toPaper(page)
  await expect(page.locator('.print-sheet h1')).toBeVisible()
  expect(await onPaper(menu)).toEqual([])
  await expect(page.locator('.mantine-Drawer-overlay')).toBeHidden()
})

test('a long list keeps its cards when the paper is narrower than the screen', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await open(
    page,
    info,
    Array.from({ length: 60 }, (_, i) => ({ id: `s${i}`, date: '2026-11-14', groups: [] })),
  )
  for (const width of [1280, 680, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(60)
    // the side rail, which shows from the width on that the cards change at
    const compare = page.getByRole('listitem').getByRole('button', { name: 'Compare', exact: true })
    await expect(compare).toHaveCount(width < 768 ? 0 : 60)
  }
  expect(errors).toEqual([])
})

test('the list of sessions prints the ones that the search found, with what it is searched for', async ({
  page,
}, info) => {
  const places = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 'North range' : 'South range'))
  // one shot on the paper, two beside it
  const missed = { id: 'g', name: '', aim: { x: 0, y: 0 }, shots: [{ x: 0, y: 0 }], misses: 2 }
  await open(
    page,
    info,
    [
      ...places.map((place, i) => ({ id: `s${i}`, date: '2026-11-14', place, groups: i === 0 ? [missed] : [] })),
      { id: 'ladder', date: '2026-11-13', name: 'Up to 41.6', test: 'ladder', groups: [] },
    ],
    { version: 9 },
  )
  await page.getByRole('searchbox', { name: 'Search sessions' }).fill('north')
  await expect(page.getByRole('status').getByText('30 of 61')).toBeVisible()
  expect(await pagesOf(page)).toBe(1)
  await toPaper(page)
  expect(await onPaper(page.locator('.print-sheet').getByRole('rowheader'))).toHaveLength(30)
  await expect(page.locator('.print-sheet').getByText(/north \(30 of 61/)).toBeVisible()
  await expect(page.locator('.print-sheet').getByRole('cell', { name: '3', exact: true })).toBeVisible()

  // what finds a ladder may be its load
  await page.emulateMedia({ media: null })
  await page.getByRole('searchbox', { name: 'Search sessions' }).fill('41.6')
  await expect(page.getByRole('status').getByText('1 of 61')).toBeVisible()
  expect(await pagesOf(page)).toBe(1)
  await expect(page.locator('.print-sheet')).toContainText('1 of 61')
  await expect(page.locator('.print-sheet')).not.toContainText('41.6')
})

const shotsOf = (n: number) => Array.from({ length: n }, (_, i) => ({ x: (i % 9) / 1000, y: (i % 7) / 1000 }))

/** Puts a photo of `group` where the app keeps it, as after a photo check. */
async function keepPhoto(page: Page, session: string, group: { id: string; shots: object[] }): Promise<void> {
  const { buffer } = await facePhoto()
  await page.evaluate(
    async ({ jpeg, places, sessionId, groupId }) => {
      const picture = Uint8Array.from(atob(jpeg), (c) => c.charCodeAt(0)).buffer
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('shotbook-photos')
        request.addEventListener('upgradeneeded', () => {
          const photos = request.result.createObjectStore('photos', { keyPath: 'id' })
          photos.createIndex('group', ['sessionId', 'groupId'])
          request.result.createObjectStore('counts')
        })
        request.addEventListener('success', () => resolve(request.result))
        request.addEventListener('error', () => reject(new Error('no database')))
      })
      const all = db.transaction('photos', 'readwrite')
      const place = { left: -0.13, top: 0.1, width: 0.26, height: 0.195, places }
      all.objectStore('photos').put({ id: 'p', sessionId, groupId, picture, ...place })
      await new Promise((resolve) => all.addEventListener('complete', resolve))
      db.close()
    },
    { jpeg: buffer.toString('base64'), places: group.shots, sessionId: session, groupId: group.id },
  )
}

test('a match of eight sheets, and a group with its photo, 60 shots and 60 velocities, are one page each', async ({
  page,
}, info) => {
  const setup = {
    cartridgeId: '38-special',
    distance: 25,
    disciplineId: 'dsb-25m-grosskaliber-38',
    aim: { x: 0, y: 0 },
  }
  const sheets = Array.from({ length: 8 }, (_, i) => ({
    ...setup,
    id: `m${i}`,
    name: `Sheet ${i + 1}`,
    faceId: i < 4 ? 'issf-25m-precision-50m-pistol' : 'issf-25m-rapid-fire-pistol',
    // the first has a shot that missed the paper
    ...(i === 0 ? { shots: shotsOf(4), misses: 1 } : { shots: shotsOf(5) }),
  }))
  const velocities = Array.from({ length: count }, (_, i) => ({
    velocity: 700 + i,
    ...(i === 0 && { coldBore: true }),
  }))
  // the widest cells: inner tens with their tenths, and numbers of four digits
  const shots = Array.from({ length: count }, (_, i) => ({ x: (i % 2 ? 1 : -1) * 0.0111, y: -0.0111 }))
  const long = { ...setup, id: 'long', name: 'Long', faceId: 'issf-25m-precision-50m-pistol', shots, velocities }
  await open(page, info, [
    { id: 'match', date: '2026-11-14', groups: sheets },
    { id: 'photo', date: '2026-11-15', notes: 'Wind\nNew load\nTrigger set', groups: [long] },
  ])
  await keepPhoto(page, 'photo', long)

  await page.goto('./#/sessions/match')
  await expect(page.getByRole('region', { name: 'Score' })).toContainText('390 of 400')
  expect(await pagesOf(page)).toBe(1)
  await expect(page.locator('.print-sheet header')).toContainText('390 of 400')
  await expect(page.locator('.print-hits').first().locator('span')).toHaveText([/^10/, /^10/, /^10/, /^10/, '0'])
  await page.keyboard.press('Shift')

  await page.goto('./#/sessions/photo/groups/long')
  await expect(page.getByRole('group', { name: 'Behind the shots' })).toBeAttached()
  expect(await pagesOf(page)).toBe(1)
  await expect(page.locator('.print-sheet img')).toHaveCount(1)
  await toPaper(page)
  expect(await onPaper(page.locator('.print-columns td:last-child'))).toHaveLength(count)
})

test('each kind of page of the Library reaches the paper with all its rows, and a guide with its answers', async ({
  page,
}) => {
  await startToPrint(page)
  /** Prints the page at `address`; gives the page made for it. */
  const printed = async (address: string) => {
    await page.goto(`./#/${address}`)
    await untilPrinted(page, () => page.getByRole('button', { name: 'Print', exact: true }).click())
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

  // a shell sold in several lengths: one is drawn, and all are named
  const shell = await printed('library/cartridges/12')
  expect(await onPaper(shell.getByRole('heading', { name: '12/70' }))).toEqual(['12/70'])
  expect(await onPaper(shell.getByRole('rowheader', { name: /^12\/(35 T|70|89)$/ }))).toHaveLength(3)
  expect(
    await onPaper(shell.getByText(/^Allowed in \d+ disciplines\. Check the rule book first \(\d+\)\.$/)),
  ).toHaveLength(1)
  await back()

  const face = await printed('library/faces/issf-10m-air-rifle')
  expect(await onPaper(target)).toHaveLength(1)
  expect(await onPaper(face.getByRole('rowheader', { name: /^(10|Inner ten)$/ }))).toHaveLength(2)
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

test('a weapon and a face have a page with a foot, which waits only for what it shows', async ({ page }, info) => {
  await page.route('**/assets/cartridges-*.js', (route) => route.abort())
  const path = info.outputPath('weapon.shotbook.json')
  const air = 'issf-10m-air-rifle'
  const combined = {
    weaponId: 'v',
    cartridgeId: '9-mm-luger',
    faceId: 'bds-z9-25m-kurzwaffe',
    disciplineId: 'bds-1101',
  }
  const group = { id: 'g', name: '', aim: { x: 0, y: 0 }, shots: shotsOf(5), weaponId: 'w', distance: 10 }
  const file = {
    format: 'shotbook',
    version: 7,
    weapons: [
      { id: 'w', name: 'Old rifle', notes: 'New spring' },
      { id: 'v', name: 'Old pistol', cartridgeId: '9-mm-luger' },
    ],
    sessions: [
      { id: 's', date: '2026-11-14', place: 'Club range', groups: [{ ...group, faceId: air, disciplineId: air }] },
      { id: 'k', date: '2026-11-15', groups: [{ ...group, ...combined }] },
    ],
  }
  writeFileSync(path, JSON.stringify(file))
  await startToPrint(page)
  await openFile(page, path)
  const sheet = page.locator('.print-sheet')
  const print = async (address: string) => {
    await page.goto(`./#/library/${address}`)
    await untilPrinted(page, () => page.getByRole('button', { name: 'Print', exact: true }).click())
    await toPaper(page)
  }
  await print('weapons/w')
  expect(await onPaper(sheet.getByText(/^(New spring|Club range|14 November 2026)$/))).toHaveLength(3)
  const styles = await sheet.locator('style').allTextContents()
  expect(styles.join('')).toContain('"Old rifle · Shotbook by RangeFoundry · "')
  await expect(sheet.getByRole('link')).toHaveCount(0)
  await page.emulateMedia({ media: null })
  await page.keyboard.press('Shift')

  await print(`faces/${air}`)
  await expect(sheet.getByText(/^Allowed in \d+ disciplines\.$/)).toBeVisible()
  // of the many disciplines the one that was shot
  await expect(sheet.getByRole('row', { name: /^ISSF/ })).toHaveText(/10m Air Rifle$/)
  await expect(sheet.getByText(/still loading|could not be loaded/)).toHaveCount(0)
  await page.emulateMedia({ media: null })
  await page.keyboard.press('Shift')

  // without the hole of its cartridge nothing tells that a stage counts for a second discipline
  await print('faces/bds-z9-25m-kurzwaffe')
  expect(await onPaper(sheet.getByText('The catalogue could not be loaded.'))).toHaveLength(1)
  await page.emulateMedia({ media: null })
  await page.keyboard.press('Shift')

  // its cartridge has no name without the catalogue
  await print('weapons/v')
  expect(await onPaper(sheet.getByText('The catalogue could not be loaded.'))).toHaveLength(1)
})

test('the sheet of a cartridge names the disciplines shot, with the one that a stage counts for', async ({
  page,
}, info) => {
  const setup = { cartridgeId: '9-mm-luger', faceId: 'bds-z9-25m-kurzwaffe', disciplineId: 'bds-1101', distance: 25 }
  const group = { id: 'g', name: '', aim: { x: 0, y: 0 }, shots: shotsOf(5), ...setup }
  await open(page, info, [{ id: 's', date: '2026-11-14', groups: [group] }])
  await page.goto('./#/library/cartridges/9-mm-luger')
  await untilPrinted(page, () => page.getByRole('button', { name: 'Print', exact: true }).click())
  await toPaper(page)
  const row = page.locator('.print-sheet').getByRole('row', { name: /25 m Kombi/ })
  await expect(row).toContainText('25 m Präzision Pistole bis 9 mm')
})

test('while the disciplines load, the paper of a session says so', async ({ page }, info) => {
  await page.route('**/assets/disciplines-*.js', () => {})
  await openSession(page, info)
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
    await expect(page.locator('.print-sheet')).toBeAttached({ timeout: 100 })
  }).toPass()
  await toPaper(page)
  expect(await onPaper(page.getByText('Names and scores are still loading.'))).toHaveLength(1)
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

/** What tells the load of a ladder in each of its texts. */
const grain = 6.479891e-5
const ammunition = [
  { id: 'own', name: 'Match 40', kind: 'load', lot: 'LX77', load: { charge: 40 * grain, powder: 'N140' } },
]
const groups = [41.6, 41.2, undefined].map((gr, i) => ({
  id: `g${i}`,
  name: i === 0 ? 'Best 41.6' : `Group ${i + 1}`,
  aim: { x: 0, y: 0 },
  ammunitionId: 'own',
  ...(gr !== undefined && { loadChange: { charge: gr * grain } }),
  distance: 100,
  position: 'prone',
  rest: 'bag, 41.6',
  velocities: [800, 803, 805].map((velocity) => ({ velocity })),
  shots: Array.from({ length: 3 }, (_, n) => at(n)),
}))
const ladder = { id: 's', date: '2026-12-29', test: 'ladder', name: 'Match 40 to 41.6', notes: 'step 0.4 gr', groups }
const changes = [{ id: 'c', date: '2026-12-01', parts: ['other'], note: 'now N140', was: {} }]

/** All of the page and of its foot, which is in its last style, and the title that the browser may print. */
const wordsOf = (page: Page) =>
  page.locator('.print-sheet').evaluate((e) => {
    const all = e.cloneNode(true)
    if (all instanceof Element) all.querySelector('style')?.remove()
    return `${document.title} ${all.textContent}`
  })

test('the load goes on paper only where it is ticked for this one print, then each group has its own', async ({
  page,
}, info) => {
  await open(page, info, [ladder], { version: 10, ammunition, weapons: [{ id: 'w', name: 'My rifle', changes }] })
  await page.getByRole('link', { name: /Match 40 to/ }).click()
  await expect(page.locator('.test-table').getByRole('link')).toHaveText([/^40\.0\sgr$/, /^41\.2\sgr$/, /^41\.6\sgr$/])
  const print = page.getByRole('button', { name: 'Print', exact: true })
  const ask = async (isInMenu = info.project.name !== 'desktop') => {
    if (isInMenu) await page.getByRole('button', { name: /^Actions: / }).click()
    await expect(print).toBeEnabled()
    await print.click()
    const sheet = page.getByRole('dialog', { name: 'Print' })
    await expect(sheet.getByRole('checkbox', { name: 'Print the load too' })).not.toBeChecked()
    await readQuestion(page)
    return sheet
  }
  const paper = page.locator('.print-sheet')
  const told = /(?<![\d.])4[01]|0\.4 |LX77|N140|Match|\bgr\b/
  const words = () => wordsOf(page)
  const plain = async () => {
    await expect(paper.getByRole('table', { includeHidden: true })).toBeAttached()
    expect(await words()).not.toMatch(told)
  }

  const dialog = await ask()
  await untilPrinted(page, () => dialog.getByRole('button', { name: 'Print', exact: true }).click())
  await plain()
  await expect(paper.getByRole('rowheader', { includeHidden: true })).toHaveText([
    'Group 1',
    'Group 2',
    'Group 3',
    /^All loads together/,
  ])
  // what holds for any load is on paper too
  await expect(paper).toContainText('With one and the same load, the largest of 3 groups of 3 is at least 1.9 times')
  await expect(paper).toContainText(/CEP: [^·]+\(likely [^·]+\)\s· 9\sshots/)
  await expect(paper).toContainText(/Velocity SD: 2\.5\sm\/s \(likely [^·]+\)\s· 9\svelocities/)
  await expect(paper).toContainText('prone')
  await page.keyboard.press('Shift')
  await expect(page).toHaveTitle(/^Match 40/)

  const second = await ask()
  await second.getByRole('checkbox').check()
  await untilPrinted(page, () => second.getByRole('button', { name: 'Print', exact: true }).click())
  await expect(paper.getByRole('rowheader', { includeHidden: true })).toHaveText([
    /^40\.0\sgr/,
    /^41\.2\sgr/,
    /^41\.6\sgr/,
    /^All loads together/,
  ])
  await expect(paper).toContainText(/N140.*LX77/)
  await expect(paper).toContainText('bag, 41.6')
  // the print command of the browser, with no touch or key before it
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await plain()

  await keepPhoto(page, 's', { id: 'g0', shots: groups[0]?.shots ?? [] })
  await page.goto('./#/sessions/s/groups/g0')
  await expect(page.getByRole('heading', { name: /41\.6/, level: 1 })).toBeVisible()
  // it is there for the tick, and gone without it: people write the load beside the holes
  await expect(paper.locator('img')).toBeAttached()
  await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
  await expect(paper.getByRole('heading', { name: 'Group 3', includeHidden: true })).toBeAttached()
  await expect(paper.locator('img')).toHaveCount(0)
  expect(await words()).not.toMatch(told)
  await page.keyboard.press('Shift')
  const third = await ask(true)
  await third.getByRole('checkbox').check()
  await untilPrinted(page, () => third.getByRole('button', { name: 'Print', exact: true }).click())
  await expect(paper.locator('img')).toBeAttached()
  await page.keyboard.press('Shift')

  await goTo(page, 'Sessions')
  await expect(page.getByRole('link', { name: /Match 40 to/ })).toBeVisible()
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
    await expect(paper).toContainText('Load ladder', { timeout: 100 })
  }).toPass()
  await plain()

  // a change has the paper of its weapon, also where that is not beside it
  await page.goto('./#/library/weapons/w/changes/c')
  await expect(page.getByText(/now N140/).first()).toBeVisible()
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
    await expect(paper).toContainText('My rifle', { timeout: 100 })
  }).toPass()
  expect(await words()).not.toMatch(told)
})
