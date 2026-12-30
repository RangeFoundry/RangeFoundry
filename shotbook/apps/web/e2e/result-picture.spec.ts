/** The result of a group as one picture. */
import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import sharp from 'sharp'
import { de } from '../../../packages/texts/src/text-de.ts'
import {
  cutOff,
  doubleText,
  fixture,
  goToGroup,
  groupAction,
  newPhoto,
  openFile,
  openOldFile,
  readQuestion,
  start,
} from './app.ts'
import { addMarked, pick, searched } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Result as picture' })
const picture = (page: Page) => sheet(page).getByRole('img', { name: /^Shots: / })

async function openGroup(page: Page): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
}

/** Opens a file with one group, which has `values`. */
async function openShots(page: Page, info: TestInfo, values: object): Promise<void> {
  const group = { id: 'g', name: 'Group Mine', aim: { x: 0, y: 0 }, ...values }
  const sessions = [{ id: 's', date: '2026-11-14', place: 'Club range', notes: 'my note', groups: [group] }]
  const path = info.outputPath('one-group.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions }))
  await start(page)
  await openFile(page, path)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page, 'Group Mine')
}

async function openPicture(page: Page): Promise<void> {
  await groupAction(page, 'Result as picture')
  await expect(picture(page)).toBeVisible()
  // the letters and the photo come after the first drawing
  await page.waitForTimeout(500)
}

async function save(page: Page, name = 'shotbook-2026-11-14.jpg'): Promise<Buffer> {
  const download = page.waitForEvent('download')
  await sheet(page).getByRole('button', { name: 'Save picture' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe(name)
  return readFileSync(await file.path())
}

/** The pixels of a picture. */
async function pixelsOf(file: Buffer) {
  const { data, info } = await sharp(file).raw().toBuffer({ resolveWithObject: true })
  const at = (x: number, y: number) => {
    const i = (Math.round(y) * info.width + Math.round(x)) * info.channels
    return { r: data[i] ?? 0, g: data[i + 1] ?? 0, b: data[i + 2] ?? 0 }
  }
  return { ...info, data, at }
}

/** Where the rings of the shots lie in the picture, px, by the drawing it is made from; and where that ends. */
const ringsIn = (page: Page) =>
  sheet(page)
    .locator('svg[role="group"]')
    .evaluate((svg) => {
      const [x = 0, y = 0, w = 1, h = 1] = (svg.getAttribute('viewBox') ?? '').split(/[ ,]+/).map(Number)
      const scale = Math.min(1080 / w, 1350 / h)
      const left = (1080 - Math.round(w * scale)) / 2
      const rings = [...svg.querySelectorAll('circle[stroke="#fff"][fill="none"]')].map((ring) => {
        const of = (name: string) => Number(ring.getAttribute(name))
        return {
          x: left + (of('cx') - x) * scale,
          y: (of('cy') - y) * scale,
          r: of('r') * scale,
          // the white edge is twice as wide as the ring
          line: (of('stroke-width') * scale) / 2,
        }
      })
      return { rings, end: Math.round(h * scale) }
    })

const turns = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)

/** The lines of words from `top` on: the first and last px of ink of each, down and across. */
async function linesIn(file: Buffer, top: number) {
  const { width, height, at } = await pixelsOf(file)
  const lines: { top: number; bottom: number; left: number; right: number }[] = []
  for (let y = top + 4; y < height; y++) {
    const inked = Array.from({ length: width }, (_, x) => x).filter((x) => at(x, y).g < 170)
    const [left] = inked
    const right = inked.at(-1)
    if (left === undefined || right === undefined) continue
    const line = lines.at(-1)
    if (line?.bottom !== y - 1) lines.push({ top: y, bottom: y, left, right })
    else Object.assign(line, { bottom: y, left: Math.min(line.left, left), right: Math.max(line.right, right) })
  }
  // the dots of a line of low letters
  return lines.filter((l) => l.bottom - l.top > 12)
}

/** Makes the page a phone that shares files; `shares` of the window has what each got, and what ends it. */
const withShare = (page: Page) =>
  page.addInitScript(() => {
    const shares: { got: unknown; reject: (e: Error) => void }[] = []
    Reflect.set(window, 'shares', shares)
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', {
      value: (data: ShareData) =>
        new Promise<void>((_, reject) => {
          shares.push({ got: { keys: Object.keys(data), type: data.files?.[0]?.type }, reject })
        }),
    })
  })

/** How much a place between two rings varies: a photo has noise there, a drawn target none. */
const noise = async (file: Buffer) =>
  (await sharp(await sharp(file).extract({ left: 500, top: 330, width: 40, height: 40 }).png().toBuffer()).stats())
    .channels[0]?.stdev ?? 0

// an iPhone draws and saves with an engine of its own
for (const engine of ['', ' @webkit'])
  test(`shows the target on the screen, with no private words and nothing hidden in the file${engine}`, async ({
    page,
  }) => {
    const sent: string[] = []
    await openGroup(page)
    await newPhoto(page)
    await pick(page, await facePhoto())
    await searched(page)
    await addMarked(page)
    await expect(page.getByText(/^Shots replaced with 6/)).toBeVisible()
    page.on('request', (r) => {
      if (r.method() !== 'GET') sent.push(r.url())
    })
    await openPicture(page)
    const words = (await picture(page).getAttribute('alt')) ?? ''
    expect(words).toMatch(/^Shots: 6\. Score: \d+ \([\d.]+ in tenths\)\. Extreme spread: [\d.]+ mm \([^)]+\)\. /)
    expect(words).toContain('14 November 2026')
    expect(words).not.toContain('Club range')
    await expect(sheet(page).getByRole('button', { name: 'Photo', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const ringsOnPhoto = ringsIn(page)
    const onPhoto = await save(page)
    await sheet(page).getByRole('button', { name: 'Drawn', exact: true }).click()
    await page.waitForTimeout(500)
    const drawn = await save(page)
    for (const file of [onPhoto, drawn]) {
      const { width, exif, xmp, iptc, comments } = await sharp(file).metadata()
      expect({ width, exif, xmp, iptc, comments }).toEqual({ width: 1080 })
    }
    const { rings, end } = await ringsOnPhoto
    expect(rings).toHaveLength(6)
    const { at } = await pixelsOf(onPhoto)
    for (const { x, y, r, line } of rings) {
      const onRing = turns.map((a) => at(x + r * Math.cos(a), y + r * Math.sin(a)))
      expect(onRing.filter((c) => c.b > c.r + 60).length).toBeGreaterThanOrEqual(10)
      // the ring lies on the edge of the hole: light inside, and black right outside of it; a plate covers a part
      const inside = turns.map((a) => at(x + (r - 2 * line) * Math.cos(a), y + (r - 2 * line) * Math.sin(a)))
      expect(inside.filter((c) => c.r > 110).length).toBeGreaterThanOrEqual(11)
      const edges = turns.map((a) => {
        let reach = r + 3 * line
        while (reach < 200 && at(x + reach * Math.cos(a), y + reach * Math.sin(a)).r > 110) reach++
        return reach
      })
      expect(edges.filter((reach) => reach < r + 4.5 * line).length).toBeGreaterThanOrEqual(11)
    }
    // the three labels, the three values, the tenths beside the angle, the setup, the date, the maker
    const lines = await linesIn(onPhoto, end)
    expect(lines).toHaveLength(6)
    // the first two have all columns
    for (const line of lines.slice(0, 2)) expect(line.left < 200 && line.right > 400).toBe(true)
    expect(await noise(onPhoto)).toBeGreaterThan((await noise(drawn)) + 0.5)
    expect(sent).toEqual([])
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze()
    expect(scan.violations.map((v) => v.id)).toEqual([])
  })

for (const { name, faceId, shots, words, colours, view, aims } of [
  {
    name: 'a sheet of several bulls without rings',
    faceId: 'bds-z6-50m-symbol',
    shots: [
      { x: 0.003, y: 0.004 },
      { x: 0.129, y: -0.005 },
      { x: 0.247, y: 0.006 },
      { x: 0.38, y: 0.002 },
      { x: 0.186, y: -0.15 },
    ],
    words: 'Shots: 5. Extreme spread: 13.43 mm. Each shot is measured from its own bull. 14 November 2026.',
    // 550 mm around its figures: the last shot, and a disc that has none
    colours: [
      { x: 535, y: 493, blue: true },
      { x: 229, y: 881, blue: false },
    ],
    view: '-86.4 -101.15 550 550',
    aims: 0,
  },
  {
    name: 'a sheet of several bulls with a shot beside it, which the picture names,',
    faceId: 'wrabf-50m',
    shots: [
      { x: -0.09, y: 0.112 },
      { x: -0.036, y: 0.109 },
      { x: -0.0926, y: 0.25 },
    ],
    words:
      'Shots: 3. Score: 20 (1 inner ten). Extreme spread: 141.01 mm. 1 shot lies outside the view. Under 5 shots: sizes are rough. Each shot is measured from its own bull. Bull 1 holds 2 shots, but the rules allow 1. The score counts them all. 14 November 2026.',
    colours: [],
    view: '-187.328 -145.8 408.456 291.6',
    aims: 0,
  },
  {
    name: 'a group without a target face',
    faceId: undefined,
    shots: [
      { x: 0.01, y: 0.02 },
      { x: -0.03, y: 0.01 },
    ],
    words: 'Shots: 2. Extreme spread: 41.23 mm. Under 5 shots: sizes are rough. 14 November 2026.',
    colours: [],
    view: '-32.4 -37.4 44.8 44.8',
    aims: 1,
  },
])
  test(`${name} is whole, and the same in the dark theme`, async ({ page }, info) => {
    await openShots(page, info, { faceId, shots })
    await openPicture(page)
    await expect(picture(page)).toHaveAttribute('alt', words)
    const drawing = sheet(page).locator('svg[role="group"]')
    const box = async () => (await drawing.getAttribute('viewBox'))?.split(' ').map((n) => +Number(n).toFixed(3))
    await expect.poll(box).toEqual(view.split(' ').map(Number))
    await expect(drawing.locator('[aria-label="Point of aim"]')).toHaveCount(aims)
    const light = await pixelsOf(await save(page))
    for (const { x, y, blue } of colours) {
      const { r, b } = light.at(x, y)
      expect(r).toBeLessThan(60)
      expect(b > r + 60).toBe(blue)
    }
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.reload()
    await openPicture(page)
    const dark = await pixelsOf(await save(page))
    expect(dark.data.length).toBe(light.data.length)
    expect(dark.data.reduce((most, x, i) => Math.max(most, Math.abs(x - (light.data[i] ?? 0))), 0)).toBeLessThan(40)
  })

test('the share sheet of the phone gets the file alone, once at a time, and only a failure is said', async ({
  page,
}) => {
  await withShare(page)
  await openGroup(page)
  await openPicture(page)
  const share = sheet(page).getByRole('button', { name: 'Share result' })
  const failed = page.getByText('Sharing did not work here. Save the picture instead.')
  const got = () => page.evaluate(() => Reflect.get(window, 'shares').map((s: { got: unknown }) => s.got))
  const endWith = (error: string) =>
    page.evaluate((name) => Reflect.get(window, 'shares').at(-1).reject(new DOMException('', name)), error)
  const file = { keys: ['files'], type: 'image/jpeg' }
  await share.dblclick()
  expect(await got()).toEqual([file])
  // the user closed it
  await endWith('AbortError')
  await share.click()
  expect(await got()).toEqual([file, file])
  await expect(failed).toHaveCount(0)
  await endWith('NotAllowedError')
  await expect(failed).toBeVisible()
  await share.click()
  await expect(failed).toHaveCount(0)
})

test('keeps the marks of figures that are not sure', async ({ page }, info) => {
  const shots = [
    { x: 0.001, y: 0.002 },
    { x: 0.003, y: 0.004 },
    { x: 0.004, y: 0, excluded: true },
  ]
  const cartridgeId = 'an-unknown-cartridge-whose-id-is-wider-than-the-whole-picture'
  await openShots(page, info, { suggestedFaceId: 'bdmp-nr6', cartridgeId, shots })
  await openPicture(page)
  const words = (await picture(page).getAttribute('alt')) ?? ''
  for (const said of [
    'Shots: 2.',
    '1 excluded',
    'Under 5 shots: sizes are rough.',
    'target face, which is not confirmed',
  ])
    expect(words).toContain(said)
  expect(words).not.toMatch(/Mine|Club range|my note/)
  expect(words).not.toContain('..')
  const end = await sheet(page)
    .locator('svg[role="group"]')
    .evaluate((svg) => {
      const [, , w = 1, h = 1] = (svg.getAttribute('viewBox') ?? '').split(/[ ,]+/).map(Number)
      return Math.round(h * Math.min(1080 / w, 1350 / h))
    })
  const lines = await linesIn(await save(page), end)
  // the labels, the values, three marks of which the last takes two lines, the cartridge in two, the date, the maker
  expect(lines).toHaveLength(10)
  for (const line of lines) expect(line.right).toBeLessThanOrEqual(1080 - 48 + 2)
})

/** A group with every part that the picture can show. */
const scored = {
  faceId: 'issf-50m-rifle',
  distance: 50,
  cartridgeId: '308-win',
  shots: [
    { x: 0.001, y: 0.002 },
    { x: 0.012, y: -0.004 },
    { x: 0.03, y: 0.021 },
  ],
}

test('leaves out what is switched off, with its marks, also the next time', async ({ page }, info) => {
  await openShots(page, info, scored)
  await openPicture(page)
  const part = (name: string) => sheet(page).getByRole('checkbox', { name })
  const before = await pixelsOf(await save(page))
  // the angle would give the distance away
  await part('Distance').press('Space')
  await expect(picture(page)).toHaveAttribute('alt', /Extreme spread: 34\.67 mm\. /)
  for (const name of ['Extreme spread', 'Cartridge', 'Date']) await part(name).press('Space')
  const words = /^Shots: 3\. Score: \d+ \([^)]+\)\.$/
  await expect(picture(page)).toHaveAttribute('alt', words)
  // the mark that sizes are rough is a line of the picture
  const after = await pixelsOf(await save(page, 'shotbook.jpg'))
  expect(after.height).toBeLessThan(before.height - 40)
  await page.reload()
  await openPicture(page)
  await expect(picture(page)).toHaveAttribute('alt', words)
  expect((await pixelsOf(await save(page, 'shotbook.jpg'))).height).toBe(after.height)
})

test('has the score that the screen shows', async ({ page }, info) => {
  await openShots(page, info, scored)
  const strip = page.getByRole('region', { name: 'Pinned statistics' })
  const [, rings, tenths] = /Score(\d+) ([\d.]+ in tenths)/.exec((await strip.textContent()) ?? '') ?? []
  expect(tenths).toBeDefined()
  await openPicture(page)
  const words = (await picture(page).getAttribute('alt')) ?? ''
  expect(words).toContain(`Score: ${rings} (${tenths}, 1 inner ten).`)
})

test('in German at 320 px with large text no letter of the buttons is cut off', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await withShare(page)
  await openGroup(page)
  await page.goto('./#/settings')
  await page.getByRole('combobox', { name: 'Language' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await doubleText(page)
  await page.goto('./#/sessions')
  await page.getByRole('link', { name: /14\. November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await expect(page.getByRole('heading', { name: / Group 1$/, level: 1 })).toBeVisible()
  await page.getByRole('button', { name: /^Aktionen: / }).click()
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: de['result.picture'] }).click()
  const buttons = page.getByRole('dialog').getByRole('button', { name: /^(Bild speichern|Ergebnis teilen)$/ })
  await expect(buttons).toHaveCount(2)
  await page.waitForTimeout(500)
  await page.screenshot({ path: info.outputPath('german.png') })
  expect(await cutOff(buttons)).toEqual([0, 0])
})
