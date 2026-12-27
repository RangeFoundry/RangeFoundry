/** Another photo in place of the open one, and a photo for a group that has shots. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { fixture, goTo, newPhoto, openOldFile, readQuestion, saveFile, start, velocitiesRow } from './app.ts'
import {
  add,
  addMarked,
  expectScale,
  giveShots,
  pressAdd,
  scaleRow,
  searchAgain,
  searching,
  setupFace,
  tap,
} from './photo-screen.ts'
import { coinPhoto, facePhoto, onPhoto, type PhotoFile, tiltedPhoto } from './photos.ts'

const photo = (page: Page) => page.getByRole('group', { name: /^Photo:/ })
const marks = (page: Page) => page.getByRole('button', { name: /^Mark \d+, / })
const own = (page: Page) => page.getByRole('button', { name: /^Mark \d+, by you/ })
const faceScale = (page: Page) => scaleRow(page).filter({ hasText: 'From the face' })
const coinScale = (page: Page) => scaleRow(page).filter({ hasText: '1 €' })
const question = (page: Page) => page.getByRole('dialog', { name: 'Discard this photo?' })
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Change photo' })

async function pick(page: Page, file: PhotoFile): Promise<void> {
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(file)
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
}

/** Opens a photo in Group 1 of the first session: five shots and their velocities on the 50 m rifle face, a .308 cartridge. */
async function openPhoto(page: Page, file: PhotoFile): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await newPhoto(page)
  await pick(page, file)
}

const searched = (page: Page) => expect(searching(page)).toBeHidden({ timeout: 90_000 })

/** Opens the file picker of Change photo. */
async function choose(page: Page) {
  if (!(await sheet(page).isVisible())) await page.getByRole('button', { name: 'Change photo' }).click()
  const chooser = page.waitForEvent('filechooser')
  await sheet(page).getByRole('button', { name: 'Choose photo' }).click()
  return chooser
}

async function placeMark(page: Page): Promise<void> {
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await expect(own(page)).toHaveCount(1)
}

/** Drops the photo on the window. */
const dropPhoto = (page: Page, file: PhotoFile) =>
  page.evaluate((base64) => {
    const files = new DataTransfer()
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    files.items.add(new File([bytes], 'a.jpg', { type: 'image/jpeg' }))
    document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: files }))
  }, file.buffer.toString('base64'))

test('another photo starts anew at once when nothing was corrected; a closed picker changes nothing', async ({
  page,
}, info) => {
  await openPhoto(page, await facePhoto())
  await searched(page)
  await expectScale(page, 'Scale: the 50m Rifle Target on the photo.')
  const found = await marks(page).count()
  const button = await page.getByRole('button', { name: 'Change photo' }).boundingBox()
  expect(button?.height).toBeGreaterThanOrEqual(44)
  await page.screenshot({ path: info.outputPath('change.png'), fullPage: true })

  // at the end of the page no button lies under the bar, which the scan would call too small
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  // the browser says nothing when its picker is closed
  await choose(page)
  await page.waitForTimeout(400)
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(sheet(page)).toHaveCount(0)
  await expect(marks(page)).toHaveCount(found)
  await expect(faceScale(page)).toBeVisible()

  await giveShots(page, 37)
  await (await choose(page)).setFiles(await coinPhoto())
  await expect(coinScale(page)).toBeVisible({ timeout: 30_000 })
  await expect(question(page)).toHaveCount(0)
  // the group still has as many shots
  await searched(page)
  await expectScale(page, 'Scale: the 1 € on the photo.')
  await expect(page.getByRole('button', { name: /^\d+ of 37 marked\.$/ })).toBeVisible()
  await expect(faceScale(page)).toHaveCount(0)
  // the group keeps its cartridge and its face
  await expect(page.getByRole('button', { name: /^Cartridge/ })).toContainText('308 Win.')
  await expect(setupFace(page)).toContainText('50m Rifle Target')
})

test('marks placed by hand go only after one question; a file that is no photo leaves them', async ({ page }) => {
  await openPhoto(page, await facePhoto())
  await searched(page)
  await placeMark(page)
  const count = await marks(page).count()
  await (await choose(page)).setFiles(await coinPhoto())
  await question(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(question(page)).toHaveCount(0)
  await expect(marks(page)).toHaveCount(count)

  const broken = { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no photo') }
  await (await choose(page)).setFiles(broken)
  await question(page).getByRole('button', { name: 'Change photo' }).click()
  await expect(page.getByText(/^This file is no photo the browser can open\./)).toBeVisible()
  await expect(marks(page)).toHaveCount(count)
  // the photo before can still be searched
  await searchAgain(page)
  await searched(page)
  await expect(faceScale(page)).toBeVisible()
  await expect(own(page)).toHaveCount(1)

  await (await choose(page)).setFiles(await coinPhoto())
  await question(page).getByRole('button', { name: 'Change photo' }).click()
  await expect(coinScale(page)).toBeVisible({ timeout: 30_000 })
  await expect(own(page)).toHaveCount(0)
})

test('a photo dropped on the open one, or into Change photo, changes it and closes the window', async ({ page }) => {
  await openPhoto(page, await facePhoto())
  await searched(page)
  await dropPhoto(page, await coinPhoto())
  await expect(coinScale(page)).toBeVisible({ timeout: 30_000 })
  await searched(page)
  await page.getByRole('button', { name: 'Change photo' }).click()
  await expect(sheet(page)).toBeVisible()
  await dropPhoto(page, await facePhoto())
  await expect(sheet(page)).toHaveCount(0)
  await expect(faceScale(page)).toBeVisible({ timeout: 30_000 })
})

test('a photo replaces the shots and the photo of a group, one Undo brings both back, and Keep old photo changes nothing', async ({
  page,
}, info) => {
  const rows = page.getByRole('button', { name: /^Edit shot \d+$/ })
  const picture = page.getByRole('group', { name: /^Target:/ }).locator('image')
  await openPhoto(page, await facePhoto())
  await searched(page)
  // the shots of the file have no photo
  await expect(page.getByRole('button', { name: 'Keep old shots' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('replace.png'), fullPage: true })
  const n = Number((await add(page).textContent())?.match(/\d+/)?.[0])
  await pressAdd(page)
  await expect(page.getByText(`Shots replaced with ${n} from the photo.`)).toBeVisible()
  await expect(rows).toHaveCount(n)
  await expect(velocitiesRow(page)).toContainText('4 · mean 811')
  const first = await picture.getAttribute('width')

  await newPhoto(page)
  await pick(page, await tiltedPhoto())
  await searched(page)
  await expect(page.getByText(new RegExp(`^Replaces the ${n} shots of Group 1\\.`))).toBeVisible()
  // nothing was corrected: it asks nothing
  await page.getByRole('button', { name: 'Keep old photo' }).click()
  await expect(photo(page)).toHaveCount(0)
  await expect(rows).toHaveCount(n)
  await expect(picture).toHaveAttribute('width', first ?? '')

  await newPhoto(page)
  await pick(page, await tiltedPhoto())
  await searched(page)
  await placeMark(page)
  await page.getByRole('button', { name: 'Keep old photo' }).click()
  await readQuestion(page)
  await addMarked(
    page,
    page.getByRole('dialog', { name: 'Save the shots?' }).getByRole('button', { name: /^Replace with/ }),
  )
  await expect(page.getByText(/^Shots replaced with/)).toBeVisible()
  await expect(picture).not.toHaveAttribute('width', first ?? '')
  await page.getByRole('button', { name: 'Undo photo' }).click()
  await expect(rows).toHaveCount(n)
  await expect(picture).toHaveAttribute('width', first ?? '')
  await goTo(page, 'Sessions')
  const [saved] = JSON.parse(await saveFile(page)).sessions[0].groups
  expect(saved.velocities.map((v: { velocity: number }) => v.velocity)).toEqual([805, 812, 808, 815, 810])
})

test('the late result of the first photo does not land on the second', async ({ page }) => {
  // the page gets the first result only when the test lets it go
  await page.addInitScript(() => {
    const Real = window.Worker
    let held = false
    window.Worker = class extends Real {
      override addEventListener(type: string, listener: (e: Event) => void) {
        super.addEventListener(type, (e: Event) => {
          if (held || !(e instanceof MessageEvent) || !e.data.result?.marks) return listener(e)
          held = true
          window.addEventListener('let-go', () => listener(e), { once: true })
          document.documentElement.dataset.held = ''
        })
      }
    }
  })
  await openPhoto(page, await facePhoto())
  await expect(page.locator('html[data-held]')).toBeAttached({ timeout: 30_000 })
  await expect(searching(page)).toBeVisible()
  await (await choose(page)).setFiles(await coinPhoto())
  await expect(coinScale(page)).toBeVisible({ timeout: 30_000 })
  await searched(page)
  const count = await marks(page).count()
  await page.evaluate(() => window.dispatchEvent(new Event('let-go')))
  await page.waitForTimeout(300)
  await expect(coinScale(page)).toBeVisible()
  await expect(faceScale(page)).toHaveCount(0)
  await expect(marks(page)).toHaveCount(count)
})
