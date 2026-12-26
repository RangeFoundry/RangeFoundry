/** The header and the places: the save status and its popover, the theme, and room for every place in every language. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import { doubleText, fillPlace, goTo, offerInstall, openDetails, start, startSession } from './app.ts'

const header = (page: Page) => page.getByRole('banner')
const scheme = (page: Page) => page.locator('html').getAttribute('data-mantine-color-scheme')

async function expectAxe(page: Page): Promise<void> {
  // let the popover fade in
  await page.waitForTimeout(300)
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

test('the save status says where the sessions are and when they were saved, and saves a file', async ({
  page,
}, info) => {
  await start(page)
  const status = header(page).getByRole('button', { name: 'Saved on this device' })
  const more = page.getByRole('dialog')
  // without a session nothing was saved
  await expect(header(page).getByText(/saved|saving/i)).toHaveCount(0)

  await startSession(page)
  await expect(page.getByRole('heading', { name: 'Groups' })).toBeVisible()
  await status.click()
  await expect(more).toContainText('in this browser. There is no account, and your sessions are not uploaded.')
  await expect(more).toContainText(/Last saved here: .*\d:\d\d/)
  await expect(more).toContainText('Not backed up since you opened the app.')
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expectAxe(page)
    await page.screenshot({ path: info.outputPath(`save-status-${info.project.name}-${colorScheme}.png`) })
  }
  const download = page.waitForEvent('download')
  await more.getByRole('button', { name: 'Save to a file' }).click()
  await download
  // nobody tells the app whether the file arrives
  await expect(more).toContainText('Download started')
  await expect(more).toContainText('the app cannot see your downloads')
  await expect(more).not.toContainText('Not backed up')
  await expect(more).not.toContainText('only')
  await page.keyboard.press('Escape')
  await expect(header(page).getByRole('button', { name: 'Download started' })).toBeFocused()
  await expect(more).toHaveCount(0)

  await fillPlace(page, 'North range')
  await expect(status).toBeVisible()

  // the time of the last save outlives the visit
  await page.reload()
  await status.click()
  await expect(more).toContainText(/Last saved here: .*\d:\d\d/)
})

test('the theme chosen in the header holds after a reload and in Settings; System follows the device', async ({
  page,
}, info) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await start(page)
  const phone = info.project.name === 'phone'
  const step = header(page).getByRole('button', { name: /^Theme: / })
  const three = header(page).getByRole('radiogroup', { name: 'Theme' })
  if (phone) {
    // one tap a step; each says the new theme
    await expect(step).toHaveAccessibleName('Theme: System')
    await expect(three).toBeHidden()
    await step.click()
    await expect(step).toHaveAccessibleName('Theme: Light')
    await step.click()
    await expect(header(page).getByRole('status').filter({ hasText: 'Dark' })).toHaveCount(1)
  } else {
    await expect(step).toBeHidden()
    await expect(three.getByRole('radio', { name: 'System' })).toBeChecked()
    await three.locator('label').filter({ hasText: 'Dark' }).hover()
    await expect(page.getByRole('tooltip')).toHaveText('Dark')
    for (const part of await three.locator('label').all()) {
      const box = await part.boundingBox()
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(44)
    }
    await three.locator('label').filter({ hasText: 'Light' }).click()
    await expect(three.getByRole('radio', { name: 'Light' })).toBeChecked()
    await page.keyboard.press('ArrowRight')
    await expect(three.getByRole('radio', { name: 'Dark' })).toBeChecked()
  }
  expect(await scheme(page)).toBe('dark')
  await expectAxe(page)
  await page.screenshot({ path: info.outputPath(`theme-${info.project.name}.png`) })
  await page.reload()
  await expect(header(page)).toBeVisible()
  expect(await scheme(page)).toBe('dark')
  await goTo(page, 'Settings')
  await expect(page.getByRole('main').getByRole('radio', { name: 'Dark' })).toBeChecked()

  await (phone ? step : three.locator('label').filter({ hasText: 'System' })).click()
  expect(await scheme(page)).toBe('light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(() => scheme(page)).toBe('dark')
})

test('the chosen theme is there before the app runs', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => localStorage.setItem('mantine-color-scheme-value', 'dark'))
  await page.route('**/*.js', (route) => route.abort())
  await page.goto('./')
  expect(await scheme(page)).toBe('dark')
})

/** A save does not end while `window.hang` is true. */
async function holdSaves(page: Page) {
  await page.addInitScript(() => {
    const put = Reflect.get(IDBObjectStore.prototype, 'put')
    IDBObjectStore.prototype.put = function (...args) {
      // a transaction stays open while it has requests
      const hold = () => {
        if (Reflect.get(window, 'hang')) this.get('current').addEventListener('success', hold)
      }
      hold()
      return Reflect.apply(put, this, args)
    }
  })
}

test('a save that hangs shows as Saving, never as saved', async ({ page }) => {
  await holdSaves(page)
  await start(page)
  await startSession(page)
  const saved = header(page).getByRole('button', { name: 'Saved on this device' })
  const saving = header(page).getByRole('button', { name: 'Saving…' })
  await expect(saved).toBeVisible()
  await page.evaluate(() => Reflect.set(window, 'hang', true))
  await fillPlace(page, 'North range')
  // before the warning, which comes after 2.5 s
  await expect(saving).toBeVisible({ timeout: 2000 })
  await expect(saved).toHaveCount(0)
  await page.evaluate(() => Reflect.set(window, 'hang', false))
  await expect(saved).toBeVisible()
  await expect(saving).toHaveCount(0)

  // the slow save is over: fast ones while typing change nothing, and a screen reader heard of none
  await header(page).evaluate((banner) => {
    const seen: string[] = []
    Reflect.set(window, 'seen', seen)
    new MutationObserver(() => seen.push(banner.textContent ?? '')).observe(banner, {
      subtree: true,
      childList: true,
      characterData: true,
    })
  })
  await openDetails(page, 'note')
  await page
    .getByRole('textbox', { name: 'Session note', exact: true })
    .pressSequentially('left wind, then calm', { delay: 100 })
  expect(await page.evaluate(() => Reflect.get(window, 'seen'))).toEqual([])
  await expect(page.locator('[data-save-announcer]')).toHaveText('')
})

test('a new session shows as saved only once it is, and the page asks before it is left until then', async ({
  page,
}) => {
  await holdSaves(page)
  await start(page)
  await header(page).evaluate((banner) => {
    const seen: string[] = []
    Object.assign(window, { hang: true, seen })
    new MutationObserver(() => seen.push(banner.textContent ?? '')).observe(banner, { subtree: true, childList: true })
  })
  await startSession(page)
  await expect(header(page).getByRole('button', { name: 'Saving…' })).toBeVisible()
  expect((await page.evaluate<string[]>(() => Reflect.get(window, 'seen'))).join()).not.toContain('Saved')
  const asked = page.waitForEvent('dialog')
  const leaving = page.evaluate(() => location.reload())
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
  await leaving
  await page.evaluate(() => Reflect.set(window, 'hang', false))
  await expect(header(page).getByRole('button', { name: 'Saved on this device' })).toBeVisible()
  // nothing is asked now, and the session is there
  await page.reload()
  await expect(header(page).getByRole('button', { name: 'Saved on this device' })).toBeVisible()
})

test('with the storage refused, a download shows as such, and that the browser keeps nothing', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('refused', 'SecurityError')
    }
  })
  await start(page)
  await startSession(page)
  const spoken = page.locator('[data-save-announcer]')
  await expect(spoken).toHaveText('Not saved')
  await header(page).getByRole('button', { name: 'Save to a file' }).click()
  const started = header(page).getByRole('button', { name: 'Download started' })
  await expect(started).toBeVisible()
  await expect(spoken).toHaveText('Download started')
  // longer than a save may take before it shows
  await page.waitForTimeout(600)
  await started.click()
  await expect(page.getByRole('dialog')).toContainText('This browser keeps no data for this page')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await fillPlace(page, 'North range')
  await expect(header(page).getByText('Not saved')).toBeVisible()
})

test('while the stored sessions are being read, the header claims no save', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () =>
      Object.create(IDBOpenDBRequest.prototype, { addEventListener: { value: () => undefined } })
  })
  await page.goto('./')
  await expect(page.getByLabel('Loading')).toBeVisible()
  await page.waitForTimeout(600)
  await expect(header(page).getByText(/saved|saving/i)).toHaveCount(0)
})

test('every place and the save status have room in every language, also at 320 px', async ({ page }, info) => {
  // its button takes room too
  await offerInstall(page)
  await start(page)
  await startSession(page)
  const status = header(page).getByRole('button').first()
  await expect(status).toHaveText(/^Saved on this device/)
  for (const language of Object.keys(languageNames).filter(isLanguage)) {
    const t = await loadTranslate(language)
    await page.evaluate((l) => localStorage.setItem('shotbook.language', l), language)
    await page.reload()
    // 640: a phone held sideways, which has them in the header
    for (const width of info.project.name === 'phone' ? [390, 360, 320, 640] : [768, 1024, 1280]) {
      await page.setViewportSize({ width, height: width === 640 ? 360 : 844 })
      await expect(header(page).getByRole('navigation')).toHaveCount(width === 640 ? 1 : 0)
      const nav = page.getByRole('navigation').filter({ visible: true })
      const links = nav.getByRole('link')
      await expect(links).toHaveCount(5)
      // the inside of the bar, or of the rail up to its line
      const inside = await nav.evaluate((e) => {
        const { left } = e.getBoundingClientRect()
        return { left: left + e.clientLeft, right: left + e.clientLeft + e.clientWidth }
      })
      const boxes = await links.evaluateAll((all) =>
        all.map((a) => {
          const { left, right, top, bottom, width: w } = a.getBoundingClientRect()
          return { left, right, top, bottom, cut: a.scrollWidth > Math.ceil(w) }
        }),
      )
      const apart = boxes.every((b, i) => {
        const next = boxes[i + 1]
        return (
          !b.cut &&
          b.left >= inside.left &&
          // clientWidth has whole px
          b.right < inside.right + 1 &&
          (!next || (info.project.name === 'phone' ? next.top === b.top && next.left >= b.right : next.top >= b.bottom))
        )
      })
      if (language === 'de' || language === 'pl')
        await page.screenshot({ path: info.outputPath(`places-${language}-${width}.png`) })
      expect.soft(apart, `${language} at ${width} px: ${JSON.stringify({ inside, boxes })}`).toBe(true)
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect.soft(wide, `${language} at ${width} px`).toBeLessThanOrEqual(0)
      await expect.soft(status, `${language} at ${width} px`).toContainText(t('save.saved'), { useInnerText: true })
      expect
        .soft(
          await status.locator('.mantine-Button-label > *').evaluate((e) => e.scrollWidth - e.clientWidth),
          `the save status in ${language} at ${width} px`,
        )
        .toBeLessThanOrEqual(0)
    }
  }
})

test('at 200 % text size the save status has room beside the places of a phone held sideways', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'phone', 'a phone')
  await page.setViewportSize({ width: 640, height: 360 })
  // its button takes room too
  await offerInstall(page)
  await start(page)
  await startSession(page)
  await doubleText(page)
  for (const language of Object.keys(languageNames).filter(isLanguage)) {
    const t = await loadTranslate(language)
    await page.evaluate((l) => localStorage.setItem('shotbook.language', l), language)
    await page.reload()
    const words = header(page).locator('.mantine-Button-label > *').first()
    await expect(words).toContainText(t('save.saved'), { useInnerText: true })
    expect.soft(await words.evaluate((e) => e.scrollWidth - e.clientWidth), language).toBeLessThanOrEqual(0)
    const right = await header(page).evaluate((e) =>
      Math.max(
        ...[...e.querySelectorAll('*')].filter((x) => x.checkVisibility()).map((x) => x.getBoundingClientRect().right),
      ),
    )
    expect.soft(right, language).toBeLessThanOrEqual(640)
  }
  await page.screenshot({ path: info.outputPath('sideways-200.png') })
})

test('the warning that nothing is stored has room on a phone in every language', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'the phone has the least room')
  await page.addInitScript(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
  })
  await start(page)
  for (const language of Object.keys(languageNames).filter(isLanguage)) {
    const t = await loadTranslate(language)
    await page.evaluate((l) => localStorage.setItem('shotbook.language', l), language)
    await page.goto('./#/sessions')
    await page.reload()
    await page.getByRole('button', { name: t('sessions.withoutPhoto') }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await page.screenshot({
      path: info.outputPath(`not-saved-${language}.png`),
      clip: { x: 0, y: 0, width: 390, height: 52 },
    })
    const cut = await header(page)
      .locator('*')
      .evaluateAll((all) =>
        all
          .filter((e) => e.checkVisibility() && e.textContent?.trim())
          .filter(
            (e) =>
              (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') ||
              e.getBoundingClientRect().right > innerWidth,
          )
          .map((e) => `${e.className} ${e.scrollWidth} in ${e.clientWidth}`),
      )
    expect.soft(cut, language).toEqual([])
  }
})
