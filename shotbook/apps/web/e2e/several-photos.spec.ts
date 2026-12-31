/** The day a photo was taken, which says its session, and several photos at once, each a group of its own. */
import { expect, type Page, test } from '@playwright/test'
import type { Session } from '@rangefoundry/session-model'
import {
  closeDetails,
  cutOff,
  doubleText,
  fixture,
  goTo,
  goToGroup,
  groupAction,
  newPhoto,
  openDetails,
  openOldFile,
  readQuestion,
  saveFile,
  sideways,
  start,
} from './app.ts'
import {
  addMarked,
  choose,
  closeForAll,
  expectAxe,
  leaving,
  marks,
  photo,
  pick,
  pressAdd,
  searched,
} from './photo-screen.ts'
import { facePhoto, type PhotoFile, takenPhoto } from './photos.ts'

const title = (page: Page, name: string | RegExp) => page.getByRole('heading', { name, level: 1 })
const sessionField = (page: Page) => page.getByRole('button', { name: /^Session (?!note)/ })
const at = (page: Page, n: number, all: number, of = '') =>
  page.getByRole('heading', { name: `Photo ${n} of ${all} · ${of}`, level: 1 })
const strip = (page: Page) => page.getByRole('navigation', { name: 'Groups' })
const skip = (page: Page) => page.getByRole('button', { name: 'Skip photo' })
const stop = (page: Page) => page.getByRole('button', { name: 'Cancel', exact: true })
const saved = async (page: Page): Promise<Session[]> => JSON.parse(await saveFile(page)).sessions
const today = (page: Page) => page.evaluate(() => new Date().toLocaleDateString('sv'))
const broken = { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no photo') }

/** Where the first of these is, on the screen as it is scrolled. */
async function boxOf(page: Page, selector: string): Promise<{ y: number; height: number; end: number }> {
  const box = await page.locator(selector).first().boundingBox()
  if (!box) throw new Error(`${selector} is not drawn`)
  return { y: box.y, height: box.height, end: box.y + box.height }
}

async function saveMarked(page: Page): Promise<void> {
  await searched(page)
  await addMarked(page)
}

test('an old photo goes to the session of its day, or to a new one of that day, but stays in an open session', async ({
  page,
}) => {
  test.slow()
  await start(page)
  await openOldFile(page, fixture)
  const old = await takenPhoto('old.jpg', '2026:11:14 10:00:00')
  await pick(page, old)
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await expect(sessionField(page)).toContainText('14 November 2026, Club range')
  await saveMarked(page)
  await expect(title(page, '14 November 2026 Group 4')).toBeVisible()

  await goTo(page, 'Sessions')
  await pick(page, await takenPhoto('older.jpg', '2025:08:03 10:00:00'))
  await expect(title(page, /^3 August 2025 Group 1/)).toBeVisible()
  await expect(sessionField(page)).toHaveText('Session New session')
  await saveMarked(page)
  await expect(title(page, '3 August 2025 Group 1')).toBeVisible()
  // where the user can say another day
  await openDetails(page)
  await expect(page.getByRole('button', { name: 'Date: 3 August 2025' })).toBeVisible()
  await closeDetails(page)

  // inside a session its day counts for nothing
  await page.getByRole('button', { name: 'Next target' }).click()
  await readQuestion(page)
  await pick(page, old)
  await expect(title(page, /^3 August 2025 Group 2/)).toBeVisible()
  await saveMarked(page)
  await expect(title(page, '3 August 2025 Group 2')).toBeVisible()
  await goTo(page, 'Sessions')
  const last = (await saved(page)).at(-1)
  expect(last?.date).toBe('2025-08-03')
  expect(last?.groups.map((g) => g.name)).toEqual(['Group 1', 'Group 2'])
})

test('a photo in place of the first one takes the group to its own day', async ({ page }) => {
  await start(page)
  await pick(page, await takenPhoto('old.jpg', '2025:08:03 10:00:00'))
  await expect(title(page, /^3 August 2025 Group 1/)).toBeVisible()
  await searched(page)
  await groupAction(page, 'New photo')
  await readQuestion(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('dialog').getByRole('button', { name: 'Choose photo' }).click()
  const dialog = await chooser
  expect(dialog.isMultiple()).toBe(false)
  await dialog.setFiles(await takenPhoto('other.jpg', '2025:08:04 10:00:00'))
  await expect(title(page, /^4 August 2025 Group 1/)).toBeVisible()
  await searched(page)
  // the app moved it, not the user
  await expect(page.getByRole('button', { name: /^Undo/ })).toHaveCount(0)
  await page.keyboard.press('ControlOrMeta+z')
  await expect(title(page, /^4 August 2025 Group 1/)).toBeVisible()
  await saveMarked(page)
  await expect(title(page, '4 August 2025 Group 1')).toBeVisible()
})

test('a photo just taken is of today, whatever it says, and what is stored of it has no place', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone', 'the camera of a phone')
  // without this the phone's own camera takes the photo
  await page.addInitScript(() => Object.defineProperty(navigator, 'mediaDevices', { value: undefined }))
  await start(page)
  const file = await takenPhoto('taken.jpg', '2025:08:03 10:00:00')
  expect(file.buffer.includes('Exif')).toBe(true)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Take photo' }).click()
  await (await chooser).setFiles(file)
  await saveMarked(page)
  await expect(page.getByText(/^\d+ shots saved\.$/)).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const request = indexedDB.open('shotbook-photos')
        await new Promise((resolve) => request.addEventListener('success', resolve))
        const all = request.result.transaction('photos').objectStore('photos').getAll()
        await new Promise((resolve) => all.addEventListener('success', resolve))
        request.result.close()
        return all.result.map(({ picture }) => {
          const text = new TextDecoder('latin1').decode(picture)
          return { isPicture: text.length > 1000, says: /exif|gps|xmp/i.exec(text)?.[0] }
        })
      }),
    )
    .toEqual([{ isPicture: true, says: undefined }])
  await goTo(page, 'Sessions')
  expect((await saved(page)).map((s) => s.date)).toEqual([await today(page)])
})

test('Skip asks what becomes of corrected marks, and goes on after Save and after Discard', async ({ page }) => {
  test.slow()
  await start(page)
  await choose(page, [
    await takenPhoto('a.jpg', '2025:08:03 10:00:00'),
    await takenPhoto('b.jpg', '2025:08:03 11:00:00'),
    await takenPhoto('c.jpg', '2025:08:03 12:00:00'),
  ])
  const correct = async () => {
    await searched(page)
    await marks(page).first().click()
    await page.getByRole('button', { name: 'Delete mark' }).click()
    // a press at once would be the second of a double tap
    await page.waitForTimeout(600)
    await skip(page).click()
    await readQuestion(page)
    // the others are not given up
    await expect(leaving(page).getByText(/not checked yet/)).toHaveCount(0)
  }
  await correct()
  await addMarked(page, leaving(page).getByRole('button', { name: /^Save \d+ shots$/ }))
  await expect(at(page, 2, 3)).toBeVisible()
  await correct()
  await leaving(page).getByRole('button', { name: 'Discard' }).click()
  await expect(at(page, 3, 3)).toBeVisible()
  await saveMarked(page)
  await expect(title(page, '3 August 2025 Group 2')).toBeVisible()
  await goTo(page, 'Sessions')
  expect((await saved(page)).map((s) => s.groups.map((g) => g.shots.length))).toEqual([[5, 6]])
})

for (const [locale, choosing] of [
  ['en-GB', 'Choose photo'],
  ['de-DE', 'Foto auswählen'],
] as const)
  test.describe(locale, () => {
    test.use({ locale })
    test(`one of several photos has as much room on a phone as one alone, its tools and buttons in view: ${locale}`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== 'phone', 'a phone')
      test.slow()
      const dated = await takenPhoto('a.jpg', '2025:08:03 10:00:00')
      const undated = { ...(await facePhoto()), name: 'IMG-20250803-WA0001.jpg' }
      const placesOf = async (files: PhotoFile[]) => {
        await page.goto('./')
        const chooser = page.waitForEvent('filechooser')
        await page.getByRole('button', { name: choosing }).click()
        await (await chooser).setFiles(files)
        if (files.length > 1) await closeForAll(page)
        await expect(page.locator('.photo-check-save')).toBeEnabled({ timeout: 90_000 })
        const places: { height: number; toBar: number; toolsToBar: number }[] = []
        for (const [width, height] of [
          [390, 844],
          [320, 568],
        ] as const) {
          await page.setViewportSize({ width, height })
          await page.evaluate(() => window.scrollTo(0, 0))
          // in the new size the buttons on the photo take a corner without a mark, a moment later
          await page.waitForTimeout(600)
          const bar = await boxOf(page, '.action-bar')
          const view = await boxOf(page, '.photo-check-view')
          const zoom = await boxOf(page, '.photo-check-view button')
          const tools = await boxOf(page, '.photo-check-panel')
          places.push({ height: view.height, toBar: bar.y - zoom.end, toolsToBar: bar.y - tools.end })
        }
        await page.setViewportSize({ width: 390, height: 844 })
        page.once('dialog', (asked) => void asked.accept())
        return places
      }
      for (const file of [dated, undated]) {
        const one = await placesOf([file])
        for (const [i, { height, toBar, toolsToBar }] of (await placesOf([file, file])).entries()) {
          expect(height).toBeCloseTo(one[i]?.height ?? Number.NaN, 2)
          expect(toBar).toBeGreaterThanOrEqual(one[i]?.toBar ?? Number.NaN)
          expect(toolsToBar).toBeGreaterThanOrEqual(one[i]?.toolsToBar ?? Number.NaN)
          // with today as its title a small phone has less room, also for one photo
          // at 320 x 568 the photo ends below the first screen, as before; it comes into view by itself
          if (file === dated && i === 0) expect(toolsToBar).toBeGreaterThanOrEqual(0)
          if (i === 0) expect(toBar).toBeGreaterThanOrEqual(0)
        }
      }
    })
  })

for (const locale of ['cs', 'de', 'en', 'es', 'fr', 'it', 'pl', 'sv'])
  test.describe(locale, () => {
    test.use({ locale })
    test(`the words of Save and Skip are whole on a phone, also with large text: ${locale}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'phone', 'a phone')
      await page.goto('./')
      const file = await facePhoto()
      await page.locator('input[type="file"][multiple]').first().setInputFiles([file, file])
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await closeForAll(page)
      await expect(page.locator('.photo-check-save')).toBeEnabled({ timeout: 90_000 })
      for (const text of ['normal', 'large']) {
        if (text === 'large') await doubleText(page)
        for (const width of [390, 320]) {
          await page.setViewportSize({ width, height: 844 })
          const cut = await cutOff(page.locator('.photo-check-bar'))
          expect(cut).toHaveLength(2)
          expect(Math.max(...cut), `${text} text at ${width}`).toBeLessThanOrEqual(1)
          const bar = await boxOf(page, '.photo-check-bar')
          for (const button of ['.photo-check-save', '.photo-skip', '.photo-check-bar .mantine-ActionIcon-root']) {
            const box = await boxOf(page, button)
            expect(box.y, `${button}, ${text} text at ${width}`).toBeGreaterThanOrEqual(bar.y)
            expect(box.end, `${button}, ${text} text at ${width}`).toBeLessThanOrEqual(bar.end)
          }
          expect(await sideways(page)).toBeLessThanOrEqual(0)
          await page.screenshot({ path: info.outputPath(`${text}-${width}.png`) })
        }
      }
    })
  })

test('several photos are checked one after the other, each in the session of its day, past one that does not open', async ({
  page,
}, info) => {
  test.slow()
  await start(page)
  await choose(page, [
    await facePhoto(),
    await takenPhoto('b.jpg', '2025:08:03 11:00:00'),
    broken,
    await takenPhoto('c.jpg', '2025:08:04 09:00:00'),
    await takenPhoto('a.jpg', '2025:08:03 10:00:00'),
  ])
  await expect(title(page, /^3 August 2025 Group 1/)).toBeVisible()
  await expect(at(page, 1, 5, '3 Aug, 10:00')).toBeVisible()
  await searched(page)
  await expect(page.getByText(/^Nothing is saved yet\..* 4 more photos are not checked yet\./)).toBeVisible()
  await expectAxe(page, 'one of several')
  await page.screenshot({ path: info.outputPath('first.png') })
  await saveMarked(page)
  await expect(title(page, /^3 August 2025 Group 2/)).toBeVisible()
  await expect(at(page, 2, 5)).toBeVisible()
  await searched(page)
  // the search of the photo before has ended with it: one worker is for this photo, one at most for those to come; one that ended is listed a moment longer
  await expect.poll(() => page.workers().length, { timeout: 2000 }).toBeLessThanOrEqual(2)
  await saveMarked(page)
  await expect(title(page, /^4 August 2025 Group 1/)).toBeVisible()
  await expect(at(page, 3, 5)).toBeVisible()
  await searched(page)
  // nothing was corrected: no question
  await skip(page).click()
  await expect(at(page, 4, 5, 'face.jpg')).toBeVisible()
  await saveMarked(page)
  await expect(at(page, 5, 5, 'broken.jpg')).toBeVisible()
  await expect(page.getByText(/^This file is no photo the browser can open\./)).toBeVisible()
  await expect(skip(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(title(page, 'Sessions')).toBeVisible()
  const sessions = await saved(page)
  expect(sessions.map((s) => s.date)).toEqual(['2025-08-03', await today(page)])
  expect(sessions.map((s) => s.groups.map((g) => g.shots.length > 0))).toEqual([[true, true], [true]])
})

test('who stops, goes back or reloads keeps what was saved, and is told of the photos not checked', async ({
  page,
}) => {
  test.slow()
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await choose(page, [
    broken,
    await takenPhoto('b.jpg', '2025:08:03 11:00:00'),
    await takenPhoto('a.jpg', '2025:08:03 10:00:00'),
  ])
  // all go into the open session
  await expect(title(page, /^14 November 2026 Group 4/)).toBeVisible()
  await saveMarked(page)
  await expect(title(page, /^14 November 2026 Group 5/)).toBeVisible()
  await searched(page)
  await stop(page).click()
  await expect(
    leaving(page).getByText(/1 more photo is not checked yet\. If you stop or reload, it is not/),
  ).toBeVisible()
  await readQuestion(page)
  // the shots of this one are saved, and no further photo opens
  await addMarked(page, leaving(page).getByRole('button', { name: /^Save \d+ shots$/ }))
  await expect(page.getByText(/^\d+ shots saved\.$/)).toBeVisible()
  await expect(title(page, '14 November 2026 Group 5')).toBeVisible()
  await expect(page.getByText(/^Photo \d of 3/)).toHaveCount(0)

  // Back asks too, also from a photo that did not open
  await strip(page).getByRole('link', { name: 'All' }).click()
  await choose(page, [await takenPhoto('a.jpg', '2025:08:03 10:00:00'), broken, await facePhoto()])
  await saveMarked(page)
  await expect(at(page, 2, 3)).toBeVisible()
  await expect(page.getByText(/^This file is no photo/)).toBeVisible()
  await page.goBack()
  await expect(leaving(page).getByText(/1 more photo is not checked yet/)).toBeVisible()
  await readQuestion(page)
  await leaving(page).getByRole('button', { name: 'Discard' }).click()
  await expect(title(page, '14 November 2026 Group 6')).toBeVisible()

  await strip(page).getByRole('link', { name: 'All' }).click()
  await choose(page, [await facePhoto(), await facePhoto()])
  await saveMarked(page)
  await expect(at(page, 2, 2)).toBeVisible()
  await searched(page)
  page.on('dialog', (asked) => void asked.accept())
  await page.reload()
  await goTo(page, 'Sessions')
  const [session] = await saved(page)
  expect(session?.groups.slice(3).map((g) => g.shots.length > 0)).toEqual([true, true, true, true])
})

test('who leaves while the shots are saved is not brought to the next photo', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    const Real = Worker
    window.Worker = class extends Real {
      // the photo to keep takes a moment
      override postMessage(data: unknown) {
        // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
        const send = () => super.postMessage(data)
        if (JSON.stringify(data).includes('straighten')) setTimeout(send, 1500)
        else send()
      }
    }
  })
  await choose(page, [await facePhoto(), await facePhoto()])
  await searched(page)
  await pressAdd(page)
  await page.goBack()
  await expect(title(page, 'Sessions')).toBeVisible()
  // the next photo would have come by now
  await page.waitForTimeout(500)
  await expect(title(page, 'Sessions')).toBeVisible()
  expect((await saved(page)).map((s) => s.groups.length)).toEqual([1])
})

test('a double tap on Save leaves the next photo to check, though it is searched already', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'a finger')
  test.slow()
  let ended = 0
  // each photo to come is searched by a worker of its own
  page.on('worker', (worker) => worker.on('close', () => (ended += 1)))
  await start(page)
  await choose(page, [await facePhoto(), await facePhoto(), await facePhoto()])
  await searched(page)
  await expect.poll(() => ended, { timeout: 60_000 }).toBeGreaterThanOrEqual(2)
  const save = await page.locator('.photo-check-save').boundingBox()
  if (!save) throw new Error('Save is not drawn')
  const [x, y] = [save.x + save.width / 2, save.y + save.height / 2]
  // 250 ms apart by the clock of the page, however long this machine takes to show the next photo
  await page.evaluate(() => {
    let first: number | undefined
    const time = (e: MouseEvent) => {
      if (first !== undefined) Object.defineProperty(e, 'timeStamp', { value: first + 250 })
      first ??= e.timeStamp
      const isSave = e.target instanceof Element && e.target.closest('.photo-check-save') !== null
      document.body.dataset.taps = `${document.body.dataset.taps ?? ''}${isSave ? document.querySelector('h1')?.textContent?.match(/Photo \d/)?.[0] : 'beside'};`
    }
    addEventListener('click', time, true)
  })
  await page.touchscreen.tap(x, y)
  await expect(at(page, 2, 3)).toBeVisible()
  await expect(page.locator('.photo-check-save')).toBeEnabled()
  await page.touchscreen.tap(x, y)
  await expect(page.locator('body')).toHaveAttribute('data-taps', 'Photo 1;Photo 2;')
  // the third would have come by now
  await page.waitForTimeout(1500)
  await expect(at(page, 2, 3)).toBeVisible()
})

test('several photos can be dropped or pasted at the start, and one alone for a group', async ({ page }) => {
  test.slow()
  await start(page)
  await page.waitForLoadState('networkidle')
  const { buffer } = await takenPhoto('a.jpg', '2025:08:03 10:00:00')
  const send = (type: 'drop' | 'paste', n: number) =>
    page.evaluate(
      ([kind, count, data]) => {
        const files = new DataTransfer()
        const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
        for (let i = 0; i < count; i += 1) files.items.add(new File([bytes], 'a.jpg', { type: 'image/jpeg' }))
        const how = { bubbles: true, cancelable: true }
        document.body.dispatchEvent(
          kind === 'drop'
            ? new DragEvent(kind, { ...how, dataTransfer: files })
            : new ClipboardEvent(kind, { ...how, clipboardData: files }),
        )
      },
      [type, n, buffer.toString('base64')] as const,
    )
  for (const type of ['drop', 'paste'] as const) {
    await send(type, 2)
    await closeForAll(page)
    await expect(at(page, 1, 2)).toBeVisible()
    await searched(page)
    await stop(page).click()
    await readQuestion(page)
    await leaving(page).getByRole('button', { name: 'Discard' }).click()
    await expect(title(page, 'Sessions')).toBeVisible()
  }
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await goToGroup(page)
  await newPhoto(page)
  await send('paste', 2)
  await expect(page.getByText('Drop one photo at a time.')).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  expect((await chooser).isMultiple()).toBe(false)
  await send('paste', 1)
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
})
