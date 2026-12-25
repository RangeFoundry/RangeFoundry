import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { isLanguage, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import { doubleText, goTo, sideways, start } from './app.ts'

test('the support link opens a new tab, asks for nothing before, and leaves the app alone offline', async ({
  page,
  context,
}) => {
  const asked: string[] = []
  await context.route('https://github.com/**', (route) => {
    asked.push(route.request().url())
    return route.fulfill({ contentType: 'text/html', body: 'support' })
  })
  await start(page)
  await goTo(page, 'Settings')
  const link = page.getByRole('link', { name: 'Support this project opens in a new tab', exact: true })
  await expect(link).toBeVisible()
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44)
  await link.hover()
  expect(asked).toEqual([])
  const opened = context.waitForEvent('page')
  await link.click()
  await (await opened).waitForURL('https://github.com/sponsors/eikelandin')
  await (await opened).close()
  await context.setOffline(true)
  await link.click()
  await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
  await expect(page).toHaveURL(/#\/settings$/)
  await context.setOffline(false)
})

const mark = (page: Page, name: string) => page.getByRole('radio', { name, exact: true })
const press = (page: Page, name: string) =>
  page.getByRole('radiogroup', { name: 'Unit preset' }).getByText(name, { exact: true }).click()
const field = (page: Page, name: string) => page.getByRole('combobox', { name })
async function set(page: Page, name: string, unit: string) {
  await field(page, name).click()
  await page.getByRole('option', { name: unit, exact: true }).click()
}

test('own units are marked, and come back after a preset and a reload', async ({ page }) => {
  await page.goto('./#/settings')
  await expect(mark(page, 'Metric')).toBeChecked()
  await set(page, 'Distance', 'yd')
  await expect(mark(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Velocity')).toHaveValue('m/s')
  await press(page, 'US')
  await expect(field(page, 'Velocity')).toHaveValue('ft/s')
  await page.reload()
  await expect(mark(page, 'US')).toBeChecked()
  await press(page, 'Custom')
  await expect(field(page, 'Distance')).toHaveValue('yd')
  await expect(field(page, 'Velocity')).toHaveValue('m/s')

  // a change on a preset takes the place of the mix kept, says so, and can be taken back
  await press(page, 'US')
  await set(page, 'Angle', 'mrad')
  await expect(mark(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Velocity')).toHaveValue('ft/s')
  await expect(page.getByText('This replaced your own units from before.')).toBeVisible()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    // the colours of the control fade
    await page.waitForTimeout(300)
    const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(scan.violations.map((v) => v.id)).toEqual([])
  }
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(mark(page, 'US')).toBeChecked()
  // the button is gone: the keys go on from the choice
  await expect(mark(page, 'US')).toBeFocused()
  await press(page, 'Custom')
  await expect(field(page, 'Distance')).toHaveValue('yd')
  await expect(field(page, 'Angle')).toHaveValue('mrad')
})

test('a change after a mix without a unit of its own replaces nothing', async ({ page }) => {
  await page.goto('./#/settings')
  await press(page, 'Custom')
  await press(page, 'US')
  await set(page, 'Velocity', 'm/s')
  await expect(mark(page, 'Custom')).toBeChecked()
  await expect(page.getByText('This replaced your own units from before.')).toHaveCount(0)
})

for (const heard of [true, false])
  test(`a second tab keeps the mix of the first, ${heard ? 'and shows it' : 'also before it hears of it'}`, async ({
    page,
    context,
  }) => {
    const second = await context.newPage()
    if (!heard)
      await second.addInitScript(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true))
    await page.goto('./#/settings')
    await second.goto('./#/settings')
    await expect(mark(second, 'Metric')).toBeChecked()
    await set(page, 'Distance', 'yd')
    await expect(mark(second, heard ? 'Custom' : 'Metric')).toBeChecked()
    await press(second, 'US')
    await expect(mark(second, 'US')).toBeChecked()
    await second.reload()
    await press(second, 'Custom')
    await expect(field(second, 'Distance')).toHaveValue('yd')
    await expect(field(second, 'Velocity')).toHaveValue('m/s')
  })

test('Undo does not take back what another tab chose since', async ({ page, context }) => {
  await page.goto('./#/settings')
  await set(page, 'Distance', 'yd')
  await press(page, 'US')
  await set(page, 'Angle', 'mrad')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeVisible()
  const second = await context.newPage()
  await second.goto('./#/settings')
  await set(second, 'Temperature', '°C')
  await expect(field(page, 'Temperature')).toHaveValue('°C')
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toHaveCount(0)
})

test('units set apart by the version before are the own ones', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('shotbook.units', JSON.stringify({ preset: 'us', overrides: { range: 'm' } })),
  )
  await page.goto('./#/settings')
  await expect(mark(page, 'Custom')).toBeChecked()
  await expect(field(page, 'Distance')).toHaveValue('m')
  await expect(field(page, 'Velocity')).toHaveValue('ft/s')
})

test('the choice of units fits the smallest phone in every language', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const language of Object.keys(languageNames).filter(isLanguage)) {
    await page.goto('./#/settings')
    await page.evaluate((l) => localStorage.setItem('shotbook.language', l), language)
    await page.reload()
    const t = await loadTranslate(language)
    const group = page.getByRole('radiogroup', { name: t('settings.preset') })
    await expect(group).toBeVisible()
    // no name is cut, and the control ends inside its card
    const cut = await group.evaluate((e) => {
      const card = e.parentElement?.getBoundingClientRect().right ?? 0
      const labels = [...e.querySelectorAll('label, label *')]
      return (
        e.getBoundingClientRect().right > card - 8 ||
        labels.some((l) => l.scrollWidth > l.clientWidth + 1 && l.clientWidth > 0)
      )
    })
    expect(cut, language).toBe(false)
  }
})

for (const language of ['en', 'de', 'pl'])
  test(`at twice the text size a small phone does not scroll sideways: ${language}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.addInitScript((lng) => localStorage.setItem('shotbook.language', lng), language)
    await page.goto('./#/settings')
    await doubleText(page)
    await expect(page.getByRole('radiogroup').first()).toBeVisible()
    expect(await sideways(page)).toBeLessThanOrEqual(0)
    for (const choice of await page.getByRole('radiogroup').all()) {
      const box = await choice.boundingBox()
      expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(320)
    }
  })
