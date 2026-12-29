/** Photos dropped on the window, and the field that picks one. */
import { mkdirSync, writeFileSync } from 'node:fs'
import { type CDPSession, expect, type Page, type TestInfo, test } from '@playwright/test'
import {
  fillPlace,
  fixture,
  goTo,
  openOldFile,
  openSetup,
  openShotForm,
  readQuestion,
  start,
  startSession,
} from './app.ts'
import { facePhoto } from './photos.ts'

const photo = (page: Page) => page.getByRole('group', { name: /^Photo:/ })
const here = (page: Page) => page.getByText('Drop the photo here')

const clients = new WeakMap<Page, Promise<CDPSession>>()

/** Drags the files at the paths over the window, as the system does. */
async function drag(page: Page, ...paths: string[]) {
  const session = clients.get(page) ?? page.context().newCDPSession(page)
  clients.set(page, session)
  const client = await session
  // on the header: what stands lower moves while the hole model loads, and what comes under the pointer would have to be asked anew
  const at = { x: (page.viewportSize()?.width ?? 0) / 2, y: 20 }
  const data = { items: [], files: paths, dragOperationsMask: 1 }
  const send = (type: 'dragEnter' | 'dragOver' | 'drop') =>
    client.send('Input.dispatchDragEvent', { type, ...at, data })
  await send('dragEnter')
  await send('dragOver')
  // the browser asks the page whether it takes the drop, and drops nothing before the answer
  await page.waitForTimeout(200)
  return { drop: () => send('drop') }
}

/** Drops files where the page takes them, once it says so. */
async function dropHere(page: Page, ...paths: string[]): Promise<void> {
  const { drop } = await drag(page, ...paths)
  await expect(here(page)).toBeVisible()
  await drop()
}

async function photoFile(info: TestInfo): Promise<string> {
  const path = info.outputPath('face.jpg')
  writeFileSync(path, (await facePhoto()).buffer)
  return path
}

function textFile(info: TestInfo): string {
  const path = info.outputPath('notes.txt')
  writeFileSync(path, 'no photo')
  return path
}

async function openEmptyGroup(page: Page): Promise<void> {
  await start(page)
  await startSession(page)
  // the session has that button too
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeVisible()
}

test('a photo dropped on the Sessions screen starts a photo of a target, and one on a session a photo for that', async ({
  page,
}, info) => {
  await start(page)
  // what takes a drop loads after the first screen, and the drag here is sent only once
  await page.waitForLoadState('networkidle')
  const { drop } = await drag(page, await photoFile(info))
  await expect(here(page)).toBeVisible()
  await page.screenshot({ path: info.outputPath('drag.png') })
  await drop()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await expect(here(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Cancel', exact: true }).click()
  await readQuestion(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Discard' }).click()

  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await expect(page.getByRole('heading', { name: 'Groups' })).toBeVisible()
  await dropHere(page, await photoFile(info))
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: /^Session (?!note)/ })).toHaveText(/14 November 2026/)
})

test('a mouse is told that a photo can be dropped, at the start and for another photo; a finger is not', async ({
  page,
}, info) => {
  await start(page)
  const mouse = info.project.name === 'desktop'
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeVisible()
  await expect(page.getByText('or drop it here')).toHaveCount(mouse ? 1 : 0)
  await startSession(page)
  // the session has that button too
  await expect(page.getByRole('heading', { name: / Group \d+$/, level: 1 })).toBeVisible()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
  await page.getByRole('button', { name: 'New photo' }).click()
  const sheet = page.getByRole('dialog', { name: 'Change photo' })
  await expect(sheet.getByRole('button', { name: 'Choose photo' })).toBeVisible()
  await expect(sheet.getByText('or drop it here')).toHaveCount(mouse ? 1 : 0)
})

test('a photo dropped on the photo entry opens; a drag that leaves changes nothing', async ({ page }, info) => {
  await openEmptyGroup(page)
  const path = await photoFile(info)
  await drag(page, path)
  await expect(here(page)).toBeVisible()
  // what the browser sends once the drag has left the window
  await page.evaluate(() => document.body.dispatchEvent(new DragEvent('dragleave', { bubbles: true })))
  await expect(here(page)).toHaveCount(0)
  // a sheet covers the entry: nothing is taken
  const sheet = await openShotForm(page)
  await (await drag(page, path)).drop()
  await expect(here(page)).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toHaveCount(0)
  await dropHere(page, path)
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
})

test('a wrong file or several get a message, and no drop leaves the app', async ({ page }, info) => {
  await openEmptyGroup(page)
  const group = page.url()
  const notes = textFile(info)
  const path = await photoFile(info)
  await dropHere(page, notes)
  await expect(page.getByText(/^This file is no photo the browser can open\./)).toBeVisible()
  await dropHere(page, path, notes)
  await expect(page.getByText('Drop one photo at a time.')).toBeVisible()
  await expect(page.getByText(/^This file is no photo/)).toHaveCount(0)
  expect(page.url()).toBe(group)
  // one with nothing in it would go
  await fillPlace(page, 'North range')
  // a session file on the Sessions screen is no photo either, and other screens take nothing
  await goTo(page, 'Sessions')
  await dropHere(page, fixture)
  await expect(page.getByText(/^This file is no photo the browser can open\./)).toBeVisible()
  await page.goto('./#/compare')
  await expect(page.getByRole('heading', { name: 'Compare', level: 1 })).toBeVisible()
  await (await drag(page, path)).drop()
  await expect(page.getByRole('heading', { name: 'Compare', level: 1 })).toBeVisible()
  // a dropped file the page does not take would open in place of the app: the browser asks by these two events
  const taken = await page.evaluate(() =>
    ['dragover', 'drop'].map((type) => {
      const dataTransfer = new DataTransfer()
      dataTransfer.items.add(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))
      return !document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer }))
    }),
  )
  expect(taken).toEqual([true, true])
})

test('a drop under an open window does nothing and says nothing', async ({ page }, info) => {
  await openEmptyGroup(page)
  const path = await photoFile(info)
  await openSetup(page)
  await page
    .getByRole('group', { name: 'Setup' })
    .getByRole('button', { name: /^Cartridge/ })
    .first()
    .click()
  const picker = page.getByRole('dialog', { name: 'Cartridge' })
  await expect(picker).toBeVisible()
  const { drop } = await drag(page, path)
  await expect(here(page)).toHaveCount(0)
  await drop()
  await (await drag(page, textFile(info))).drop()
  await page.waitForTimeout(500)
  await expect(picker).toBeVisible()
  await expect(photo(page)).toHaveCount(0)
  await expect(page.getByText(/^This file is no photo/)).toHaveCount(0)
})

test('a folder with the name of a photo gets the normal message', async ({ page }, info) => {
  await openEmptyGroup(page)
  const folder = info.outputPath('folder.jpg')
  mkdirSync(folder)
  await dropHere(page, folder)
  await expect(page.getByText(/^This file is no photo the browser can open\./)).toBeVisible()
  await expect(page.getByText(/NotFoundError|could not be found/)).toHaveCount(0)
})

test('Choose photo opens the files by keyboard too', async ({ page }) => {
  await openEmptyGroup(page)
  const byKey = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).press('Enter')
  await (await byKey).setFiles(await facePhoto())
  await expect(photo(page)).toBeVisible({ timeout: 30_000 })
})
