/** The guides: two of them followed step by step in the app, and all of them without a network. */
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { guideIds, guides } from '@rangefoundry/shotbook-guides'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { closeDetails, closeSetup, openSetup, openValues, openVelocities, sideways, start } from './app.ts'
import { addMarked, deleteMarks, marks, searched, tap } from './photo-screen.ts'
import { drawnHoles, facePhoto, onPhoto } from './photos.ts'

/** Reads the guide `title` and goes to the sessions. `named` gives back a button's name only when the guide has it; `press` also wants the sign of a button that shows no words. */
async function follow(page: Page, title: string) {
  const places = page.getByRole('navigation', { name: 'Places' }).filter({ visible: true })
  await places.getByRole('link', { name: 'Guide' }).click()
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { name: title, level: 1 })).toBeFocused()
  const words = await page.getByRole('main').locator('b[lang]').allInnerTexts()
  const signs = await page.getByRole('main').locator('b:not([lang])').allInnerTexts()
  await places.getByRole('link', { name: 'Sessions' }).click()
  const named = (name: string) => {
    expect(words).toContain(name.replace(/\d+/, '5'))
    return name
  }
  const press = async (name: string) => {
    const button = page.getByRole('button', { name: named(name) })
    if (!(await button.textContent())?.trim()) expect(signs).toContain('+')
    await button.click()
  }
  return { named, press }
}

test('the first guide leads from the empty app to a group size', async ({ page }) => {
  await start(page)
  const { named, press } = await follow(page, 'Your first session: from paper to group size')
  const chooser = page.waitForEvent('filechooser')
  await press('Choose photo')
  await (await chooser).setFiles(await facePhoto())
  await searched(page)
  // as if the search had missed them all
  await deleteMarks(page)
  for (const [i, hole] of drawnHoles.entries()) {
    await tap(page, onPhoto(hole))
    await expect(marks(page)).toHaveCount(i + 1)
  }
  await openSetup(page)
  const face = page.getByRole('group', { name: 'Setup' }).getByRole('button', { name: /^Target face/ })
  await expect(face).toContainText('50m Rifle Target')
  await closeSetup(page)
  await addMarked(page, page.getByRole('button', { name: named('Save 6 shots') }))
  await expect(page.getByRole('heading', { name: 'Group 1', level: 1 })).toBeVisible()
  const strip = page.getByRole('region', { name: 'Pinned statistics' })
  const size = strip.getByText(/mm$/).first()
  await expect(strip.getByText(named('Extreme spread'))).toBeVisible()
  // the yes to the target face counts for the group too
  await expect(page.getByText(/^No score: the target face is not set yet/)).toHaveCount(0)
  // the two holes farthest apart are 51.9 mm from each other
  expect(Math.abs(Number.parseFloat((await size.textContent()) ?? '') - 51.9)).toBeLessThan(2)
})

test('the guide to velocities leads from a pasted column to mean and SD', async ({ page }) => {
  await start(page)
  const { named, press } = await follow(page, 'Bring in velocities from your chronograph')
  await press('Start without a photo')
  named('Velocities')
  await openVelocities(page)
  await press('Import')
  const sheet = page.getByRole('dialog', { name: 'Import velocities' })
  await expect(sheet.getByRole('button', { name: named('Open CSV file') })).toBeVisible()
  await sheet.getByRole('textbox', { name: named('Or paste here') }).fill('812\n815\n809\n818\n811')
  await expect(sheet.getByRole('checkbox', { checked: true })).toHaveCount(5)
  await sheet
    .getByRole('radiogroup', { name: named('Unit') })
    .getByRole('radio', { name: 'm/s', exact: true })
    .check()
  await expect(sheet.getByText('813.0 m/s')).toBeVisible()
  await sheet.getByRole('button', { name: named('Add 5'), exact: true }).click()
  await expect(sheet).toBeHidden()
  await closeDetails(page)
  named('Shots and all values')
  const statistics = await openValues(page)
  await expect(statistics.getByText('813 m/s')).toBeVisible()
  await expect(statistics.getByText('3.5 m/s')).toBeVisible()
})

for (const language of ['en', 'de', 'pl'] as const)
  test.describe(language, () => {
    test.use({ locale: language })
    test('every guide opens without a network, one after the other', async ({ page, context }) => {
      const t = await loadTranslate(language)
      await page.goto('./')
      await page.evaluate(() => navigator.serviceWorker.ready)
      await context.setOffline(true)
      await page
        .getByRole('navigation', { name: t('nav.places') })
        .filter({ visible: true })
        .getByRole('link', { name: t('nav.guide') })
        .click()
      await expect(page.getByRole('heading', { name: t('guide.title'), level: 1 })).toBeFocused()
      await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(guideIds.length - 1)
      const height = page.viewportSize()?.height ?? 800
      await page.setViewportSize({ width: 320, height })
      const scan = async (what: string) => {
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
          .analyze()
        expect(violations.map((v) => `${what}: ${v.id}`)).toEqual([])
      }
      expect(await sideways(page)).toBeLessThanOrEqual(0)
      await scan('list')
      for (const id of guideIds) {
        // from the list to the first, then by the link to the next one
        await page.getByRole('link', { name: t(`guide.title.${id}`) }).click()
        await expect(page.getByRole('heading', { name: t(`guide.title.${id}`), level: 1 })).toBeFocused()
        await expect(page.getByRole('main').getByRole('list').first().getByRole('listitem').first()).toBeVisible()
        // in the language of the app, not the English one
        await expect(page.getByRole('main').getByText(guides[language].labels.trouble)).toBeVisible()
        expect(await sideways(page)).toBeLessThanOrEqual(0)
        await scan(id)
        // paper has the answers to closed problems too
        const answer = page.locator('details > :not(summary)').last()
        await expect(answer).toBeHidden()
        await page.emulateMedia({ media: 'print' })
        await expect(answer).toBeVisible()
        await page.emulateMedia({ media: null })
      }
      await page.getByRole('button', { name: t('back'), exact: true }).press('Enter')
      await expect(page.getByRole('heading', { name: t('guide.title.score'), level: 1 })).toBeFocused()
    })
  })

test('links to the help page there was before open the guide with that part', async ({ page }) => {
  for (const [hash, title] of [
    ['photo', 'Photograph a target and check the marks'],
    ['scoring', 'Score a target'],
    ['files', 'Keep your data'],
  ] as const) {
    await page.goto('./')
    await page.goto(`./#/guide#${hash}`)
    await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible()
  }
  await page.goto('./#/guide/unknown')
  await expect(page.getByText('This guide does not exist.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Guides, step by step', level: 1 })).toBeVisible()
})
