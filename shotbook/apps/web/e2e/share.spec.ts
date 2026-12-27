/** Sharing a photo and deleting it again: the app built with an upload address, against the upload Worker of apps/intake. */
import { readFileSync, writeFileSync } from 'node:fs'
import { test as base, expect, type Page } from '@playwright/test'
import sharp from 'sharp'
import { faceById } from '../../../packages/target-recognition/test/face-render.ts'
import { startWorker } from '../../intake/test/worker.ts'
import { imprint, intakeUrl, shareUrl } from '../playwright.config.ts'
import { fixture, goTo, goToGroup, openFile, openOldFile, renameOwner, sideways, start } from './app.ts'
import { add, addMarked, expectAxe, openPhoto, photo, pick, searched, tap } from './photo-screen.ts'
import { drawnHoles, facePhoto, onPhoto, onPistolPhoto, type PhotoFile, pistolPhoto, pistolSheet } from './photos.ts'

declare global {
  interface Window {
    /** What the page sent to the upload address. */
    sent: { method: string; body: string }[]
    /** Loses the answer to what arrived. */
    loseAnswer?: boolean | undefined
    /** A refusal to give instead of asking the server. */
    refuseWith?: { status: number; error: string } | undefined
  }
}

/** In WebKit with a profile on disk, as in Safari: only there can it lose a stored file. */
const test = base.extend({
  context: async (
    { context, playwright, browserName, baseURL, viewport, isMobile, hasTouch, serviceWorkers },
    provide,
    info,
  ) => {
    if (browserName !== 'webkit') return provide(context)
    const options = { baseURL: baseURL ?? '', viewport, isMobile, hasTouch, serviceWorkers }
    const onDisk = await playwright.webkit.launchPersistentContext(info.outputPath('profile'), options)
    await provide(onDisk)
    await onDisk.close()
  },
})

const offer = 'Share this photo to improve the hole search'
const botCheck = 'https://challenges.cloudflare.com/'

/** A phone's photo of the target: with its camera, place and time in the EXIF data. */
async function taggedPhoto(): Promise<PhotoFile> {
  const { buffer, ...file } = await facePhoto()
  const exif = { IFD0: { Make: 'SecretCam' }, IFD3: { GPSLatitude: '51/1 30/1 0/1', GPSLatitudeRef: 'N' } }
  const tagged = await sharp(buffer).withExif(exif).toBuffer()
  expect(tagged.includes('SecretCam')).toBe(true)
  return { ...file, buffer: tagged }
}

/** Sends what goes to the upload address to `server` instead, and notes it. */
const serveUploads = (page: Page, server: string) =>
  page.addInitScript(
    ([address, real]) => {
      const fetch = window.fetch.bind(window)
      window.sent = []
      window.fetch = async (input, init) => {
        const url = input instanceof Request ? input.url : String(input)
        if (!url.startsWith(address)) return fetch(input, init)
        const body = new TextDecoder('latin1').decode(await new Response(init?.body ?? null).arrayBuffer())
        window.sent.push({ method: init?.method ?? 'GET', body })
        const refusal = window.refuseWith
        if (refusal) return Response.json({ error: refusal.error }, { status: refusal.status })
        const answer = await fetch(url.replace(address, real), init)
        if (window.loseAnswer) throw new TypeError('Failed to fetch')
        return answer
      }
    },
    [intakeUrl, server.replace(/\/$/, '')] as const,
  )

/** Stands in for the script of the bot check, so that it need not load, and takes as long; the Worker knows this token. */
const passBotCheck = (page: Page) =>
  page.addInitScript(() => {
    window.turnstile = {
      render: (_, options) => {
        setTimeout(() => options.callback('good'), 1500)
        return 'widget'
      },
      remove: () => undefined,
    }
  })

/** The requests that leave the app's own address. */
function requestsOut(page: Page, app = shareUrl): string[] {
  const out: string[] = []
  // those of the service worker too
  page.context().on('request', (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith(app)) out.push(r.url())
  })
  return out
}

/** Marks the holes of a photo and adds the shots; with `share` the offer to share it is ticked. */
async function addShots(page: Page, share: boolean, open = () => openOldFile(page, fixture)): Promise<void> {
  await start(page)
  await open()
  await openPhoto(page)
  await pick(page, await taggedPhoto())
  await searched(page)
  await tap(page, onPhoto({ x: 0, y: 65 }))
  if (share) {
    await expect(page.getByRole('checkbox', { name: offer })).not.toBeChecked()
    await page.getByRole('checkbox', { name: offer }).check()
  }
  await add(page).click()
  await expect(page.getByText(/^(Added \d+ shots|Shots replaced with \d+) from the photo\.$/)).toBeVisible()
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Share this photo?' })

const box = (page: Page, name: string) => sheet(page).getByRole('checkbox', { name })
const noNames = 'No faces, names or number plates are visible.'
const ownPhoto = 'I took this photo and own the rights to it.'
const publicOk = 'Also show this photo on the public Shotbook photo page. (optional)'
const responsible = `${imprint.VITE_IMPRINT_NAME} is responsible for the photos you share`
const nameField = (page: Page) => sheet(page).getByRole('textbox', { name: 'Submitted by (optional)' })

async function sayYes(page: Page): Promise<void> {
  const send = sheet(page).getByRole('button', { name: 'Send', exact: true })
  for (const needed of [noNames, ownPhoto]) {
    await expect(send).toBeDisabled()
    await box(page, needed).check()
  }
  await send.click()
}

async function closeSheet(page: Page): Promise<void> {
  // the X in its corner has the same name
  await sheet(page).getByRole('button', { name: 'Close' }).last().click()
  await expect(sheet(page)).toHaveCount(0)
}

const row = (page: Page) => page.getByRole('listitem').filter({ hasText: /^.+, \d+ shots.*Id: / })

async function openList(page: Page): Promise<void> {
  await goTo(page, 'Settings')
  await expect(page.getByRole('heading', { name: 'Shared photos' })).toBeVisible()
}

async function deletePhoto(page: Page): Promise<void> {
  await row(page)
    .getByRole('button', { name: /^Delete: / })
    .click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete', exact: true }).click()
}

let worker: ReturnType<typeof startWorker>
let bucket: Awaited<ReturnType<typeof worker.getR2Bucket>>
const keys = async () =>
  (await bucket.list()).objects
    .map((o) => o.key.replace(/[0-9a-f-]{36}/, '<id>'))
    .filter((k) => !k.startsWith('senders/'))

/** Tests on the app that can share, each with a server of its own, which takes rights for the name of the build or `takesFor`. */
function withServer(takesFor?: string): void {
  test.use({ baseURL: shareUrl })
  test.beforeEach(async ({ page }) => {
    worker = startWorker({}, new URL(shareUrl).origin, takesFor)
    bucket = await worker.getR2Bucket('BUCKET')
    await serveUploads(page, (await worker.ready).href)
  })
  test.afterEach(() => worker.dispose())
}

test.describe('a yes with a target of the user', () => {
  withServer()

  test('does not send a target the user entered', async ({ page }, info) => {
    await passBotCheck(page)
    const { rings, blackDiameter } = faceById('issf-50m-rifle')
    const own = {
      id: 'own-target-id',
      name: 'Club target',
      rings: rings.map(({ value, diameter }) => ({ value, diameter: diameter.value / 1000 })),
      blackDiameter: blackDiameter.value / 1000,
    }
    const group = { id: 'g', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [], faceId: own.id, cartridgeId: '308-win' }
    const sessions = [{ id: 's', date: '2026-11-14', groups: [group] }]
    const path = info.outputPath('own.shotbook.json')
    writeFileSync(path, JSON.stringify({ format: 'shotbook', version: 5, sessions, faces: [own] }))
    await addShots(page, true, () => openFile(page, path))
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    const [{ body } = { body: '' }] = await page.evaluate(() => window.sent)
    expect(Object.keys(JSON.parse(body.slice(0, body.indexOf('\n'))))).not.toContain('target')
    for (const word of [own.id, own.name]) expect(body.includes(word), word).toBe(false)
  })
})

test.describe('a yes', () => {
  withServer()

  test('sends a photo only after a yes, without its EXIF data, and deletes it again', async ({ page }) => {
    await passBotCheck(page)
    const out = requestsOut(page)
    await addShots(page, true)
    await expect(sheet(page).getByRole('img', { name: 'The photo as it is sent, with its marks' })).toBeVisible()
    await expectAxe(page, 'share sheet')
    await expect(sheet(page).getByText(responsible)).toBeVisible()
    await expect(sheet(page).getByText(`you allow ${imprint.VITE_IMPRINT_NAME} to train`)).toBeVisible()
    const opened = page.waitForEvent('popup')
    await sheet(page).getByRole('link', { name: imprint.VITE_IMPRINT_NAME }).click()
    await expect((await opened).getByRole('heading', { name: 'Imprint', level: 1 })).toBeVisible()
    await (await opened).close()
    for (const name of [noNames, ownPhoto, publicOk]) await expect(box(page, name)).not.toBeChecked()
    await expect(nameField(page)).toHaveValue('')
    expect(out).toEqual([])
    expect(await page.evaluate(() => window.sent)).toEqual([])
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()

    expect(await keys()).toEqual(['ids/<id>', 'inbox/<id>/marks.json', 'inbox/<id>/photo.jpg'])
    const [{ method, body } = { method: '', body: '' }, ...more] = await page.evaluate(() => window.sent)
    expect([method, more]).toEqual(['POST', []])
    for (const word of ['Exif', 'SecretCam', 'http://ns.adobe.com']) expect(body.includes(word), word).toBe(false)
    const marks = JSON.parse(body.slice(0, body.indexOf('\n')))
    expect(marks).toMatchObject({
      image: { width: 1200, height: 900 },
      target: 'issf-50m-rifle',
      corrections: { added: 1, moved: 0, deleted: 0 },
      allMarked: false,
      ownPhoto: true,
      publicOk: false,
      rightsTo: imprint.VITE_IMPRINT_NAME,
      consentVersion: 1,
      consentLanguage: 'en',
    })
    expect(Object.keys(marks)).not.toContain('submittedBy')
    // where the holes were drawn
    const hole = onPhoto(drawnHoles[0])
    const near = marks.shots.some(
      (s: { x_px: number; y_px: number }) => Math.hypot(s.x_px - hole.x * 1200, s.y_px - hole.y * 900) < 15,
    )
    expect(near).toBe(true)

    await closeSheet(page)
    await openList(page)
    await expect(row(page)).toHaveCount(1)
    await expect(page.getByText(responsible)).toBeVisible()
    await expect(row(page).getByText('Submitted without a name')).toBeVisible()
    await expect(row(page).getByText('Not public')).toBeVisible()
    await expectAxe(page, 'shared photos')
    await page.reload()
    await deletePhoto(page)
    await expect(page.getByText('No photo was shared from this device.')).toBeVisible()
    expect(await keys()).toEqual(['deleted/<id>', 'ids/<id>'])
  })

  test('sends a name as typed and the yes to show the photo, and shows both as plain text', async ({ page }) => {
    await passBotCheck(page)
    const name = '<img src=x onerror="window.hacked=1">'
    await addShots(page, true)
    await expect(sheet(page).getByText('Your name is shown with the photo.')).toHaveCount(0)
    await nameField(page).fill(` ${name}\u202e`)
    await expect(sheet(page).getByText('Your name is shown with the photo.')).toBeVisible()
    await box(page, publicOk).check()
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    const { objects } = await bucket.list({ prefix: 'inbox/' })
    const key = objects.find((o) => o.key.endsWith('marks.json'))?.key ?? ''
    const stored = JSON.parse((await (await bucket.get(key))?.text()) ?? '')
    expect(stored).toMatchObject({ submittedBy: name, publicOk: true, receivedAt: expect.any(String) })

    await closeSheet(page)
    await openList(page)
    await expect(row(page).getByText(`Submitted by: ${name}`)).toBeVisible()
    await expect(row(page).getByText('Allowed on the public photo page')).toBeVisible()
    await expect(row(page).locator('img')).toHaveCount(0)
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false)
    // kept for the next photo, on this device only
    expect(await page.evaluate(() => localStorage.getItem('shotbook.shared-name'))).toBe(name)
  })
})

test.describe('the marks of the search', () => {
  withServer()

  test('sends the marks beside the paper as left out by the search', async ({ page }, info) => {
    await passBotCheck(page)
    const file = info.outputPath('pistol.shotbook.json')
    writeFileSync(file, readFileSync(fixture, 'utf8').replaceAll('issf-50m-rifle', 'issf-10m-air-pistol'))
    await start(page)
    await openOldFile(page, file)
    await openPhoto(page)
    await pick(page, await pistolPhoto())
    await searched(page)
    await expect(page.getByRole('button', { name: '7 outside the rings left out · Show' })).toBeVisible()
    await page.getByRole('checkbox', { name: offer }).check()
    await add(page).click()
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    const [sent] = await page.evaluate(() => window.sent)
    const { proposals } = JSON.parse(sent?.body.split('\n')[0] ?? '')
    const left = proposals.filter((p: { leftOut?: boolean }) => p.leftOut)
    expect(left).toHaveLength(7)
    for (const hole of [...pistolSheet.backstop, pistolSheet.pin, pistolSheet.miss].map(onPistolPhoto))
      expect(
        left.some(
          (p: { x_px: number; y_px: number }) => Math.hypot(p.x_px - hole.x * 1200, p.y_px - hole.y * 900) < 14,
        ),
      ).toBe(true)
  })
})

test.describe('the offer', () => {
  withServer()

  test('sends the photo when the browser cannot keep the name, and copies its id', async ({
    page,
    context,
    browserName,
  }) => {
    // WebKit asks for no permission to write
    await context.grantPermissions(['clipboard-read', ...(browserName === 'webkit' ? [] : ['clipboard-write'])])
    await passBotCheck(page)
    await addShots(page, true)
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('full', 'QuotaExceededError')
      }
    })
    await nameField(page).fill('Zoë')
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    await sheet(page).getByRole('button', { name: 'Copy id' }).click()
    await expect(sheet(page).getByRole('button', { name: 'Copied' })).toBeVisible()
    const id = await page.evaluate(() => navigator.clipboard.readText())
    expect((await bucket.list({ prefix: `inbox/${id}/` })).objects).toHaveLength(2)
  })

  test('sends nothing without a yes', async ({ page }) => {
    const out = requestsOut(page)
    await addShots(page, true)
    await sheet(page).getByRole('button', { name: 'Don’t send' }).click()
    await expect(sheet(page)).toHaveCount(0)
    await openList(page)
    await expect(page.getByText('No photo was shared from this device.')).toBeVisible()
    expect(out).toEqual([])
    expect(await page.evaluate(() => window.sent)).toEqual([])
  })

  test('asks on the screen of the new group after Photo of a target, once', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'the button opens its camera, not the file picker')
    await start(page)
    const chooser = page.waitForEvent('filechooser')
    await page.getByRole('button', { name: 'Choose photo' }).click()
    await (await chooser).setFiles(await taggedPhoto())
    await searched(page)
    await tap(page, onPhoto({ x: 0, y: 65 }))
    await page.getByRole('checkbox', { name: offer }).check()
    await addMarked(page)
    await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
    await expect(sheet(page).getByRole('img', { name: 'The photo as it is sent, with its marks' })).toBeVisible()
    await sheet(page).getByRole('button', { name: 'Don’t send' }).click()
    await expect(sheet(page)).toHaveCount(0)
    await goTo(page, 'Sessions')
    await page.getByRole('main').getByRole('link').first().click()
    await goToGroup(page)
    await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
    await expect(sheet(page)).toHaveCount(0)
    expect(await page.evaluate(() => window.sent)).toEqual([])
  })

  test('does not ask when the offer is not ticked', async ({ page }) => {
    const out = requestsOut(page)
    await addShots(page, false)
    await expect(sheet(page)).toHaveCount(0)
    expect(out).toEqual([])
  })

  test('loads the script of the bot check only to send', async ({ page, context, browserName }) => {
    test.skip(browserName === 'webkit', 'Playwright cannot answer the requests of a service worker there')
    // the service worker asks for it
    await context.route(`${botCheck}**`, (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `window.turnstile = { render: (_, o) => { setTimeout(() => o.callback('good')); return 'w' }, remove() {} }`,
      }),
    )
    const out = requestsOut(page)
    await addShots(page, true)
    await expect(sheet(page)).toBeVisible()
    expect(out).toEqual([])
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    expect(new Set(out.filter((url) => url.startsWith(botCheck))).size).toBe(1)
  })
})

test.describe('without an answer of the server', () => {
  withServer()

  test('keeps a photo and a delete without a connection until there is one', async ({ page, context }) => {
    await passBotCheck(page)
    await addShots(page, true)
    await context.setOffline(true)
    await sayYes(page)
    await expect(sheet(page).getByText('The sharing service did not answer.')).toBeVisible()
    await closeSheet(page)
    await openList(page)
    await expect(row(page).getByText('Not sent yet')).toBeVisible()
    expect(await keys()).toEqual([])

    await context.setOffline(false)
    // the app opened again later
    await page.reload()
    await row(page)
      .getByRole('button', { name: /^Send: / })
      .click()
    await expect(row(page).getByRole('button', { name: /^Delete: / })).toBeVisible()
    expect(await keys()).toContain('inbox/<id>/photo.jpg')

    await context.setOffline(true)
    await deletePhoto(page)
    await expect(row(page).getByText(/^Not deleted yet\./)).toBeVisible()
    expect(await keys()).toContain('inbox/<id>/photo.jpg')
    await context.setOffline(false)
    await expect(page.getByText('No photo was shared from this device.')).toBeVisible()
    expect(await keys()).toEqual(['deleted/<id>', 'ids/<id>'])
  })

  test('says that a photo may have arrived when the answer was lost, and removes it', async ({ page }) => {
    await passBotCheck(page)
    await addShots(page, true)
    await page.evaluate(() => {
      window.loseAnswer = true
    })
    await sayYes(page)
    await expect(sheet(page).getByText(/^We do not know whether the photo arrived\./)).toBeVisible()
    await expect(page.getByText(/not sent yet/i)).toHaveCount(0)
    expect(await keys()).toContain('inbox/<id>/photo.jpg')
    await closeSheet(page)
    await openList(page)
    await expect(row(page).getByText(/^We do not know whether the photo arrived\./)).toBeVisible()
    await page.evaluate(() => {
      window.loseAnswer = false
    })
    await row(page)
      .getByRole('button', { name: /^Remove: / })
      .click()
    await expect(page.getByText('No photo was shared from this device.')).toBeVisible()
    expect(await keys()).toEqual(['deleted/<id>', 'ids/<id>'])
  })
})

test.describe('the name that gets the rights', () => {
  test.use({ serviceWorkers: 'block' })

  test.describe('in a new build', () => {
    withServer()

    test('stays the one the user saw, for a photo that waited since the old build', async ({
      page,
      context,
      browserName,
    }) => {
      test.skip(browserName === 'webkit', 'WebKit takes the files of the old build from its memory at a reload')
      await passBotCheck(page)
      await addShots(page, true)
      await context.setOffline(true)
      await sayYes(page)
      await expect(sheet(page).getByText('The sharing service did not answer.')).toBeVisible()
      await context.setOffline(false)
      await renameOwner(page, 'Max Beispiel')
      await page.reload()
      await openList(page)
      await expect(page.getByText('Max Beispiel is responsible for the photos you share')).toBeVisible()
      await row(page)
        .getByRole('button', { name: /^Send: / })
        .click()
      await expect(row(page).getByRole('button', { name: /^Delete: / })).toBeVisible()
      const [sent] = await page.evaluate(() => window.sent)
      expect(JSON.parse(sent?.body.split('\n')[0] ?? '')).toMatchObject({ rightsTo: imprint.VITE_IMPRINT_NAME })
      expect(await keys()).toContain('inbox/<id>/photo.jpg')
    })

    test('fits the sheet at 320 px, however long it is', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 700 })
      await renameOwner(page, 'x'.repeat(258))
      await addShots(page, true)
      await expect(sheet(page).getByText(/ is responsible for the photos you share/)).toBeVisible()
      const wide = await sheet(page).evaluate((e) =>
        [e, ...e.querySelectorAll('*')]
          .filter((x) => x.getBoundingClientRect().right > innerWidth)
          .map((x) => x.outerHTML),
      )
      expect(wide).toEqual([])
      expect(await sideways(page)).toBeLessThanOrEqual(0)
    })
  })

  test.describe('that the server does not take', () => {
    withServer('Max Beispiel')

    test('leaves the photo on the device, to remove and share again', async ({ page }) => {
      await passBotCheck(page)
      await addShots(page, true)
      await sayYes(page)
      const refused =
        /^The sharing service does not accept the name you gave the rights to\..* Settings > Shared photos/
      await expect(sheet(page).getByText(refused)).toBeVisible()
      await expect(sheet(page).getByText(/^The photo is not sent yet\./)).toHaveCount(0)
      expect(await keys()).toEqual([])
      await closeSheet(page)
      await openList(page)
      await expect(row(page).getByText('Not sent yet')).toBeVisible()
      await row(page)
        .getByRole('button', { name: /^Send: / })
        .click()
      await expect(row(page).getByText(refused)).toBeVisible()
      await row(page)
        .getByRole('button', { name: /^Remove: / })
        .click()
      await expect(page.getByText('No photo was shared from this device.')).toBeVisible()
    })
  })
})

test.describe('a refused delete', () => {
  withServer()

  test('says that the server does not know a photo and where to write', async ({ page }) => {
    await passBotCheck(page)
    await addShots(page, true)
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    await closeSheet(page)
    await openList(page)
    await page.evaluate(() => {
      window.refuseWith = { status: 404, error: 'not-found' }
    })
    await deletePhoto(page)
    await expect(row(page).getByText(/the server does not know this photo/)).toBeVisible()
    await expect(row(page).getByRole('link', { name: imprint.VITE_IMPRINT_NAME })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expectAxe(page, 'a photo the server does not know')
  })

  test('shows a refused delete as not done, and asks again when the app starts', async ({ page }) => {
    await passBotCheck(page)
    await addShots(page, true)
    await sayYes(page)
    await expect(sheet(page).getByText('Sent. Thank you.')).toBeVisible()
    await closeSheet(page)
    await openList(page)
    await page.evaluate(() => {
      window.refuseWith = { status: 429, error: 'daily-limit' }
    })
    await deletePhoto(page)
    await expect(row(page).getByText(/^Not deleted yet\./)).toBeVisible()
    expect(await keys()).toContain('inbox/<id>/photo.jpg')
    await page.goto(new URL('#/sessions', shareUrl).href)
    await page.reload()
    await expect.poll(keys).toEqual(['deleted/<id>', 'ids/<id>'])
  })
})

test('a build without an upload address offers no sharing and sends nothing', async ({ page, baseURL }) => {
  const out = requestsOut(page, baseURL)
  await start(page)
  await openOldFile(page, fixture)
  await openPhoto(page)
  await expect(page.getByText(/share/i)).toHaveCount(0)
  await pick(page, await facePhoto())
  await searched(page)
  await expect(photo(page)).toBeVisible()
  await expect(page.getByText(/share/i)).toHaveCount(0)
  await add(page).click()
  await expect(page.getByText(/^(Added \d+ shots|Shots replaced with \d+) from the photo\.$/)).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await goTo(page, 'Settings')
  await expect(page.getByRole('heading', { name: 'Theme' })).toBeVisible()
  await expect(page.getByText(/share/i)).toHaveCount(0)
  expect(out).toEqual([])
})

test('a build without an upload address still lists shared photos, and says that it cannot delete them', async ({
  page,
  baseURL,
}) => {
  const out = requestsOut(page, baseURL)
  await start(page)
  await goTo(page, 'Settings')
  await expect(page.getByRole('heading', { name: 'Theme' })).toBeVisible()
  // as an earlier build with an address left it
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const opened = indexedDB.open('shotbook-shared-photos', 1)
        opened.addEventListener('upgradeneeded', () => {
          opened.result.createObjectStore('photos', { keyPath: 'id' })
        })
        opened.addEventListener('success', () => {
          const tx = opened.result.transaction('photos', 'readwrite')
          const held = { secret: 's', at: Date.now(), shots: 3, isPublic: false, open: 1 }
          tx.objectStore('photos').add({ ...held, id: '11111111-1111-4111-8111-111111111111', state: 'sent' })
          tx.objectStore('photos').add({ ...held, id: '22222222-2222-4222-8222-222222222222', state: 'deleting' })
          tx.addEventListener('complete', () => {
            opened.result.close()
            resolve()
          })
          tx.addEventListener('error', () => reject(new Error('not stored')))
        })
      }),
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Shared photos' })).toBeVisible()
  await expect(row(page)).toHaveCount(2)
  await expect(page.getByText(/^Deleting is not possible in this version of the app\./)).toBeVisible()
  await expect(row(page).getByRole('button')).toHaveCount(0)
  await expectAxe(page, 'shared photos without an address')
  expect(out).toEqual([])
})
