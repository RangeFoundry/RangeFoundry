/** Installing, photos shared from other apps, files opened from the system, and the installed app without a connection. */
import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import {
  acceptLosses,
  fixture,
  goTo,
  newPhoto,
  offerInstall,
  openOldFile,
  readQuestion,
  replaceWith,
  start,
  startSession,
  storedText,
} from './app.ts'
import { expectScale, leaving, openScale, searched } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

const card = (page: Page) => page.getByRole('note', { name: 'Install app' })
const button = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Install app' })

/** The service worker has precached the app and taken over this page. */
const controlled = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve))
  })

/** Runs the page as the installed app. */
const asInstalled = (page: Page) =>
  page.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))

test('Chromium finds the manifest without fault and the app installable', async ({ page }) => {
  await start(page)
  await controlled(page)
  const client = await page.context().newCDPSession(page)
  const { errors } = await client.send('Page.getAppManifest')
  expect(errors).toEqual([])
  const { installabilityErrors } = await client.send('Page.getInstallabilityErrors')
  // the browser contexts of Playwright are private windows, which never install
  expect(installabilityErrors.map((e) => e.errorId).filter((id) => id !== 'in-incognito')).toEqual([])
})

test('the button in the header opens the dialog of the browser; the card comes with the first shots, until "Not now"', async ({
  page,
}) => {
  await offerInstall(page)
  await start(page)
  await expect(button(page)).toBeVisible()
  await startSession(page)
  await page.getByRole('button', { name: 'Add group' }).click()
  await goTo(page, 'Sessions')
  await expect(page.getByRole('main').getByRole('link', { name: /1 group/ })).toBeVisible()
  // as long as the card would take to load
  await page.waitForTimeout(500)
  await expect(card(page)).toHaveCount(0)
  await replaceWith(page, fixture)
  await acceptLosses(page)
  const other = await page.context().newPage()
  await offerInstall(other)
  await start(other)
  await expect(card(other)).toBeVisible()
  await card(page).getByRole('button', { name: 'Not now' }).click()
  await expect(card(page)).toHaveCount(0)
  await expect(card(other)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeFocused()

  await page.reload()
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(button(page)).toBeVisible()
  await expect(card(page)).toHaveCount(0)
  await goTo(page, 'Settings')
  await expect(page.getByRole('main').getByRole('button', { name: 'Install app' })).toBeVisible()
  await button(page).click()
  expect(await page.evaluate(() => Reflect.get(window, 'asked'))).toBe(1)
  // an offer works once
  await expect(page.getByRole('button', { name: 'Install app' })).toHaveCount(0)
})

test('the installed app and a browser that cannot install offer nothing', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Install app' })).toHaveCount(0)
  await expect.poll(() => storedText(page)).toContain('2026-11-14')
  await asInstalled(page)
  await offerInstall(page)
  await page.reload()
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Install app' })).toHaveCount(0)
  await goTo(page, 'Settings')
  await expect(page.getByRole('heading', { name: 'Install' })).toHaveCount(0)
})

const safari = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1'
for (const [name, userAgent, shown] of [
  [
    'Safari on an iPhone',
    `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) ${safari} Mobile/15E148 Safari/604.1`,
    true,
  ],
  ['Safari on an iPad', `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${safari} Safari/605.1.15`, true],
  [
    'another browser on an iPhone',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1',
    false,
  ],
] as const)
  test.describe(name, () => {
    test.use({ userAgent, hasTouch: true })

    test(`${shown ? 'shows' : 'does not show'} the way over the Share menu, before the first session and after`, async ({
      page,
    }) => {
      // Chromium's touch screen has one point, an iPad's five
      await page.addInitScript(() => Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 }))
      const sheet = page.getByRole('dialog', { name: 'Put Shotbook on the Home Screen' })
      await start(page)
      await expect(page.getByText('the app there keeps its own sessions')).toHaveCount(shown ? 1 : 0)
      if (shown) {
        await page.getByRole('button', { name: 'Show how' }).click()
        await expect(sheet.getByRole('listitem')).toHaveCount(3)
        // nothing to take along yet
        await expect(sheet).not.toContainText('Safari can delete')
        await sheet.getByRole('button', { name: 'Close' }).click()
        await expect(sheet).toHaveCount(0)
      }
      await openOldFile(page, fixture)
      await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
      await expect(button(page)).toHaveCount(shown ? 1 : 0)
      await expect(page.getByText('the app there keeps its own sessions')).toHaveCount(0)
      if (!shown) return
      // the steps read before the first session did not say so
      await expect.poll(() => storedText(page)).toContain('2026-11-14')
      await page.reload()
      await expect(card(page)).toContainText('Safari can delete the sessions here')
      await button(page).click()
      await expect(sheet).toContainText('Safari can delete the sessions here')
      const download = page.waitForEvent('download')
      await sheet.getByRole('button', { name: 'Save to a file' }).click()
      await download
    })
  })

test('the empty Home Screen app of an iPhone says how to bring the sessions from Safari, until it has some', async ({
  page,
}) => {
  const note = page.getByRole('note', { name: 'Sessions from the browser' })
  await start(page)
  await expect(note).toHaveCount(0)
  await asInstalled(page)
  // every start while it is empty, not once
  for (let i = 0; i < 2; i++) {
    await page.reload()
    await expect(note).toContainText(
      'Open Shotbook in Safari and tap Save file (on an iPhone under ⋮). Then come back, tap Open file here',
    )
  }
  await openOldFile(page, fixture)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(note).toHaveCount(0)
})

interface SharedFile {
  /** Base64. */
  bytes: string
  type: string
  /** Zeros added at the end, bytes. */
  padding?: number
}

/** Sends the files as Android's share sheet does; none is a share that holds no photo. */
const share = (page: Page, ...shared: SharedFile[]) =>
  page.evaluate((all) => {
    const form = document.createElement('form')
    form.method = 'POST'
    form.enctype = 'multipart/form-data'
    form.action = './share-photo'
    const input = document.createElement('input')
    input.type = 'file'
    input.name = 'photo'
    input.multiple = true
    const files = new DataTransfer()
    for (const { bytes, type, padding = 0 } of all)
      files.items.add(
        new File([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0)), new Uint8Array(padding)], 'a', { type }),
      )
    input.files = files.files
    form.append(input)
    document.body.append(form)
    form.submit()
  }, shared)

/** Takes a file out of the service worker's copies, so that it comes from the network. */
const dropPrecached = (page: Page, part: string) =>
  page.evaluate(async (name) => {
    for (const key of await caches.keys()) {
      const cache = await caches.open(key)
      for (const request of await cache.keys()) if (request.url.includes(name)) await cache.delete(request)
    }
  }, part)

const sharedJpeg = async (): Promise<SharedFile> => ({
  bytes: (await facePhoto()).buffer.toString('base64'),
  type: 'image/jpeg',
})

test('a shared photo opens the photo screen of the group the user picks, and is not kept', async ({ page }) => {
  await start(page)
  await openOldFile(page, fixture)
  await controlled(page)
  await share(page, await sharedJpeg())
  await expect(page.getByRole('heading', { name: 'Which group is this photo of?' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'The shared photo' })).toBeVisible()
  await page
    .getByRole('region', { name: /14 November 2026/ })
    .getByRole('button', { name: 'Group 1' })
    .click()
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Mark \d+, / }).first()).toBeVisible({ timeout: 30_000 })
  expect(await page.evaluate(() => caches.has('shotbook-shared'))).toBe(false)
})

test('a shared photo is dropped only after a yes', async ({ page }) => {
  await start(page)
  await controlled(page)
  await share(page, await sharedJpeg())
  const photo = page.getByRole('img', { name: 'The shared photo' })
  const ask = page.getByRole('dialog', { name: 'Discard this photo?' })
  await page.getByRole('button', { name: 'Discard photo' }).click()
  await readQuestion(page)
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await expect(ask).toHaveCount(0)
  await expect(photo).toBeVisible()
  expect(await page.evaluate(() => caches.has('shotbook-shared'))).toBe(true)
  await page.getByRole('button', { name: 'Discard photo' }).click()
  await readQuestion(page)
  await ask.getByRole('button', { name: 'Discard' }).click()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  expect(await page.evaluate(() => caches.has('shotbook-shared'))).toBe(false)
})

test('a shared photo gives the same marks as Choose photo, also when the cartridge list loads late', async ({
  page,
  context,
}) => {
  const marks = page.getByRole('button', { name: /^Mark \d+, / })
  const names = async () => {
    await expect(marks.first()).toBeVisible({ timeout: 30_000 })
    return marks.evaluateAll((all) => all.map((m) => m.getAttribute('aria-label')))
  }
  await start(page)
  await openOldFile(page, fixture)
  await controlled(page)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  const chosen = await names()
  expect(chosen.length).toBeGreaterThanOrEqual(5)

  await page.goto('./#/sessions')
  // the list comes from the network, late: past the copies of the service worker
  await context.route('**/cartridges-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.continue()
  })
  await dropPrecached(page, 'cartridges-')
  await share(page, await sharedJpeg())
  await page
    .getByRole('region', { name: /14 November 2026/ })
    .getByRole('button', { name: 'Group 1' })
    .click()
  expect(await names()).toEqual(chosen)
})

test('without the cartridge list a shared photo is searched all the same, and the app says what is missing', async ({
  page,
  context,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await controlled(page)
  await context.route('**/cartridges-*.js', (route) => route.abort())
  await dropPrecached(page, 'cartridges-')
  await share(page, await sharedJpeg())
  await page
    .getByRole('region', { name: /14 November 2026/ })
    .getByRole('button', { name: 'Group 1' })
    .click()
  await expect(page.getByText(/^The cartridge list could not be loaded, so the search ran without/)).toBeVisible({
    timeout: 30_000,
  })
  await expect(page.getByText('The group has no cartridge.')).toHaveCount(0)
  const sheet = await openScale(page)
  await sheet.getByRole('textbox', { name: 'Bullet diameter (mm)' }).fill('7.82')
  await sheet.getByRole('button', { name: 'Search again' }).click()
  await expect(page.getByText(/^The cartridge list could not be loaded/)).toHaveCount(0, { timeout: 30_000 })
  await expect(page.getByRole('button', { name: /^Mark \d+, / }).first()).toBeVisible()
})

test('without the discipline list a photo is searched all the same', async ({ page, context }) => {
  await start(page)
  await openOldFile(page, fixture)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await controlled(page)
  let refused = 0
  await context.route('**/disciplines-*.js', (route) => {
    refused++
    return route.abort()
  })
  await dropPrecached(page, 'disciplines-')
  await share(page, await sharedJpeg())
  await page
    .getByRole('region', { name: /14 November 2026/ })
    .getByRole('button', { name: 'Group 1' })
    .click()
  await searched(page)
  await expectScale(page, 'Scale: the 50m Rifle Target on the photo.')
  expect(refused).toBeGreaterThan(0)
})

test('a shared photo can start a session; one nobody takes, and a share without one, leave nothing', async ({
  page,
}) => {
  await start(page)
  await controlled(page)
  const photo = await sharedJpeg()
  await share(page, photo)
  await page.getByRole('button', { name: 'New session' }).click()
  await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })

  await page.goto('./#/sessions')
  await share(page, photo)
  await expect(page.getByRole('img', { name: 'The shared photo' })).toBeVisible()
  await goTo(page, 'Sessions')
  await page.reload()
  await expect.poll(() => page.evaluate(() => caches.has('shotbook-shared'))).toBe(false)

  await share(page)
  await expect(page.getByRole('heading', { name: 'No photo arrived' })).toBeVisible()
})

test('a shared file that is no picture or too large is not kept; of several, the first picture is used and the app says so', async ({
  page,
}) => {
  await start(page)
  await controlled(page)
  const photo = await sharedJpeg()
  const text = { bytes: btoa('<p>no photo</p>'), type: 'text/html' }
  for (const refused of [text, { ...photo, padding: 50e6 }]) {
    await share(page, refused)
    await expect(page.getByRole('heading', { name: 'No photo arrived' })).toBeVisible()
    expect(await page.evaluate(async () => (await caches.match('./shared-photo')) === undefined)).toBe(true)
    await page.goto('./#/sessions')
  }
  await share(page, photo)
  await expect(page.getByRole('img', { name: 'The shared photo' })).toBeVisible()
  await expect(page.getByText('files were shared')).toHaveCount(0)
  await share(page, text, photo, photo)
  await expect(page.getByText('3 files were shared. Only this one is used')).toBeVisible()
  await expect(page.getByRole('img', { name: 'The shared photo' })).toBeVisible()
})

test('a file the system opens the app with asks before it replaces sessions', async ({ page }) => {
  await page.addInitScript(
    (text) => {
      const handle = { getFile: () => Promise.resolve(new File([text], 'range.shotbook.json')) }
      Object.defineProperty(window, 'launchQueue', {
        value: { setConsumer: (consumer: (launch: unknown) => void) => consumer({ files: [handle] }) },
      })
    },
    readFileSync(fixture, 'utf8'),
  )
  await start(page)
  // nothing to lose on the first start
  await acceptLosses(page)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  await expect(page.getByText('Saved to range.shotbook.json')).toBeVisible()
  await page.waitForTimeout(1000)
  await page.reload()
  const dialog = page.getByRole('dialog', { name: 'Replace the sessions on this device?' })
  await dialog.getByRole('button', { name: 'Open and replace' }).click()
  await acceptLosses(page)
  await expect(page.getByText('Saved to range.shotbook.json')).toBeVisible()
})

test('a file launched into an open window asks before corrected photo marks are lost, and waits for the answer', async ({
  page,
}) => {
  await page.addInitScript(
    (text) => {
      const handle = { getFile: () => Promise.resolve(new File([text], 'launched.shotbook.json')) }
      Object.defineProperty(window, 'launchQueue', {
        value: {
          setConsumer: (consumer: (launch: unknown) => void) =>
            Reflect.set(window, 'launchFile', () => consumer({ files: [handle] })),
        },
      })
    },
    readFileSync(fixture, 'utf8'),
  )
  const launch = () => page.evaluate(() => Reflect.get(window, 'launchFile')())
  await start(page)
  // the sessions are in a file, so only the photo can be lost
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  const marks = page.getByRole('button', { name: /^Mark \d+, / })
  await expect(marks.first()).toBeVisible({ timeout: 30_000 })
  const found = await marks.count()
  await marks.first().focus()
  await page.keyboard.press('Delete')
  await expect(marks).toHaveCount(found - 1)

  await launch()
  const discard = leaving(page)
  await discard.getByRole('button', { name: 'Keep editing' }).click()
  await expect(discard).toHaveCount(0)
  await expect(marks).toHaveCount(found - 1)
  await expect(page.getByText('Saved to two-sessions.shotbook.json')).toBeVisible()

  // a refused file does not open later, when the user leaves the photo
  await page.goBack()
  await readQuestion(page)
  await discard.getByRole('button', { name: 'Discard' }).click()
  await goTo(page, 'Sessions')
  await expect(page.getByText('Saved to two-sessions.shotbook.json')).toBeVisible()

  await launch()
  await acceptLosses(page)
  await expect(page.getByText('Saved to launched.shotbook.json')).toBeVisible()
})

test('a start deletes the hole model files of an older version, also when Photo is not opened', async ({ page }) => {
  await start(page)
  await page.evaluate(async () =>
    (await caches.open('shotbook-photo')).put('./assets/hole-model-old.onnx', new Response('old')),
  )
  await page.reload()
  await expect
    .poll(() =>
      page.evaluate(
        async () => (await (await caches.open('shotbook-photo')).match('./assets/hole-model-old.onnx')) === undefined,
      ),
    )
    .toBe(true)
})

test('the system bars follow the theme of the app', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await start(page)
  const colours = () =>
    page.locator('meta[name="theme-color"]').evaluateAll((all) => all.map((m) => m.getAttribute('content')))
  expect(await colours()).toEqual(['#ffffff', '#ffffff'])
  await goTo(page, 'Settings')
  await page
    .getByRole('main')
    .locator('label')
    .filter({ hasText: /^Dark$/ })
    .click()
  await expect.poll(colours).toEqual(['#242424', '#242424'])
  const header = await page.getByRole('banner').evaluate((e) => getComputedStyle(e).backgroundColor)
  expect(header).toBe('rgb(36, 36, 36)')
})

test('after a first visit without a photo the holes are found with the model without a connection', async ({
  page,
  context,
}) => {
  await start(page)
  await openOldFile(page, fixture)
  await controlled(page)
  await expect
    .poll(() => page.evaluate(async () => (await (await caches.open('shotbook-photo')).keys()).length), {
      timeout: 30_000,
    })
    .toBe(2)
  await page.waitForTimeout(1000)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  await expect(page.getByRole('button', { name: /^Mark \d+, / }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Simpler search used')).toHaveCount(0)
  await context.setOffline(false)
})

test('an update with a new hole model finds the holes with it at a first start without a connection', async ({
  page,
  context,
}) => {
  // the page leaves the model to the service worker, which this does not reach
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  await context.route('**/sw.js', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/const version = '\w+'/, "const version = 'older'")
    await route.fulfill({ response, body })
  })
  await start(page)
  await openOldFile(page, fixture)
  await controlled(page)
  await context.unroute('**/sw.js')
  await page.evaluate(async () => {
    if (!(await caches.has('shotbook-app-older'))) throw new Error('The older version is not installed.')
    await (await caches.open('shotbook-photo')).put('./assets/hole-model-old.onnx', new Response('old'))
    const updated = new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve))
    await (await navigator.serviceWorker.ready).update()
    await updated
  })
  await page.waitForTimeout(1000)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await newPhoto(page)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Choose photo' }).click()
  await (await chooser).setFiles(await facePhoto())
  await expect(page.getByRole('button', { name: /^Mark \d+, / }).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Simpler search used')).toHaveCount(0)
  await context.setOffline(false)
})

test('with a data saver on the hole model is not downloaded unasked', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }))
  await start(page)
  await controlled(page)
  await page.reload()
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(2000)
  expect(await page.evaluate(async () => (await (await caches.open('shotbook-photo')).keys()).length)).toBe(0)
})
