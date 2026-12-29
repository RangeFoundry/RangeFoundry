/** A target of the user's own: entered once, then chosen, scored, drawn, found on a photo and carried along like one of the catalogue. */
import { readFileSync, writeFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import sharp from 'sharp'
import { render } from '../../../packages/target-recognition/test/face-render.ts'
import {
  closeSetup,
  cutOff,
  doubleText,
  goTo,
  goToGroup,
  keepPlaces,
  openFile,
  openSetup,
  readQuestion,
  saveFile,
  sessionAction,
  sideways,
  start,
} from './app.ts'
import { expectAxe, marks, openPhoto, pick, searched, setupFace } from './photo-screen.ts'

const form = (page: Page) => page.getByRole('dialog', { name: /^(Add your own|Edit) target$/ })
const field = (page: Page, name: string) => form(page).getByRole('textbox', { name, exact: true })

/** Rings 10 to 5 from 36 mm in steps of 28 mm: no face of the catalogue has these. */
async function enter(page: Page, name: string): Promise<void> {
  await field(page, 'Name').fill(name)
  await field(page, 'Diameter of the 10 (mm)').fill('36')
  await field(page, 'Diameter added by each ring (mm)').fill('28')
  await field(page, 'Lowest ring').fill('5')
  await form(page).getByRole('button', { name: 'Fill in the rings' }).click()
  await expect(field(page, 'Diameter of ring 5 (mm)')).toHaveValue('176')
  await field(page, 'Diameter of the black (mm)').fill('120')
}

const save = async (page: Page) => {
  await form(page).getByRole('button', { name: 'Save target' }).click()
  await expect(form(page)).toHaveCount(0)
}

/** A file of one session with a group of three shots, 0, 20 and 50 mm from the centre, of 9 mm bullets. */
function threeShots(path: string): string {
  const shots = [0, 0.02, 0.05].map((x) => ({ x, y: 0 }))
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots, cartridgeId: '9-mm-luger', distance: 25 }
  const session = { id: 's', date: '2026-11-14', groups: [group] }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions: [session] }))
  return path
}

const openGroup = async (page: Page) => {
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
}

const face = (page: Page) => page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Target face/ })

/** The score on the screen of the group. */
const expectScore = (page: Page, rings: number) =>
  expect(page.getByRole('main')).toContainText(new RegExp(String.raw`Score\s*${rings}(?!\d)`))

test('a target entered from a group scores it, and an edit or a delete leaves that score', async ({ page }, info) => {
  await start(page)
  await openFile(page, threeShots(info.outputPath('three.shotbook.json')))
  await openGroup(page)
  await openSetup(page)
  await face(page).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await expect(form(page)).toBeVisible()
  await readQuestion(page)
  await enter(page, 'Club target')
  await form(page).getByRole('checkbox', { name: 'Ring 10 is white' }).check()
  await expectAxe(page, 'own target form')
  expect(await sideways(page)).toBeLessThanOrEqual(0)
  await save(page)
  await expect(face(page)).toContainText('Club target')
  await expect(face(page)).toBeFocused()
  await closeSetup(page)
  // 10, 10 and 8: the hole at 20 mm touches the ten of 18 mm radius, the one at 50 mm ring 8 of 46 mm
  await expectScore(page, 28)

  // what was shot comes first
  await goTo(page, 'Library')
  const yours = page.getByRole('list', { name: 'Yours' })
  await expect(yours.getByRole('link')).toHaveText(['9 mm Luger'])
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await expect(yours.getByRole('link')).toHaveText(['Club target'])
  const own = page.getByRole('listitem').filter({ hasText: 'Your own target' })
  await expect(own).toHaveCount(1)
  await own.getByRole('link', { name: 'Club target' }).click()
  await expect(page.getByRole('group', { name: 'Face Club target' })).toBeVisible()
  await page.getByRole('button', { name: 'Edit target' }).click()
  await field(page, 'Name').fill('Club target 2')
  await field(page, 'Diameter of ring 10 (mm)').fill('10')
  await save(page)
  await expect(page.getByRole('heading', { name: 'Club target 2', level: 1 })).toBeVisible()
  await expect(page.getByRole('row', { name: '10 10.00 mm' })).toBeVisible()
  // the edited one has another id, and is still the one that was shot on
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await expect(yours.getByRole('listitem')).toHaveText(/^Club target 2.*1\ssession\s· 3\sshots\s· last /)

  await goTo(page, 'Sessions')
  await openGroup(page)
  await expectScore(page, 28)
  await openSetup(page)
  await expect(face(page)).toHaveText(/Club target$/)
  await face(page).click()
  const ownOnes = page.getByRole('region', { name: 'Your own targets' })
  await expect(ownOnes.getByRole('listitem')).toHaveCount(1)
  // the picker drops a tap that follows the one that opened it
  await readQuestion(page)
  await ownOnes.getByRole('button', { name: /^Club target 2/ }).click()
  await keepPlaces(page)
  await expect(face(page)).toHaveText(/Club target 2$/)
  await closeSetup(page)
  await expectScore(page, 27)

  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('link', { name: 'Club target 2' }).click()
  await page.getByRole('button', { name: 'Delete' }).click()
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByRole('heading', { name: 'Library', level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^All \d+$/ })).toBeVisible()
  await expect(own).toHaveCount(0)
  await goTo(page, 'Sessions')
  await openGroup(page)
  await expectScore(page, 27)
  // the deleted one is still known as the face the shots were measured by
  await openSetup(page)
  await expect(face(page)).toHaveText(/Club target 2$/)
  await face(page).click()
  await page.getByRole('searchbox').fill('issf 50m rifle')
  await page.getByRole('searchbox').press('Enter')
  await keepPlaces(page)
  await expect(face(page)).toContainText('50m Rifle Target')
})

test('its shots count in whole rings also in a discipline that counts tenths', async ({ page }, info) => {
  const rings = [
    { value: 9, diameter: 0.1 },
    { value: 10, diameter: 0.05 },
  ]
  const own = { id: 'own', name: 'Club target', rings, blackDiameter: 0.1 }
  const shots = [{ x: 0, y: 0 }]
  const setup = { faceId: 'own', disciplineId: 'issf-50m-rifle-prone', cartridgeId: '9-mm-luger', distance: 50 }
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots, misses: 1, ...setup }
  const sessions = [{ id: 's', date: '2026-11-14', groups: [group] }]
  const path = info.outputPath('own.shotbook.json')
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 6, faces: [own], sessions }))
  await start(page)
  await openFile(page, path)
  await openGroup(page)
  await expectScore(page, 10)
  await expect(page.getByText('10 · 0', { exact: true }).filter({ visible: true })).toHaveCount(1)
})

test('a file of all sessions and one of a single session bring the target to another device', async ({
  page,
  browser,
}, info) => {
  await start(page)
  await openFile(page, threeShots(info.outputPath('three.shotbook.json')))
  await openGroup(page)
  await openSetup(page)
  await face(page).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await readQuestion(page)
  await enter(page, 'Club target')
  await save(page)
  await closeSetup(page)
  // one that no group uses is in the backup only
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await enter(page, 'Spare target')
  await save(page)
  await expect(page.getByRole('heading', { name: 'Spare target', level: 1 })).toBeVisible()
  await goTo(page, 'Sessions')
  const all = await saveFile(page)
  const download = page.waitForEvent('download')
  await sessionAction(page, '14 November 2026', 'Save as file')
  const one = info.outputPath('one.shotbook.json')
  await (await download).saveAs(one)
  writeFileSync(info.outputPath('all.shotbook.json'), all)

  for (const [path, names] of [
    [info.outputPath('all.shotbook.json'), ['Club target', 'Spare target']],
    [one, ['Club target']],
  ] as const) {
    const { viewport = null, isMobile = false, hasTouch = false, baseURL = '' } = info.project.use
    const context = await browser.newContext({ viewport, isMobile, hasTouch, baseURL })
    const other = await context.newPage()
    await start(other)
    await openFile(other, path)
    await openGroup(other)
    await expectScore(other, 28)
    await goTo(other, 'Library')
    await other.getByRole('tab', { name: 'Target faces' }).click()
    const own = other.getByRole('listitem').filter({ hasText: 'Your own target' }).getByRole('link')
    await expect(own).toHaveText([...names])
    await context.close()
  }
})

test('a form with something typed asks before it closes, and a target without a session can be saved', async ({
  page,
}) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  const add = page.getByRole('button', { name: /^Add your own/ })
  const question = page.getByRole('dialog', { name: 'Discard your changes?' })
  await add.click()
  await expect(form(page)).toBeVisible()
  await expect(form(page).getByRole('button', { name: 'Save target' })).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(form(page)).toHaveCount(0)

  await add.click()
  await enter(page, 'Club target')
  const ways = [
    () => page.keyboard.press('Escape'),
    () => form(page).getByRole('button', { name: 'Close' }).click(),
    () => page.goBack(),
  ]
  for (const leave of ways) {
    await leave()
    await expect(question).toBeVisible()
    await readQuestion(page)
    await question.getByRole('button', { name: 'Cancel' }).click()
    await expect(question).toHaveCount(0)
    await expect(field(page, 'Name')).toHaveValue('Club target')
  }
  await page.keyboard.press('Escape')
  await readQuestion(page)
  await question.getByRole('button', { name: 'Discard' }).click()
  await expect(form(page)).toHaveCount(0)
  await add.click()
  await expect(field(page, 'Name')).toHaveValue('')
  await enter(page, 'Club target')
  await save(page)

  // a new name alone: the same target, at the same address
  await expect(page.getByRole('heading', { name: 'Club target', level: 1 })).toBeVisible()
  const address = page.url()
  await page.getByRole('button', { name: 'Edit target' }).click()
  await field(page, 'Name').fill('Club target 2')
  await save(page)
  await expect(page.getByRole('heading', { name: 'Club target 2', level: 1 })).toBeVisible()
  expect(page.url()).toBe(address)

  await goTo(page, 'Sessions')
  await expect(page.getByText('Photo of a target')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save file', exact: true }).click()
  const file = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
  expect(file.faces.map((f: { name: string }) => f.name)).toEqual(['Club target 2'])
})

test('with large text on a small phone nothing in the form is cut off, and every button fits a finger', async ({
  page,
}) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await enter(page, 'Club target')
  await page.setViewportSize({ width: 320, height: 640 })
  const narrow = () =>
    form(page).evaluate((dialog) => {
      const { right } = dialog.getBoundingClientRect()
      const boxes = [...dialog.querySelectorAll('button, input:not([type="checkbox"])')]
      return boxes.flatMap((e) => {
        const box = e.getBoundingClientRect()
        const isCut = e instanceof HTMLInputElement && e.scrollWidth > e.clientWidth
        const fits = box.right <= right && Math.min(box.width, box.height) >= 43.9 && !isCut
        return fits ? [] : [`${e.getAttribute('aria-label') ?? e.textContent}: ${box.width} × ${box.height}`]
      })
    })
  expect(await narrow()).toEqual([])
  await doubleText(page)
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe('32px')
  expect(await narrow()).toEqual([])
  expect(Math.max(...(await cutOff(form(page).getByRole('button'))))).toBe(0)
  expect(await form(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0)
  // the page behind it: a wider one makes a phone lay out the form wider than the screen
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

test('on a low screen the drawing scrolls away with the fields', async ({ page }) => {
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await expect(form(page)).toBeVisible()
  const isInView = async (height: number) => {
    await page.setViewportSize({ width: 390, height })
    await field(page, 'Sheet width, if known (mm)').scrollIntoViewIfNeeded()
    await field(page, 'Sheet width, if known (mm)').focus()
    return page.locator('.own-face-drawing').evaluate((e) => getComputedStyle(e).position === 'sticky')
  }
  expect(await isInView(844)).toBe(true)
  expect(await isInView(420)).toBe(false)
  await expect(page.locator('.own-face-drawing')).not.toBeInViewport()
})

for (const engine of ['', ' @webkit'])
  test(`going back through the fields, none is under the drawing, also with a tall sheet${engine}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 664 })
    await start(page)
    await goTo(page, 'Library')
    await page.getByRole('tab', { name: 'Target faces' }).click()
    await page.getByRole('button', { name: /^Add your own/ }).click()
    await readQuestion(page)
    await enter(page, 'Club target')
    const drawing = page.locator('.own-face-drawing')
    const expectNoneCovered = async () => {
      const covered: number[] = []
      for (const input of (
        await form(page).getByRole('textbox').or(form(page).locator('summary')).all()
      ).toReversed()) {
        await input.focus()
        const top = await input.evaluate((e) => e.getBoundingClientRect().top)
        const edge = await drawing.evaluate((e) => e.getBoundingClientRect().bottom)
        if (top < edge) covered.push(top - edge)
      }
      expect(covered).toEqual([])
      await expect(drawing).toBeInViewport()
    }
    await expectNoneCovered()
    await field(page, 'Sheet width, if known (mm)').fill('200')
    await field(page, 'Sheet height, if known (mm)').fill('500')
    await expectNoneCovered()
  })

test('a long word in the name breaks on the page of the target', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await start(page)
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await readQuestion(page)
  await enter(page, 'Vereinsmeisterschaftsscheibe')
  await save(page)
  await expect(page.getByRole('heading', { name: 'Vereinsmeisterschaftsscheibe', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Edit target' })).toBeVisible()
  expect(await sideways(page)).toBeLessThanOrEqual(0)
})

test('the photo search finds the holes by an own target', async ({ page }, info) => {
  const record = {
    id: 'x',
    name: 'x',
    rings: [176, 148, 120, 92, 64, 36].map((value, i) => ({ value: 5 + i, diameter: { value } })),
    blackDiameter: { value: 120 },
  }
  const { image } = render({
    face: record,
    line: 0.4,
    noise: 2,
    holes: [
      { x: 0, y: 12, diameter: 9 },
      { x: 30, y: -14, diameter: 9 },
      { x: -26, y: 20, diameter: 9 },
    ],
    holeGrey: 205,
    sheet: { box: [-101, -101, 101, 101], background: 95 },
    camera: { width: 1200, height: 900, pxPerMm: 4, tilt: 4, roll: 2, depth: 5 },
  })
  const raw = { width: image.width, height: image.height, channels: 4 } as const
  const buffer = await sharp(Buffer.from(image.data.buffer), { raw }).removeAlpha().jpeg({ quality: 90 }).toBuffer()

  await start(page)
  await openFile(page, threeShots(info.outputPath('three.shotbook.json')))
  // nothing says which target it is
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('button', { name: /^Add your own/ }).click()
  await enter(page, 'Club target')
  await save(page)
  await goTo(page, 'Sessions')
  await openPhoto(page)
  await pick(page, { name: 'own.jpg', mimeType: 'image/jpeg', buffer })
  await searched(page)
  await expect(setupFace(page)).toContainText('Club target')
  await expect(marks(page)).toHaveCount(3)
})
