/** The live camera of the photo screen, on Chromium's made-up camera picture. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page, test } from '@playwright/test'
import { fixture, goTo, newPhoto, openOldFile, start } from './app.ts'

// the headless shell, the default, has no camera
test.use({ channel: 'chromium', launchOptions: { args: ['--use-fake-device-for-media-stream'] } })

const view = (page: Page) => page.getByRole('dialog', { name: 'Take photo' })
const note = (page: Page) => page.getByRole('dialog', { name: 'The camera' })
const takePhoto = (page: Page) => page.getByRole('button', { name: 'Take photo', exact: true })

/** Opens Photo in Group 1; the page keeps the tracks it was given in `window.tracks`. */
async function openPhoto(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = []
    Reflect.set(window, 'tracks', tracks)
    const devices = navigator.mediaDevices
    const open = devices.getUserMedia.bind(devices)
    devices.getUserMedia = async (constraints) => {
      const stream = await open(constraints)
      tracks.push(...stream.getTracks())
      return stream
    }
  })
  await start(page)
  await openOldFile(page, fixture)
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await page.getByRole('link', { name: 'Group 1' }).first().click()
  await newPhoto(page)
  await expect(page.getByRole('button', { name: 'Choose photo' })).toBeVisible()
}

/** The states of the tracks the page was given. */
const tracks = (page: Page) =>
  page.evaluate((): string[] => Reflect.get(window, 'tracks').map((t: MediaStreamTrack) => t.readyState))

/** From the button to the live picture, past the note. */
async function openCamera(page: Page): Promise<void> {
  await takePhoto(page).click()
  await note(page).getByRole('button', { name: 'Continue' }).click()
  await expect(view(page).getByRole('button', { name: 'Take the photo' })).toBeEnabled()
}

/** The controls and the picture on a small phone and on one held sideways. */
async function checkSizes(page: Page, shutter: Locator): Promise<void> {
  // on a small phone, also with large text, what stands beside the shutter covers none of it
  await page.setViewportSize({ width: 320, height: 640 })
  for (const fontSize of ['100%', '200%']) {
    await page.evaluate((size) => void (document.documentElement.style.fontSize = size), fontSize)
    const isFree = await shutter.evaluate((e) => {
      const { left, right, top, height } = e.getBoundingClientRect()
      return [left + 2, (left + right) / 2, right - 2].every(
        (x) => document.elementFromPoint(x, top + height / 2) === e,
      )
    })
    expect(isFree, `the shutter, text ${fontSize}`).toBe(true)
  }
  await page.evaluate(() => void (document.documentElement.style.fontSize = ''))
  // held sideways the picture has the height
  await page.setViewportSize({ width: 844, height: 390 })
  expect((await view(page).locator('.camera-view').boundingBox())?.height).toBeGreaterThan(320)
}

test.describe('on a phone', () => {
  test.beforeEach(({ page: _ }, info) => test.skip(info.project.name !== 'phone', 'phones and tablets only'))

  test('says once what the camera is for, and the picture goes into the photo search', async ({
    page,
    context,
  }, info) => {
    await context.grantPermissions(['camera'])
    await openPhoto(page)
    await takePhoto(page).click()
    await expect(note(page)).toContainText('the photo stays on this device')
    expect(await tracks(page)).toEqual([])
    await note(page).getByRole('button', { name: 'Continue' }).click()
    const shutter = view(page).getByRole('button', { name: 'Take the photo' })
    await expect(shutter).toBeEnabled()
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.waitForTimeout(300)
      await page.screenshot({ path: info.outputPath(`camera-${colorScheme}.png`) })
      const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
      expect(scan.violations.map((v) => v.id)).toEqual([])
    }
    // in the lower quarter, for the thumb
    expect((await shutter.boundingBox())?.y).toBeGreaterThan(844 * 0.75)
    await checkSizes(page, shutter)
    await page.setViewportSize({ width: 390, height: 844 })
    await view(page).getByRole('button', { name: 'Cancel' }).click()
    await expect.poll(() => tracks(page)).toEqual(['ended'])

    await takePhoto(page).click()
    await expect(shutter).toBeEnabled()
    await expect(note(page)).toHaveCount(0)
    await shutter.click()
    await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
    await expect(view(page)).toHaveCount(0)
    expect(await tracks(page)).toEqual(['ended', 'ended'])
  })

  test('takes the frame of the video where the browser has no ImageCapture', async ({ page, context }) => {
    await context.grantPermissions(['camera'])
    await page.addInitScript(() => Reflect.deleteProperty(window, 'ImageCapture'))
    await openPhoto(page)
    await openCamera(page)
    await view(page).getByRole('button', { name: 'Take the photo' }).click()
    await expect(page.getByRole('group', { name: /^Photo:/ })).toBeVisible({ timeout: 30_000 })
  })

  test('without permission the button opens the camera of the phone, and says why', async ({ page, context }) => {
    // any grant refuses what it does not name
    await context.grantPermissions(['geolocation'])
    await openPhoto(page)
    await takePhoto(page).click()
    await note(page).getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByText('The app may not use the camera. Take photo now opens')).toBeVisible()
    await expect(view(page)).toHaveCount(0)
    await expect(page.locator('input[capture="environment"]')).toBeAttached()
    const chooser = page.waitForEvent('filechooser')
    await takePhoto(page).click()
    await chooser
  })

  test('releases the camera when the screen is left and when the app goes to the background', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['camera'])
    await openPhoto(page)
    await openCamera(page)
    expect(await tracks(page)).toEqual(['live'])
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      Reflect.deleteProperty(document, 'hidden')
    })
    await expect(view(page)).toHaveCount(0)
    expect(await tracks(page)).toEqual(['ended'])

    await takePhoto(page).click()
    await expect(view(page).getByRole('button', { name: 'Take the photo' })).toBeEnabled()
    // Back closes the camera first, then leaves the group
    await page.goBack()
    await expect(view(page)).toHaveCount(0)
    await expect(takePhoto(page)).toBeVisible()
    await expect.poll(() => tracks(page)).toEqual(['ended', 'ended'])
    await page.goBack()
    await expect(page.getByRole('heading', { name: 'Groups' })).toBeVisible()
  })
})

test('with a mouse there is only Choose photo, also beside a camera', async ({ page, context }, info) => {
  test.skip(info.project.name !== 'desktop', 'the desktop')
  await context.grantPermissions(['camera'])
  await openPhoto(page)
  expect(
    await page.evaluate(async () => (await navigator.mediaDevices.enumerateDevices()).map((d) => d.kind)),
  ).toContain('videoinput')
  await expect(page.getByText('or drop it here')).toBeVisible()
  await expect(takePhoto(page)).toHaveCount(0)
})

test('on the start, over the list and in a group a phone has both buttons, 44 px high', async ({
  page,
  context,
}, info) => {
  test.skip(info.project.name !== 'phone', 'phones and tablets only')
  await context.grantPermissions(['camera'])
  await start(page)
  const both = async (name: string) => {
    for (const button of [takePhoto(page), page.getByRole('button', { name: 'Choose photo' })]) {
      await expect(button).toBeInViewport({ ratio: 1 })
      expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    }
    await page.screenshot({ path: info.outputPath(`${name}.png`) })
  }
  await both('start')
  await openPhoto(page)
  await both('group')
  await page.keyboard.press('Escape')
  await goTo(page, 'Sessions')
  await both('list')
  await page.getByRole('link', { name: /14 November 2026/ }).click()
  await both('session')
})
