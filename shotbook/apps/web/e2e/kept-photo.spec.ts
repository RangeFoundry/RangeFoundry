/** The photo kept behind the shots of its group: on this device only, and gone or back with them. */

import { readFileSync, writeFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { addEnglish, enHoles, isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import sharp from 'sharp'
import {
  acceptLosses,
  changeHoles,
  closeSetup,
  editEntry,
  fileAction,
  fillPlace,
  fixture,
  goTo,
  goToGroup,
  groupAction,
  newPhoto,
  openDetails,
  openFile,
  openOldFile,
  openSetup,
  openValues,
  openVelocities,
  readQuestion,
  reloadOnceStored,
  replaceWith,
  saveFile,
  sessionAction,
  showAll,
  sideways,
  start,
  startSession,
  velocitiesRow,
  whole,
} from './app.ts'
import { addMarked, answerAll, closeScale, openScale, searching, tap } from './photo-screen.ts'
import { coinPhoto, facePhoto, lightCentrePhoto, onPhoto, type PhotoFile, pistolPhoto, tiltedPhoto } from './photos.ts'

// as the page of a target does
addEnglish(enHoles)

const target = (page: Page) => page.getByRole('group', { name: /^Target:/ })
const behind = (page: Page) => page.getByRole('group', { name: 'Behind the shots' })
const picture = (page: Page) => target(page).locator('image')
const shots = (page: Page) => target(page).getByRole('button', { name: /^Shot \d+:/ })
const added = (page: Page) => page.getByText(/^\d+ shots? saved\./)
const velocities = (page: Page) => velocitiesRow(page)
const settled = (page: Page) => page.waitForTimeout(300)

/** Shows the shots on the photo or on the drawing. */
async function lookAt(page: Page, way: string): Promise<void> {
  await behind(page).getByRole('button', { name: way, exact: true }).click()
}

const removePhoto = (page: Page): Promise<void> => groupAction(page, 'Remove photo')

async function openGroup(page: Page, session = /14 November 2026/): Promise<void> {
  await page.getByRole('link', { name: session }).click()
  await goToGroup(page)
}

/** Searches `file` in the group on the screen, up to its marks. */
async function choosePhoto(page: Page, file: PhotoFile): Promise<void> {
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(file)
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
}

/** Gives Group 1 of the fixture the shots of a photo in place of its own. */
async function shootPhoto(page: Page, file?: PhotoFile): Promise<void> {
  await start(page)
  await openOldFile(page, fixture)
  await openGroup(page)
  await choosePhoto(page, file ?? (await facePhoto()))
  await page.getByRole('button', { name: /^Replace with 6 shots$/ }).click()
  await expect(page.getByText(/^Shots replaced with 6 from the photo\./)).toBeVisible()
}

/** Gives the group on the screen the shots of another photo, one of them marked by hand. */
async function shootCoin(page: Page): Promise<void> {
  await choosePhoto(page, await coinPhoto())
  await tap(page, onPhoto({ x: 0, y: 65 }))
  const aim = page.getByRole('button', { name: 'Set aim point', exact: true })
  if (await aim.isVisible()) {
    await aim.click()
    await tap(page, { x: 0.5, y: 0.5 })
  }
  await addMarked(page)
  await expect(page.getByText(/^Shots replaced with \d+ from the photo\./)).toBeVisible()
}

/** Settings says so of the photos on this device; ends on Sessions. */
async function expectKept(page: Page, text: RegExp): Promise<void> {
  await goTo(page, 'Settings')
  await expect(page.getByText(text)).toBeVisible()
  await goTo(page, 'Sessions')
}
const onePhoto = /^1 photo of your groups is kept on this device/
const noPhoto = /^No photo is kept on this device\./

const november = '14 November 2026, Club range'
const card = (page: Page) => page.getByRole('link', { name: /14 November 2026/ })
const step = (page: Page, name: 'Undo' | 'Redo') => page.getByRole('main').getByRole('button', { name, exact: true })

async function deleteHere(page: Page, what: 'group' | 'session'): Promise<void> {
  if (what === 'session') await sessionAction(page, november, 'Delete')
  else await groupAction(page, 'Delete group')
  await page
    .getByRole('dialog', { name: `Delete this ${what}?` })
    .getByRole('button', { name: 'Delete' })
    .click()
}

/** Makes the store of the photos refuse the named changes while `window.refuse` is set. */
const refuseChanges = (page: Page, ...names: ('put' | 'delete' | 'clear')[]) =>
  page.addInitScript((methods) => {
    for (const name of methods)
      Reflect.set(
        IDBObjectStore.prototype,
        name,
        new Proxy(Reflect.get(IDBObjectStore.prototype, name), {
          apply: (method, store: IDBObjectStore, args) => {
            if (store.name === 'photos' && Reflect.get(window, 'refuse'))
              throw new DOMException('refused', 'QuotaExceededError')
            return Reflect.apply(method, store, args)
          },
        }),
      )
  }, names)
const refuse = (page: Page, on: boolean) => page.evaluate((value) => Reflect.set(window, 'refuse', value), on)

/** Rests a finger on the target, looks at the loupe, and slides off the target, which places nothing. */
async function throughLoupe(page: Page, look: (loupe: Locator) => Promise<void>): Promise<void> {
  await changeHoles(page)
  const client = await page.context().newCDPSession(page)
  // clear of the bar at the bottom
  await target(page).evaluate((e) => e.scrollIntoView({ block: 'center' }))
  const box = await target(page).boundingBox()
  if (!box) throw new Error('no target')
  const at = { x: box.x + box.width * 0.3, y: box.y + box.height * 0.6 }
  await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] })
  const loupe = page.locator('[data-loupe]')
  await expect(loupe).toBeVisible()
  await look(loupe)
  await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at.x, y: box.y - 20 }] })
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(loupe).toHaveCount(0)
}

/** For each shot: how far, mm, the middle of the light spot around it on the picture is. */
const missedBy = (page: Page): Promise<number[]> =>
  target(page).evaluate(async (svg) => {
    const element = svg.querySelector('image')
    if (!element) throw new Error('no picture')
    const place = (name: string) => Number(element.getAttribute(name))
    const image = new Image()
    image.src = element.getAttribute('href') ?? ''
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no canvas')
    context.drawImage(image, 0, 0)
    const { data } = context.getImageData(0, 0, image.width, image.height)
    const mm = place('width') / image.width
    return Array.from(svg.querySelectorAll('[role="button"][aria-label^="Shot"] circle:last-of-type'), (c) => {
      const [cx, cy] = [Number(c.getAttribute('cx')), Number(c.getAttribute('cy'))]
      const sum = { x: 0, y: 0, n: 0 }
      for (let i = 0; i < image.width * image.height; i++) {
        const x = place('x') + ((i % image.width) + 0.5) * mm - cx
        const y = place('y') + (Math.floor(i / image.width) + 0.5) * mm - cy
        if (Math.hypot(x, y) > 5.5 || (data[i * 4] ?? 0) < 170) continue
        sum.x += x
        sum.y += y
        sum.n += 1
      }
      return Math.hypot(sum.x / sum.n, sum.y / sum.n)
    })
  })

test('every shot lies on its hole on a photo taken at an angle; the way of looking is remembered, offline too', async ({
  page,
  context,
}, info) => {
  await shootPhoto(page, await tiltedPhoto())
  await expect(picture(page)).toBeVisible()
  await expect(shots(page)).toHaveCount(6)
  const missed = await missedBy(page)
  expect(missed).toHaveLength(6)
  for (const mm of missed) expect(mm).toBeLessThan(0.8)
  await settled(page)
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(scan.violations.map((v) => v.id)).toEqual([])
  await page.screenshot({ path: info.outputPath('photo.png') })

  // a tap places a shot in the same mm
  await whole(page).click()
  await changeHoles(page)
  const box = await target(page).boundingBox()
  if (!box) throw new Error('the target has no box')
  await target(page).click({ position: { x: box.width / 2, y: box.height / 2 } })
  await expect(shots(page)).toHaveCount(7)
  // a click lands on a whole pixel, which is under 1 mm here, with all of the photo in view
  await expect(shots(page).last()).toHaveAccessibleName(/^Shot 7: 0\.\d mm (?:right|left), 0\.\d mm (?:high|low),/)

  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await settled(page)
  await context.setOffline(true)
  await page.reload()
  await expect(picture(page)).toBeVisible()
  await lookAt(page, 'Drawn')
  await expect(picture(page)).toHaveCount(0)
  await page.reload()
  await expect(behind(page)).toBeVisible()
  await expect(picture(page)).toHaveCount(0)
})

test('the photo stays behind the shots while the holes are changed @webkit', async ({ page }) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  await changeHoles(page)
  await expect(picture(page)).toBeVisible()
})

test('a group opens on its photo, and on the drawing in the same size while the photo cannot be read', async ({
  page,
}, info) => {
  const phone = info.project.name === 'phone'
  await shootPhoto(page)
  await expect(behind(page).getByRole('button', { name: 'Photo' })).toHaveAttribute('aria-pressed', 'true')
  await expect(picture(page)).toBeVisible()
  await settled(page)
  await page.reload()
  await expect(picture(page)).toBeVisible()
  const size = async () => {
    const box = await target(page).boundingBox()
    return box && [box.width, box.height]
  }
  const before = await size()
  if (phone)
    await throughLoupe(page, async (loupe) => {
      await expect(loupe.locator('image')).toBeVisible()
      await expect(loupe.locator('ellipse')).toHaveCount(0)
      await page.screenshot({ path: info.outputPath('loupe-photo.png') })
    })

  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('shotbook-photos')
        open.addEventListener('success', () => {
          const tx = open.result.transaction('photos', 'readwrite')
          const all = tx.objectStore('photos').openCursor()
          all.addEventListener('success', () =>
            all.result?.update({ ...all.result.value, picture: new ArrayBuffer(8) }),
          )
          tx.addEventListener('complete', () => {
            open.result.close()
            resolve()
          })
        })
      }),
  )
  await page.reload()
  await expect(behind(page)).toBeVisible()
  await settled(page)
  await expect(picture(page)).toBeHidden()
  await expect(page.locator('.shot-cut')).toHaveCount(0)
  await expect(target(page).locator('ellipse').first()).toBeVisible()
  expect(await size()).toEqual(before)
  if (phone)
    await throughLoupe(page, async (loupe) => {
      await expect(loupe.locator('image')).toBeHidden()
      await expect(loupe.locator('ellipse').first()).toBeVisible()
      await page.screenshot({ path: info.outputPath('loupe-unread.png') })
    })
  await expect(shots(page)).toHaveCount(6)
  await changeHoles(page)
  await target(page).click({ position: { x: 20, y: 20 } })
  await expect(shots(page)).toHaveCount(7)
  await showAll(page)
  await removePhoto(page)
  await expect(picture(page)).toHaveCount(0)
})

test('each shot of the list shows its own place on the photo, also once it moved, and a group without a photo none', async ({
  page,
}, info) => {
  const file = JSON.parse(readFileSync(fixture, 'utf8'))
  // here the middle of the hole counts, not its edge
  const byMiddle = { faceId: 'bds-z9-25m-kurzwaffe', disciplineId: 'bdmp-pfg-1', distance: 25 }
  Object.assign(file.sessions[0].groups[1], byMiddle)
  const path = info.outputPath('two-groups.shotbook.json')
  writeFileSync(path, JSON.stringify(file))
  await start(page)
  await openOldFile(page, path)
  await openGroup(page)
  await openValues(page)
  const list = page.getByRole('region', { name: 'Shots', exact: true })
  const cuts = list.locator('.shot-cut')
  // the heading, five shots and the row of the misses
  await expect(list.getByRole('row')).toHaveCount(7)
  await expect(cuts).toHaveCount(0)

  await choosePhoto(page, await facePhoto())
  await page.getByRole('button', { name: /^Replace with 6 shots$/ }).click()
  await expect(page.locator('.photo-check')).toHaveCount(0)
  await openValues(page)
  await expect(cuts).toHaveCount(6)
  /** How light the middle of each picture is: the holes are light and lie on black. */
  const middles = async () => {
    const all: number[] = []
    for (const cut of await cuts.all()) {
      await expect(cut).toBeVisible()
      const { data, info: size } = await sharp(await cut.screenshot())
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true })
      all.push(data[(Math.floor(size.height / 2) * size.width + Math.floor(size.width / 2)) * size.channels] ?? 0)
    }
    return all
  }
  for (const light of await middles()) expect(light).toBeGreaterThan(170)
  await list.scrollIntoViewIfNeeded()
  await page.screenshot({ path: info.outputPath('cuts.png') })

  await shots(page).first().focus()
  await changeHoles(page)
  // 10 mm to the side, off its hole
  for (let n = 0; n < 10; n++) await shots(page).first().press('Alt+Shift+ArrowRight')
  await showAll(page)
  const [moved, ...others] = await middles()
  expect(moved).toBeLessThan(90)
  for (const light of others) expect(light).toBeGreaterThan(170)

  await removePhoto(page)
  await expect(cuts).toHaveCount(0)

  await goToGroup(page, 'Group 2')
  // holes of the bullet the group states
  await choosePhoto(page, await lightCentrePhoto('bds-z9-25m-kurzwaffe', 7.82))
  await answerAll(page)
  await (await openScale(page)).getByRole('button', { name: 'The scale is right' }).click()
  await closeScale(page)
  await page.getByRole('button', { name: /^Replace with 9 shots$/ }).click()
  await expect(page.locator('.photo-check')).toHaveCount(0)
  await openValues(page)
  await page.getByRole('button', { name: 'Show all 9' }).click()
  await expect(cuts).toHaveCount(9)
  // grey holes on a face that is black and white
  for (const light of await middles()) expect(Math.abs(light - 110)).toBeLessThan(30)
})

test('the drawing chosen last opens each group, until the photo is chosen again', async ({ page }) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  for (const [way, n] of [
    ['Drawn', 0],
    ['Photo', 1],
  ] as const) {
    await lookAt(page, way)
    await expect(picture(page)).toHaveCount(n)
    await goTo(page, 'Sessions')
    await openGroup(page)
    await expect(behind(page).getByRole('button', { name: way })).toHaveAttribute('aria-pressed', 'true')
    await settled(page)
    await expect(picture(page)).toHaveCount(n)
  }
})

test('the saved file holds no photo, and another file with the same ids shows none', async ({ page }, info) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  await goTo(page, 'Sessions')
  const text = await saveFile(page)
  expect(text.length).toBeLessThan(20_000)
  expect(text).not.toMatch(/photo|image|picture|base64/i)
  const mine = info.outputPath('mine.shotbook.json')
  writeFileSync(mine, text)

  await replaceWith(page, fixture)
  await acceptLosses(page)
  await expect(page.getByText('two-sessions.shotbook.json')).toBeVisible()
  await openGroup(page)
  await expect(shots(page)).toHaveCount(5)
  await settled(page)
  await expect(picture(page)).toHaveCount(0)

  // the first file has its photo again
  await goTo(page, 'Sessions')
  await openFile(page, mine)
  await expect(page.getByText('mine.shotbook.json')).toBeVisible()
  await openGroup(page)
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
})

test('deleting the group or the session deletes the photo, and Undo brings both back', async ({ page }) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  const undo = page.getByRole('button', { name: 'Undo delete' })

  await deleteHere(page, 'group')
  await expect(page.getByText('Group deleted.')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Group 1' })).toHaveCount(0)
  await undo.click()
  await goToGroup(page)
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
  await expectKept(page, onePhoto)

  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await deleteHere(page, 'session')
  await expect(page.getByText('Session deleted.')).toBeVisible()
  await undo.click()
  await openGroup(page)
  await expect(picture(page)).toBeVisible()

  await deleteHere(page, 'group')
  await expect(page.getByText('Group deleted.')).toBeVisible()
  await expectKept(page, noPhoto)
})

test('a group moves to another session with its photo; without room for the copy it stays, and the way back is there', async ({
  page,
}) => {
  // it waits until the time of Undo is over
  test.slow()
  await refuseChanges(page, 'put')
  await shootPhoto(page)
  const sheet = page.getByRole('dialog', { name: 'Move “Group 1” to' })
  const move = async () => {
    await groupAction(page, 'Move to another session')
    await expect(sheet).toBeVisible()
    await readQuestion(page)
    await sheet.getByRole('button', { name: 'New session' }).click()
  }
  // written by now: it is the copy that is refused
  await expectKept(page, onePhoto)
  await openGroup(page)
  await refuse(page, true)
  await move()
  await expect(sheet.getByRole('alert')).toHaveText(/^The photo could not be copied/)
  await refuse(page, false)
  await sheet.getByRole('button', { name: 'New session' }).click()
  await expect(page.getByText('Moved to New session.')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(page.getByRole('link', { name: 'Group 1' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Move back' }).click()
  await goToGroup(page)
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()

  await move()
  await expect(page.getByText('Moved to New session.')).toBeVisible()
  await goTo(page, 'Sessions')
  await expect(card(page)).toHaveCount(2)
  // past the time of Undo, when the photo leaves its old place
  await expect(async () => {
    // Settings counts them as it opens
    await goTo(page, 'Sessions')
    await goTo(page, 'Settings')
    await expect(page.getByText(onePhoto)).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 25_000 })
  await goTo(page, 'Sessions')
  await card(page).filter({ hasNotText: 'Club range' }).click()
  await goToGroup(page)
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
})

/** Keeps the photos of the app waiting until the call of what it gives: a transaction of its own goes on that long. */
async function holdPhotos(page: Page): Promise<() => Promise<void>> {
  await page.evaluate(async () => {
    Reflect.set(window, 'held', true)
    await new Promise<void>((go) => {
      const opening = indexedDB.open('shotbook-photos')
      opening.addEventListener('success', () => {
        const photos = opening.result.transaction(['photos', 'counts'], 'readwrite').objectStore('photos')
        const next = () => {
          if (Reflect.get(window, 'held')) photos.count().addEventListener('success', next)
          else opening.result.close()
        }
        photos.count().addEventListener('success', () => {
          next()
          go()
        })
      })
    })
  })
  return () => page.evaluate(() => void Reflect.set(window, 'held', false))
}

test('while a group moves its sheet stays and nothing else goes on, and then the group is there with its photo', async ({
  page,
}) => {
  await shootPhoto(page)
  await expectKept(page, onePhoto)
  await openGroup(page)
  // a step that Undo could take back meanwhile
  await openValues(page)
  await page.getByRole('button', { name: 'Edit shot 1' }).click()
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Shot 1' }).getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(shots(page)).toHaveCount(5)
  await groupAction(page, 'Move to another session')
  const sheet = page.getByRole('dialog', { name: /^Move “/ })
  await expect(sheet).toBeVisible()
  await readQuestion(page)
  const letGo = await holdPhotos(page)
  const { url } = await page.evaluate(() => ({ url: location.href }))
  await sheet.getByRole('button', { name: 'New session' }).click()
  await expect(sheet.getByRole('status')).toHaveText('Moving…')
  await expect(sheet.getByRole('status')).toBeFocused()
  await expect(sheet.getByRole('button')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.mouse.click(5, 5)
  await page.keyboard.press('Control+z')
  await page.goBack()
  await page.evaluate(() => {
    location.hash = '#/settings'
  })
  await settled(page)
  await expect(sheet.getByRole('status')).toHaveText('Moving…')
  await expect(page).toHaveURL(url)
  await letGo()
  await expect(page.getByText('Moved to New session.')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await goTo(page, 'Sessions')
  await card(page).filter({ hasNotText: 'Club range' }).click()
  await goToGroup(page)
  await expect(shots(page)).toHaveCount(5)
  await expect(picture(page)).toBeVisible()
})

test('Back to a session left blank keeps the way back of a deleted one, with its shots and photo', async ({ page }) => {
  await shootPhoto(page)
  await goTo(page, 'Sessions')
  await startSession(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await goTo(page, 'Sessions')
  await deleteHere(page, 'session')
  await expect(page.getByText('Session deleted.')).toBeVisible()
  await page.goBack()
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await goTo(page, 'Sessions')
  await openGroup(page)
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
  await expectKept(page, onePhoto)
})

test('a duplicate has the photo too, and its Undo deletes only the copy', async ({ page }) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  await goTo(page, 'Sessions')
  await sessionAction(page, november, 'Duplicate')
  await expect(card(page)).toHaveCount(2)
  await expectKept(page, /^2 photos of your groups are kept on this device/)
  await sessionAction(page, november, 'Delete')
  await readQuestion(page)
  await page.getByRole('dialog', { name: 'Delete this session?' }).getByRole('button', { name: 'Delete' }).click()
  await expect(card(page)).toHaveCount(1)
  // the copy is left
  await openGroup(page)
  await expect(picture(page)).toBeVisible()
  await expectKept(page, onePhoto)

  await sessionAction(page, '14 November 2026, Copy', 'Duplicate')
  await expect(card(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(card(page)).toHaveCount(1)
  await expectKept(page, onePhoto)
  await openGroup(page)
  await expect(picture(page)).toBeVisible()
})

test('Redo brings a photo and its removal again, for good', async ({ page }) => {
  await shootPhoto(page)
  await lookAt(page, 'Photo')
  await expect(picture(page)).toBeVisible()
  await step(page, 'Undo').click()
  await expect(shots(page)).toHaveCount(5)
  await expect(picture(page)).toHaveCount(0)
  await step(page, 'Redo').click()
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()

  await removePhoto(page)
  await expect(picture(page)).toHaveCount(0)
  await step(page, 'Undo').click()
  await expect(picture(page)).toBeVisible()
  // a photo is a step of its own
  await expect(shots(page)).toHaveCount(6)
  await step(page, 'Redo').click()
  await expect(picture(page)).toHaveCount(0)
  await step(page, 'Undo').click()
  await step(page, 'Undo').click()
  await step(page, 'Redo').click()
  await expect(picture(page)).toBeVisible()
  await expect(step(page, 'Redo')).toBeEnabled()
  await settled(page)
  await page.reload()
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
  await expectKept(page, onePhoto)
})

test('Undo of the photo takes it back; a second photo is the one kept, and Undo brings back the first', async ({
  page,
}) => {
  await shootPhoto(page)
  await lookAt(page, 'Photo')
  const width = () => picture(page).getAttribute('width')
  const first = await width()

  await shootCoin(page)
  await expect(picture(page)).toBeVisible()
  expect(await width()).not.toBe(first)
  const undo = step(page, 'Undo')
  const second = await width()
  await undo.click()
  await expect(shots(page)).toHaveCount(6)
  await expect.poll(width).toBe(first)
  // the second photo itself comes again, not only its shots
  await step(page, 'Redo').click()
  await expect.poll(width).toBe(second)
  await undo.click()
  await expect.poll(width).toBe(first)

  await removePhoto(page)
  await expect(picture(page)).toHaveCount(0)
  await expect(shots(page)).toHaveCount(6)
  await page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(picture(page)).toBeVisible()

  // also after the screen was closed
  await removePhoto(page)
  await expect(picture(page)).toHaveCount(0)
  await goTo(page, 'Sessions')
  await openGroup(page)
  await expect(shots(page)).toHaveCount(6)
  await settled(page)
  await expect(picture(page)).toHaveCount(0)
  await undo.click()
  await expect.poll(width).toBe(first)
  await expect(velocities(page)).toContainText('4 · mean')

  await undo.click()
  await expect(velocities(page)).toContainText('4 · mean')
  await expect(shots(page)).toHaveCount(5)
  await expect(picture(page)).toHaveCount(0)
  await settled(page)
  await page.reload()
  await expect(shots(page)).toHaveCount(5)
  await expect(picture(page)).toHaveCount(0)
})

test('the photo goes with shots that all moved, and Settings deletes every photo', async ({ page }) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  for (let n = 6; n > 1; n--) await editEntry(page, `shot ${n}`, 'Delete')
  await expect(shots(page)).toHaveCount(1)
  await shots(page).first().press('Alt+ArrowRight')
  await settled(page)
  await page.reload()
  await expect(shots(page)).toHaveCount(1)
  await expect(picture(page)).toBeVisible()

  await goTo(page, 'Settings')
  await expect(page.getByText(/^1 photo of your groups is kept on this device: 0\.\d MB\./)).toBeVisible()
  await page.getByRole('button', { name: 'Delete all photos' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(/^No photo is kept on this device\./)).toBeVisible()
  await goTo(page, 'Sessions')
  await openGroup(page)
  await expect(shots(page)).toHaveCount(1)
  await settled(page)
  await expect(picture(page)).toHaveCount(0)
})

test('Undo does not bring back a photo after all photos were deleted', async ({ page }) => {
  await shootPhoto(page)
  await lookAt(page, 'Photo')
  await removePhoto(page)
  await expect(picture(page)).toHaveCount(0)
  await choosePhoto(page, await facePhoto())
  await page.getByRole('button', { name: /^Replace with 6 shots$/ }).click()
  await expect(picture(page)).toBeVisible()
  await goTo(page, 'Settings')
  await page.getByRole('button', { name: 'Delete all photos' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(/^No photo is kept on this device\./)).toBeVisible()
  await goTo(page, 'Sessions')
  await openGroup(page)
  // the shots of the second photo, then the removal of the first
  const undo = step(page, 'Undo')
  await undo.click()
  await undo.click()
  await settled(page)
  await expect(picture(page)).toHaveCount(0)
  await goTo(page, 'Settings')
  await expect(page.getByText(/^No photo is kept on this device\./)).toBeVisible()
})

test('a photo without shots is not replaced without a word either', async ({ page }) => {
  await shootPhoto(page)
  await changeHoles(page)
  for (let left = 5; left >= 0; left--) {
    await shots(page).first().press('Delete')
    await expect(shots(page)).toHaveCount(left)
  }
  await page.getByRole('button', { name: 'Done' }).click()
  const first = await picture(page).getAttribute('width')
  await choosePhoto(page, await coinPhoto())
  await expect(page.getByText('Replaces the photo of Group 1.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep old photo' }).click()
  await expect(page.getByRole('group', { name: /^Photo:/ })).toHaveCount(0)
  await expect(picture(page)).toHaveAttribute('width', first ?? '')
})

test('a browser that takes no photo still takes the shots, and says only that', async ({ page }) => {
  await refuseChanges(page, 'put')
  await shootPhoto(page)
  await lookAt(page, 'Photo')
  const first = await picture(page).getAttribute('width')
  await refuse(page, true)
  await shootCoin(page)
  await expect(page.getByText(/^The photo was not kept:.* The shots stay\.$/)).toBeVisible()
  // the photo of the shots before goes with them, and Undo brings both back, also while the browser still takes none
  await expect(picture(page)).toHaveCount(0)
  await step(page, 'Undo').click()
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toHaveAttribute('width', first ?? '')
  // once it takes them again, the next Undo keeps the photo too
  await refuse(page, false)
  await settled(page)
  await step(page, 'Redo').click()
  await expect(picture(page)).toHaveCount(0)
  await settled(page)
  await step(page, 'Undo').click()
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toHaveAttribute('width', first ?? '')
})

/** Makes the store of the sessions refuse each save, by an error of this name, while `window.unsaved` is set. */
const refuseSaves = (page: Page, error: string) =>
  page.addInitScript((name) => {
    const put = Reflect.get(IDBObjectStore.prototype, 'put')
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'files' && Reflect.get(window, 'unsaved')) throw new DOMException('refused', name)
      return Reflect.apply(put, this, args)
    }
  }, error)

/** Shoots the photo; the saves of the sessions fail from the call on, with a change that is not stored. */
async function failing(page: Page, error: string): Promise<() => Promise<void>> {
  await refuseSaves(page, error)
  await shootPhoto(page)
  return async () => {
    await page.evaluate(() => Reflect.set(window, 'unsaved', true))
    const sheet = await openVelocities(page)
    await editEntry(page, 'velocity 1', 'Delete')
    await sheet.getByRole('button', { name: 'Close' }).first().click()
    await expect(sheet).toHaveCount(0)
  }
}

/** Shoots the photo and opens another tab, which changes the stored sessions once more at each call. */
async function otherTab(page: Page): Promise<() => Promise<void>> {
  await shootPhoto(page)
  const other = await page.context().newPage()
  await start(other)
  await other.getByRole('link', { name: /14 November 2026/ }).click()
  await openDetails(other, 'note')
  await page.bringToFront()
  return async () => {
    await other.getByRole('textbox', { name: 'Session note', exact: true }).pressSequentially('!')
    await settled(other)
  }
}

for (const [why, prepare] of [
  ['changed in another tab', otherTab],
  ['refused as the storage is full', (page: Page) => failing(page, 'QuotaExceededError')],
  ['refused for another reason', (page: Page) => failing(page, 'UnknownError')],
] as const)
  test(`with the sessions not stored, ${why}, no photo is deleted or replaced for good`, async ({ page }) => {
    test.setTimeout(120_000)
    const stopStoring = await prepare(page)
    await lookAt(page, 'Photo')
    await expect(picture(page)).toBeVisible()
    await settled(page)
    const width = () => picture(page).getAttribute('width')
    const first = await width()
    const notSaved = page.getByRole('banner').getByText('Not saved')

    const changes: [string, () => Promise<void>][] = [
      ['replace by a coin photo', () => shootCoin(page)],
      [
        'replace',
        async () => {
          await choosePhoto(page, await tiltedPhoto())
          await page.getByRole('button', { name: /^Replace with \d shots$/ }).click()
          await expect(page.getByText(/^Shots replaced with/)).toBeVisible()
        },
      ],
      [
        'remove photo',
        async () => {
          await removePhoto(page)
          await expect(picture(page)).toHaveCount(0)
        },
      ],
      [
        'delete group',
        async () => {
          await deleteHere(page, 'group')
          await expect(page.getByText('Group deleted.')).toBeVisible()
        },
      ],
      [
        'delete session',
        async () => {
          await goTo(page, 'Sessions')
          await deleteHere(page, 'session')
          await expect(page.getByText('Session deleted.')).toBeVisible()
        },
      ],
    ]
    for (const [what, change] of changes)
      await test.step(what, async () => {
        await stopStoring()
        await change()
        await expect(notSaved).toBeVisible()
        await settled(page)
        await start(page)
        await page.reload()
        await expect(notSaved).toHaveCount(0)
        // one put in ahead of sessions that were then not stored stays beside it, and is shown nowhere
        await expectKept(page, /^\d photos? of your groups (is|are) kept on this device/)
        await openGroup(page)
        await expect(shots(page)).toHaveCount(6)
        await expect(picture(page)).toBeVisible()
        expect(await width()).toBe(first)
      })
  })

test('a photo deleted while nothing was stored is deleted once the sessions are', async ({ page }) => {
  const stopStoring = await failing(page, 'QuotaExceededError')
  await expect(picture(page)).toBeVisible()
  await stopStoring()
  await deleteHere(page, 'group')
  await expect(page.getByRole('banner').getByText('Not saved')).toBeVisible()
  await settled(page)
  await page.evaluate(() => Reflect.set(window, 'unsaved', false))
  await fillPlace(page, 'Another range')
  await expect(page.getByRole('banner').getByText('Not saved')).toHaveCount(0)
  await settled(page)
  await page.reload()
  await expectKept(page, noPhoto)
})

test('a photo removed while another tab had changed the sessions goes once that tab took its change back', async ({
  page,
}) => {
  await shootPhoto(page)
  await lookAt(page, 'Photo')
  await settled(page)
  const other = await page.context().newPage()
  await start(other)
  await other.getByRole('link', { name: /14 November 2026/ }).click()
  await openDetails(other)
  const place = other.getByRole('textbox', { name: 'Place', exact: true })
  const before = await place.inputValue()
  await place.fill('Another range')
  await settled(other)

  await page.bringToFront()
  await removePhoto(page)
  const notSaved = page.getByRole('banner').getByText('Not saved')
  await expect(notSaved).toBeVisible()
  await place.fill(before)
  await settled(other)
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(notSaved).toHaveCount(0)
  await settled(page)
  await page.reload()
  await expect(shots(page)).toHaveCount(6)
  await expectKept(page, noPhoto)
})

/** Taps Add or Replace, and `times` the link to Settings before the photo is ready to keep. */
async function leaveAtOnce(page: Page, name: RegExp, times: number): Promise<void> {
  const button = await page.getByRole('button', { name }).elementHandle()
  // a question over the screen hides it from the roles
  const link = await page
    .getByRole('link', { name: 'Settings', exact: true, includeHidden: true })
    .filter({ visible: true })
    .elementHandle()
  await page.evaluate(
    ([add, leave, n]) => {
      if (!(add instanceof HTMLElement) || !(leave instanceof HTMLElement)) throw new Error('nothing to tap')
      add.click()
      for (let i = 0; i < n; i++) leave.click()
    },
    [button, link, times] as const,
  )
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
}

test('leaving right after Replace waits for the shots and their photo, then goes on without a question', async ({
  page,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await openGroup(page)
  await choosePhoto(page, await facePhoto())
  // a second tap adds no second step
  await leaveAtOnce(page, /^Replace with 6 shots$/, 2)
  await expect(page.getByText(onePhoto)).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await changeHoles(page)
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
})

test('a page that ends as soon as the shots of a new group are stored has kept its photo @webkit', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await settled(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  const save = page.getByRole('button', { name: /^Save \d+ shots?$/ })
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
  await reloadOnceStored(page, () => save.click())
  await expect(shots(page)).toHaveCount(6)
  await expect(picture(page)).toBeVisible()
  await expectKept(page, onePhoto)
})

test('leaving right after Add on the photo screen keeps the new group and its photo', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  const view = page.getByRole('group', { name: /^Photo:/ })
  await expect(view).toBeVisible({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await leaveAtOnce(page, /^Save \d+ shots?$/, 1)
  await expect(page.getByText(onePhoto)).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(picture(page)).toBeVisible()
})

test('the face of a photo saved with marks unchecked stays a suggestion, one saved with it in view is set, also after Undo and Redo', async ({
  page,
}, info) => {
  const path = info.outputPath('new.shotbook.json')
  const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [] }
  const sessions = [{ id: 's', date: '2026-11-14', groups: [group] }]
  writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 4, sessions }))
  await start(page)
  await openFile(page, path)
  await openGroup(page)
  const face = page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Target face/ })
  const suggests = async (name: RegExp) => {
    await openSetup(page)
    await expect(face).toHaveText(name)
    await expect(face).toHaveText(/From the photo, not set yet/)
    await closeSetup(page)
    await expect(page.getByRole('button', { name: 'Confirm target', exact: true })).toBeVisible()
    await expect(picture(page)).toBeVisible()
  }
  const isSet = async (name: RegExp) => {
    await openSetup(page)
    await expect(face).toHaveText(name)
    await expect(face).not.toHaveText(/not set yet/)
    await closeSetup(page)
    await expect(picture(page)).toBeVisible()
  }
  // the app is sure of the face, so that it asks nothing
  await choosePhoto(page, await pistolPhoto())
  await page.getByRole('button', { name: /^Save \d+, \d+\sunchecked$/ }).click()
  await expect(page.locator('.photo-check')).toHaveCount(0)
  await suggests(/10m Air Pistol/)
  await choosePhoto(page, await pistolPhoto())
  await answerAll(page)
  await addMarked(page)
  await isSet(/10m Air Pistol/)
  await step(page, 'Undo').click()
  await suggests(/10m Air Pistol/)
  await step(page, 'Redo').click()
  await isSet(/10m Air Pistol/)
  await settled(page)
  await page.reload()
  await isSet(/10m Air Pistol/)
  await goTo(page, 'Sessions')
  const [saved] = JSON.parse(await saveFile(page)).sessions[0].groups
  expect(saved.faceId).toBe('issf-10m-air-pistol')
})

test.describe('when a screen breaks', () => {
  // its worker would answer with the files as they were
  test.use({ serviceWorkers: 'block' })

  test('a photo change that waits is dropped with the sessions by a reload, or written with them from there', async ({
    page,
  }) => {
    test.slow()
    await page.route('**/assets/compare-*.js', async (route) => {
      const response = await route.fetch()
      // the other file of that name only says where the screen is
      if (!(await response.text()).includes(' as component}')) return route.fulfill({ response })
      const body = "export const component = () => { throw new Error('broken on purpose') }"
      return route.fulfill({ contentType: 'text/javascript', body })
    })
    const stopStoring = await failing(page, 'QuotaExceededError')
    const deleteAndBreak = async () => {
      await stopStoring()
      await deleteHere(page, 'group')
      const places = page.getByRole('navigation', { name: 'Places' }).filter({ visible: true })
      await places.getByRole('link', { name: 'Statistics' }).click()
      await page.getByRole('main').getByRole('link', { name: 'Compare', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'This screen does not work', level: 1 })).toBeVisible()
      await expect(page.getByRole('main').getByText('The storage for this app is full.').last()).toBeVisible()
    }
    await expect(picture(page)).toBeVisible()
    await deleteAndBreak()
    await page.getByRole('button', { name: 'Reload the app' }).click()
    await expect(page.getByRole('banner').getByText('Not saved')).toHaveCount(0)
    await expectKept(page, onePhoto)
    await openGroup(page)
    await expect(shots(page)).toHaveCount(6)
    await expect(picture(page)).toBeVisible()

    await deleteAndBreak()
    await page.evaluate(() => {
      Reflect.set(window, 'unsaved', false)
      // the app is hidden and shown again
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect(page.getByText('Your sessions are still on this device.')).toBeVisible()
    await settled(page)
    await page.getByRole('button', { name: 'Reload the app' }).click()
    await expectKept(page, noPhoto)
    await page.getByRole('link', { name: /14 November 2026/ }).click()
    await expect(page.getByRole('link', { name: 'Group 1' })).toHaveCount(0)
  })
})

test('after Remove photo the button of its menu has the focus, and a new group no longer offers to undo its photo', async ({
  page,
}) => {
  await start(page)
  await goTo(page, 'Sessions')
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  await page.getByRole('group', { name: /^Photo:/ }).waitFor({ timeout: 30_000 })
  await expect(searching(page)).toBeHidden({ timeout: 90_000 })
  await tap(page, onPhoto({ x: 0, y: 65 }))
  await addMarked(page)
  await expect(added(page)).toBeVisible()
  await lookAt(page, 'Photo')
  await removePhoto(page)
  await expect(page.getByRole('button', { name: 'Actions: Group 1' })).toBeFocused()
  await goTo(page, 'Sessions')
  await page.getByRole('main').getByRole('link').first().click()
  await goToGroup(page)
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(added(page)).toHaveCount(0)
})

test('a photo the browser does not delete is announced, and stays in Settings', async ({ page }) => {
  await refuseChanges(page, 'delete', 'clear')
  await shootPhoto(page)
  await lookAt(page, 'Photo')
  await refuse(page, true)
  const notDeleted = page.getByRole('alert').filter({ hasText: 'The browser did not delete the photos.' })
  await removePhoto(page)
  await expect(notDeleted).toBeVisible()
  await expect(picture(page)).toBeVisible()
  await notDeleted.getByRole('button', { name: 'Close' }).click()
  await expect(notDeleted).toHaveCount(0)

  await deleteHere(page, 'group')
  await expect(page.getByText('Group deleted.')).toBeVisible()
  await expect(notDeleted).toBeVisible()

  await goTo(page, 'Settings')
  await page.getByRole('button', { name: 'Delete all photos' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(/^The photos were not deleted\./)).toBeVisible()
  await expect(page.getByText(onePhoto)).toBeVisible()
  await refuse(page, false)
  await page.getByRole('button', { name: 'Delete all photos' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(noPhoto)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

for (const [what, reopen] of [
  ['group', (page: Page) => page.getByRole('link', { name: 'Group 1' }).first().click()],
  ['session', (page: Page) => page.getByRole('link', { name: /14 November 2026/ }).click()],
] as const)
  test(`the photo of a group without shots goes with its ${what}`, async ({ page }) => {
    await shootPhoto(page)
    await expect(picture(page)).toBeVisible()
    for (let n = 6; n > 0; n--) await editEntry(page, `shot ${n}`, 'Delete')
    await expect(shots(page)).toHaveCount(0)
    await settled(page)
    await page.reload()
    await changeHoles(page)
    await expect(picture(page)).toBeVisible()

    if (what === 'session') {
      await goTo(page, 'Sessions')
      await reopen(page)
    }
    await deleteHere(page, what)
    await page.getByRole('button', { name: 'Undo delete' }).click()
    await reopen(page)
    await deleteHere(page, what)
    await expect(page.getByText(what === 'group' ? 'Group deleted.' : 'Session deleted.')).toBeVisible()
    await expectKept(page, noPhoto)
  })

test('opening a file ends Undo of a deleted session', async ({ page }, info) => {
  await shootPhoto(page)
  await goTo(page, 'Sessions')
  const mine = info.outputPath('mine.shotbook.json')
  writeFileSync(mine, await saveFile(page))
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await deleteHere(page, 'session')
  const undo = page.getByRole('button', { name: 'Undo delete' })
  await expect(undo).toBeVisible()
  await openFile(page, mine)
  await page
    .getByRole('dialog', { name: 'Replace the sessions on this device?' })
    .getByRole('button', { name: 'Open and replace' })
    .click()
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toHaveCount(1)
  // at once, not when its time is over
  expect(await undo.count()).toBe(0)
})

test('the question of Start fresh says how many photos stay, and leads to Settings', async ({ page }) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  await goTo(page, 'Sessions')
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const open = indexedDB.open('shotbook')
        open.addEventListener('success', () => {
          const tx = open.result.transaction('files', 'readwrite')
          tx.objectStore('files').put('{', 'current')
          tx.addEventListener('complete', () => {
            open.result.close()
            resolve()
          })
        })
      }),
  )
  await page.reload()
  const ask = page.getByRole('button', { name: 'Start fresh' })
  const dialog = page.getByRole('dialog', { name: 'Delete the stored copy?' })
  await ask.click()
  await expect(dialog.getByText(/1 photo of your groups stays on this device until you delete it:/)).toBeVisible()
  await dialog.getByRole('link', { name: 'Settings' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText(onePhoto)).toBeVisible()
  await ask.click()
  await dialog.getByRole('button', { name: 'Start fresh' }).click()
  await expect(ask).toHaveCount(0)
  await page.reload()
  await expect(page.getByText(onePhoto)).toBeVisible()
})

test('the buttons of the target are not cut off in any language, on the narrowest phone or on a computer', async ({
  page,
}, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 320, height: 640 })
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  for (const language of Object.keys(languageNames).filter(isLanguage)) {
    await page.evaluate((l) => localStorage.setItem('shotbook.language', l), language)
    await page.reload()
    const t = await loadTranslate(language)
    const choice = page.getByRole('group', { name: t('target.background') })
    await expect(choice.getByRole('button')).toHaveText([t('look.photo'), t('look.drawn')])
    const parts = page.locator('.look-chips button, .saved-line button, .next-bar > *, .group-title-row button')
    for (const part of await parts.all())
      expect(await part.evaluate((e) => e.scrollWidth - e.clientWidth), language).toBeLessThanOrEqual(0)
    expect(await sideways(page), language).toBeLessThanOrEqual(0)
  }
})

test('the switch between photo and drawing and the target are seen at once, and the target while its holes are changed', async ({
  page,
}) => {
  await shootPhoto(page)
  await expect(picture(page)).toBeVisible()
  for (const way of ['result', 'edit'] as const) {
    // from the button, which may stand below a target that is out of view
    if (way === 'edit') await changeHoles(page)
    else await page.evaluate(() => scrollTo(0, 0))
    if (way === 'result') await expect(behind(page).getByRole('button', { name: 'Photo' })).toBeInViewport({ ratio: 1 })
    await expect(target(page)).toBeInViewport({ ratio: 1 })
  }
})

test('Undo brings the photo back for good after a restart @webkit', async ({ playwright, baseURL }, info) => {
  // on disk, and closed in between: only then does WebKit read a stored file back from there
  const open = async () => {
    const context = await playwright.webkit.launchPersistentContext(info.outputPath('profile'), {
      ...(baseURL === undefined ? {} : { baseURL }),
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'en-US',
    })
    return { context, page: context.pages()[0] ?? (await context.newPage()) }
  }
  const first = await open()
  await shootPhoto(first.page)
  await expect(picture(first.page)).toBeVisible()
  await settled(first.page)
  await first.context.close()

  const second = await open()
  await start(second.page)
  await openGroup(second.page)
  await lookAt(second.page, 'Photo')
  await removePhoto(second.page)
  await expect(picture(second.page)).toHaveCount(0)
  await second.page.getByRole('button', { name: 'Undo delete' }).click()
  await expect(picture(second.page)).toBeVisible()
  await settled(second.page)
  await second.context.close()

  const third = await open()
  await start(third.page)
  await openGroup(third.page)
  await expect(picture(third.page)).toBeVisible()
  await third.context.close()
})

test('a shot outside the view is announced, and one tap shows them all, on both backgrounds', async ({
  page,
}, info) => {
  const book = JSON.parse(readFileSync(fixture, 'utf8'))
  await shootPhoto(page)
  await goTo(page, 'Sessions')
  const shot = JSON.parse(await saveFile(page))
  const [group] = shot.sessions.find((s: { id: string }) => s.id === book.sessions[0].id).groups
  group.shots.push({ x: 0.3, y: 0.02 })
  const file = info.outputPath('far.shotbook.json')
  writeFileSync(file, JSON.stringify(shot))
  await replaceWith(page, file)
  await expect(page.getByText('far.shotbook.json')).toBeVisible()
  await openGroup(page)
  const outside = page.getByText('1 shot lies outside the view.')
  await expect(picture(page)).toBeVisible()
  for (const way of ['Photo', 'Drawn']) {
    await lookAt(page, way)
    await whole(page).click()
    await expect(outside).toBeVisible()
    await page.getByRole('button', { name: 'Show all shots' }).click()
    await expect(outside).toHaveCount(0)
    const frame = await target(page).boundingBox()
    const far = await shots(page).last().boundingBox()
    if (!frame || !far) throw new Error('nothing to see')
    expect(far.x).toBeGreaterThan(frame.x)
    expect(far.x + far.width).toBeLessThan(frame.x + frame.width)
  }
})

test.describe('in German', () => {
  test.use({ locale: 'de' })

  test('the two ways to look at the target', async ({ page }, info) => {
    await page.addInitScript(() => Object.defineProperty(window, 'showOpenFilePicker', { value: undefined }))
    await page.goto('./')
    let chooser = page.waitForEvent('filechooser')
    await fileAction(page, 'Datei öffnen', 'Aktionen: Sitzungen')
    await (await chooser).setFiles(fixture)
    await page.getByRole('dialog').getByRole('button', { name: 'Weiter', exact: true }).click()
    await page.getByRole('link', { name: /14\. November 2026/ }).click()
    await goToGroup(page)
    await page.getByRole('button', { name: /^Aktionen: / }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Neues Foto' }).click()
    await readQuestion(page)
    chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Foto auswählen' }).click()
    await (await chooser).setFiles(await tiltedPhoto())
    const replace = page.getByRole('button', { name: /ersetzen$/ })
    await expect(replace).toBeEnabled({ timeout: 30_000 })
    await replace.click()
    for (const [name, way] of [
      ['photo', 'Foto'],
      ['drawn', 'Gezeichnet'],
    ] as const) {
      await page.getByRole('button', { name: way, exact: true }).click()
      await expect(page.locator('.group-target svg image')).toHaveCount(name === 'photo' ? 1 : 0)
      await settled(page)
      await page.screenshot({ path: info.outputPath(`${name}-de.png`) })
    }
  })
})
