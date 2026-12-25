/** The one screen of a group with its photo: a long search, taps after a scroll, Undo and Redo over the photo and the group, and narrow, low, dark and German screens. */
import { writeFileSync } from 'node:fs'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import { isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import {
  addGroup,
  chooseTool,
  closeSetup,
  doubleText,
  goTo,
  newPhoto,
  openFile,
  openSetup,
  readQuestion,
  sideways,
  start,
  startSession,
  typeShots,
} from './app.ts'
import {
  add,
  addMarked,
  discard,
  expectAxe,
  leaving,
  marks,
  photo,
  pick,
  scaleRow,
  searched,
  searching,
  setupFace,
  tap,
} from './photo-screen.ts'
import { facePhoto, lightCentrePhoto, onPhoto, type PhotoFile, plainPhoto } from './photos.ts'

const isDesktop = (info: TestInfo) => info.project.name === 'desktop'
const undo = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Undo', exact: true })
const redo = (page: Page) => page.getByRole('main').getByRole('button', { name: 'Redo', exact: true })
const target = (page: Page) => page.getByRole('group', { name: /^Target:/ })
const shots = (page: Page) => target(page).getByRole('button', { name: /^Shot \d+:/ })
const own = (page: Page) => page.getByRole('button', { name: /^Mark \d+, by you/ })

/** Sets the distance of the group. */
async function setDistance(page: Page, distance: string): Promise<void> {
  await openSetup(page)
  await page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Distance/ })
    .click()
  await readQuestion(page)
  await page.getByRole('button', { name: distance, exact: true }).click()
  await closeSetup(page)
}

test.describe('while the search takes long', () => {
  // its worker would answer for the model
  test.use({ serviceWorkers: 'block' })

  test('holes can be tapped, the page scrolls, a cartridge can be set, and leaving asks', async ({
    page,
    context,
  }, info) => {
    const { promise: held, resolve: goOn } = Promise.withResolvers<undefined>()
    await context.route('**/*.wasm', async (route) => {
      await held
      await route.continue()
    })
    await start(page)
    await pick(page, await facePhoto())
    await expect(photo(page)).toBeVisible({ timeout: 30_000 })
    await expect(searching(page)).toBeVisible()
    const size = page.viewportSize()
    await page.setViewportSize({ width: 320, height: 568 })
    await expect.poll(() => sideways(page)).toBeLessThanOrEqual(0)
    await page.screenshot({ path: info.outputPath('searching.png') })
    if (size) await page.setViewportSize(size)

    await tap(page, onPhoto({ x: 0, y: 65 }))
    await expect(own(page)).toHaveCount(1)
    await expect(undo(page)).toBeEnabled()

    // the page of a computer nearly fits its window
    const before = await page.evaluate(() => scrollY)
    await page.mouse.move(200, 300)
    await page.mouse.wheel(0, before > 0 ? -200 : 200)
    if (!isDesktop(info)) await expect.poll(() => page.evaluate(() => scrollY)).not.toBe(before)

    // offered beside the sign of the search, and for the group itself
    await page.getByRole('button', { name: 'Cartridge: choose, for a faster search' }).click()
    const list = page.getByRole('dialog', { name: 'Cartridge' })
    await list.getByRole('searchbox').fill('308 win')
    await readQuestion(page)
    await list
      .getByRole('button', { name: /^308 Win\./ })
      .first()
      .click()
    await expect(page.getByRole('button', { name: 'Cartridge: choose, for a faster search' })).toHaveCount(0)
    await expect(searching(page)).toBeVisible()
    await expect(own(page)).toHaveCount(1)

    await page.goBack()
    await expect(leaving(page)).toBeVisible()
    await readQuestion(page)
    await leaving(page).getByRole('button', { name: 'Keep editing' }).click()
    await expect(leaving(page)).toHaveCount(0)

    goOn(undefined)
    await searched(page)
    // the hole of the user stays beside those found
    await expect(own(page)).toHaveCount(1)
    expect(await marks(page).count()).toBeGreaterThan(5)
    await expect(scaleRow(page)).toContainText('308 Win.')
  })
})

test('without a scale, or with a guessed one, the row under the photo says so and stands open', async ({ page }) => {
  await start(page)
  await pick(page, plainPhoto())
  await searched(page)
  // the way out of it stands open at once
  await expect(page.getByText('No target face and no scale was found on this photo.')).toBeVisible()
  await page.getByRole('button', { name: 'Back to the marks' }).click()
  await expect(scaleRow(page)).toHaveText(/not set.*check/)
  await expect(scaleRow(page)).not.toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('button', { name: 'Set scale by hand' })).toBeVisible()
})

test('with a guessed scale the row stands open and says that it is a guess', async ({ page }) => {
  await start(page)
  await pick(page, await lightCentrePhoto())
  await searched(page)
  await expect(scaleRow(page)).toContainText('check')
  await expect(page.getByText(/^Scale: a guess\./)).toBeVisible()

  // how many holes there are is known, and no size before the user has accepted the scale
  const strip = page.getByRole('region', { name: 'Pinned statistics' })
  await expect(strip).toContainText(/Shots[1-9]/)
  await expect(strip).not.toContainText(' mm')
  await page.getByRole('button', { name: 'All values' }).click()
  await expect(page.getByText('The scale is not confirmed.')).toBeVisible()
  await strip.getByRole('button', { name: 'Check scale' }).click()
  const right = page.getByRole('button', { name: 'The scale is right' })
  await expect(right).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.scale-and-holes')).toBeFocused()
  await expectAxe(page, 'a guessed scale')
  await right.click()
  await expect(strip).toContainText(/Extreme spread\d+\.\d+ mm/)
  await expect(strip.getByRole('button', { name: 'Check scale' })).toHaveCount(0)
  // the row says it as of a scale the photo shows clearly, and the face is the group's; Undo takes the yes back
  await expect(scaleRow(page)).toContainText('From the face')
  await expect(scaleRow(page)).not.toContainText(/guess|check/)
  await expect(setupFace(page)).toContainText('BDS-Kurzwaffenscheibe')
  await expect(page.getByText('Confirm target')).toHaveCount(0)
  await undo(page).click()
  await expect(strip.getByRole('button', { name: 'Check scale' })).toBeVisible({ timeout: 30_000 })
  await redo(page).click()
  await expect(strip).toContainText(/Extreme spread\d+\.\d+ mm/, { timeout: 30_000 })
  await expect(scaleRow(page)).not.toContainText(/guess|check/)
  // it is not asked again
  await add(page).click()
  await expect(page.getByText(/^Added \d+ shots from the photo\.$/)).toBeVisible()
  await expect(strip).toContainText(/Extreme spread\d+\.\d+ mm/)
})

test('what was typed for the session goes along to another one, in one step of Undo', async ({ page }, info) => {
  await start(page)
  const path = info.outputPath('today.shotbook.json')
  const date = await page.evaluate(() => new Date().toLocaleDateString('sv'))
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [] }
  const full = { id: 'full', date, name: 'Morning', place: 'Quarry', notes: 'Cold barrel', groups: [group] }
  const empty = { id: 'empty', date, name: 'Evening', groups: [group] }
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions: [full, empty] }))
  await openFile(page, path)
  await pick(page, await facePhoto())
  await searched(page)
  const session = page.getByRole('button', { name: /^Session (?!note)/ })
  const place = page.getByRole('button', { name: /^Place and weather/ })
  const note = page.getByRole('button', { name: /^Session note/ })
  const goInto = async (name: string) => {
    await session.click()
    await readQuestion(page)
    await page.getByRole('dialog', { name: 'Session' }).getByRole('button', { name }).click()
    await expect(session).toContainText(name)
  }
  await goInto('New session')
  await expect(undo(page)).toBeEnabled()
  await note.click()
  await readQuestion(page)
  await page.getByRole('textbox', { name: 'Session note' }).fill('New scope')
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await place.click()
  await readQuestion(page)
  await page.getByRole('textbox', { name: 'Place', exact: true }).fill('Club range')
  await page.getByRole('textbox', { name: 'Temperature (°C)' }).fill('8')
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()

  await goInto('Morning')
  // what the session says stays
  await expect(place).toContainText('Quarry · 8 °C')
  await note.click()
  await readQuestion(page)
  await expect(page.getByRole('textbox', { name: 'Session note' })).toHaveValue('Cold barrel\nNew scope')
  await page.getByRole('dialog').getByRole('button', { name: 'Done' }).click()
  await undo(page).click()
  await expect(session).toContainText('New session')
  await expect(place).toContainText('Club range · 8 °C')
  await expect(note).not.toContainText('Cold barrel')
  await redo(page).click()
  await expect(session).toContainText('Morning')
  // a wrong pick loses nothing
  await goInto('Evening')
  await expect(place).toContainText('Club range · 8 °C')
  await expect(note).toHaveText(/^Session note\s*New scope$/)

  await page.getByRole('link', { name: 'Library' }).filter({ visible: true }).first().click()
  await expect(leaving(page)).toContainText('This group is not saved yet.')
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Keep editing' }).click()
  await expect(leaving(page)).toHaveCount(0)
  await addMarked(page)
  await expect(undo(page)).toBeDisabled()
  await expect(note).toHaveText(/^Session note\s*New scope$/)
})

test('a photo in place of the shots starts with nothing to redo', async ({ page }) => {
  await start(page)
  await startSession(page)
  await addGroup(page)
  await typeShots(page, ['3', '1'], ['4', '1'])
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  await newPhoto(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expect(redo(page)).toBeDisabled()
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  // a second tap at once would count as a double tap
  await page.waitForTimeout(400)
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await expect(redo(page)).toBeDisabled()
  // left as if it never was, the photo takes nothing
  await discard(page)
  await redo(page).click()
  await expect(shots(page)).toHaveCount(2)
})

test('at 320 px no text of a tool moves the photo, in no language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await start(page)
  await pick(page, await facePhoto())
  await searched(page)
  await chooseTool(page, 'Move')
  const status = page.locator('.photo-check-status')
  for (const language of Object.keys(languageNames).filter(isLanguage)) {
    const t = await loadTranslate(language)
    for (const key of ['photo.label.marks', 'photo.label.move', 'photo.label.delete', 'photo.label.aim'] as const) {
      await status.getByRole('status').evaluate((e, text) => {
        e.textContent = text
      }, t(key))
      expect((await status.boundingBox())?.height, `${language}: ${t(key)}`).toBeLessThanOrEqual(44.5)
    }
  }
})

test('a new step on the photo or of the group clears Redo for both', async ({ page }) => {
  await start(page)
  await pick(page, await facePhoto())
  await searched(page)
  await expect(undo(page)).toBeDisabled()

  // the photo first, then the group
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await expect(own(page)).toHaveCount(1)
  await undo(page).click()
  await expect(own(page)).toHaveCount(0)
  await expect(redo(page)).toBeEnabled()
  await setDistance(page, '100 m')
  await searched(page)
  await expect(redo(page)).toBeDisabled()

  // the group first, then the photo
  await undo(page).click()
  await expect(redo(page)).toBeEnabled()
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await expect(own(page)).toHaveCount(1)
  await expect(redo(page)).toBeDisabled()

  // a new group has nothing to undo once it is saved
  await addMarked(page)
  await expect(target(page)).toBeVisible()
  await expect(undo(page)).toBeDisabled()
  await expect(redo(page)).toBeDisabled()
})

for (const engine of ['', ' @webkit'])
  test(`taps land where the finger is after the page was scrolled${engine}`, async ({ page }, info) => {
    test.skip(isDesktop(info), 'a finger')
    /** Taps a share of `part` with a finger and gives the place on the screen. */
    const finger = async (part: ReturnType<typeof target>, x: number, y: number) => {
      const box = await part.boundingBox()
      if (!box) throw new Error('nothing to tap')
      const at = { x: Math.round(box.x + box.width * x), y: Math.round(box.y + box.height * y) }
      await page.touchscreen.tap(at.x, at.y)
      return at
    }
    const near = async (mark: ReturnType<typeof target>, at: { x: number; y: number }) => {
      const box = await mark.boundingBox()
      if (!box) throw new Error('no mark')
      expect(Math.hypot(box.x + box.width / 2 - at.x, box.y + box.height / 2 - at.y)).toBeLessThan(2)
    }
    await start(page)
    await pick(page, await facePhoto())
    await searched(page)
    await page.evaluate(() => scrollTo(0, 120))
    await page.waitForTimeout(300)
    await near(own(page), await finger(photo(page), 0.12, 0.45))
    await addMarked(page)

    await goTo(page, 'Sessions')
    await startSession(page)
    await addGroup(page)
    await chooseTool(page, 'Add')
    await page.evaluate(() => scrollTo(0, 100))
    await page.waitForTimeout(300)
    await near(shots(page), await finger(target(page), 0.3, 0.6))
    await expect(shots(page)).toHaveCount(1)
  })

for (const engine of ['', ' @webkit'])
  test(`the photo and its Save stay in reach on narrow and low screens, with large text, dark${engine}`, async ({
    page,
  }, info) => {
    test.skip(isDesktop(info), 'a phone')
    test.setTimeout(60_000)
    await page.emulateMedia({ colorScheme: 'dark' })
    await start(page)
    await pick(page, await facePhoto())
    await searched(page)
    const places = page.getByRole('navigation', { name: 'Places' }).filter({ visible: true })
    for (const large of engine ? [false] : [false, true]) {
      if (large) await doubleText(page)
      for (const [width, height] of [
        [390, 844],
        [320, 568],
        [844, 390],
        [568, 320],
      ] as const) {
        const at = `${width} × ${height}${large ? ', large text' : ''}`
        await page.setViewportSize({ width, height })
        await page.waitForTimeout(300)
        expect(await sideways(page), at).toBeLessThanOrEqual(0)
        await expect(add(page), at).toBeInViewport({ ratio: 1 })
        const strip = page.locator('.stats-strip-cells')
        expect(await strip.evaluate((e) => e.scrollWidth - e.clientWidth), at).toBeLessThanOrEqual(1)
        for (const link of await places.getByRole('link').all()) await expect(link, at).toBeInViewport({ ratio: 1 })
        // the photo has the room where text is large and the phone small
        const position = large && width === 320 ? 'static' : 'sticky'
        if (height > width) await expect(page.locator('.stats-strip'), at).toHaveCSS('position', position)
        await photo(page).scrollIntoViewIfNeeded()
        await page.screenshot({ path: info.outputPath(`${width}${large ? '-large' : ''}.png`) })
      }
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await expectAxe(page, 'the photo, large text')
  })

for (const language of ['en', 'de'] as const)
  test(`no word of a button is cut on a phone with large text, ${language}`, async ({ page }, info) => {
    test.skip(isDesktop(info), 'a phone')
    const t = await loadTranslate(language)
    await page.addInitScript((l) => localStorage.setItem('shotbook.language', l), language)
    await page.goto('./')
    await doubleText(page)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const expectWhole = async (at: string) => {
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 640 })
        await page.waitForTimeout(300)
        const cut = await page.locator('.mantine-Button-label:visible').evaluateAll((all) =>
          all
            .filter((e) => {
              const room = e.closest('button, a')
              return (
                e.scrollWidth > e.clientWidth + 1 ||
                e.scrollHeight > e.clientHeight + 1 ||
                (room && room.scrollHeight > room.clientHeight + 1)
              )
            })
            .map((e) => e.textContent),
        )
        expect.soft(cut, `${at}, ${width} px`).toEqual([])
        expect.soft(await sideways(page), `${at}, ${width} px`).toBeLessThanOrEqual(0)
        await page.screenshot({ path: info.outputPath(`${at}-${width}.png`) })
      }
    }
    const choose = async (file: PhotoFile) => {
      const chooser = page.waitForEvent('filechooser')
      await button(t('photo.choose')).click()
      await (await chooser).setFiles(file)
      await expect(page.locator('.photo-check')).toBeVisible({ timeout: 30_000 })
      await expect(searching(page, t('photo.searching'))).toBeHidden({ timeout: 30_000 })
    }
    await expect(button(t('photo.choose'))).toBeVisible()
    await expectWhole('first')
    await choose(await facePhoto())
    await expectWhole('save')
    // the face stands in no setup yet: it asks whether it is the right one
    await button(t('photo.addShots', { n: 6 })).click()
    await readQuestion(page)
    await expectWhole('ask')
    await button(t('photo.yesAdd', { n: 6 })).click()
    await button(t('group.newPhoto')).click()
    await readQuestion(page)
    await expectWhole('new')
    await choose(await facePhoto())
    await expect(button(t('photo.replaceWith', { n: 6 }))).toBeEnabled({ timeout: 30_000 })
    await expect(button(t('photo.keepOld'))).toBeVisible()
    await expectWhole('replace')
  })

test.describe('in German', () => {
  test.use({ locale: 'de' })

  test('the words of the photo screen fit 320 px, and the row says what the scale comes from', async ({
    page,
  }, info) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto('./')
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Foto auswählen' }).click()
    await (await chooser).setFiles(await facePhoto())
    await expect(page.getByRole('button', { name: /^\d+ Schüsse speichern$/ })).toBeEnabled({ timeout: 30_000 })
    await expect(page.getByText('Maßstab und Löcher')).toBeVisible()
    await expect(page.locator('.fold-head').filter({ hasText: 'Von der Scheibe' })).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    const cut = await page
      .locator('main :is(button, .stats-strip-cells)')
      .evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
    expect(cut).toEqual([])
    await page.screenshot({ path: info.outputPath('german.png'), fullPage: true })
  })
})
