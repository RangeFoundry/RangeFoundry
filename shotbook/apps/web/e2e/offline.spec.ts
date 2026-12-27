import { expect, test } from '@playwright/test'
import { fileAction, fillPlace, fixture, goTo, openFile, openOldFile, start, startSession } from './app.ts'

test('opens offline once loaded: the app, its sessions and the catalogue', async ({ page, context }) => {
  await start(page)
  // the service worker has precached the app and taken over this page
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve))
  })
  await openOldFile(page, fixture)
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  // autosave runs 300 ms after a change
  await page.waitForTimeout(1000)

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: /14 November 2026/ })).toBeVisible()
  // the question before a file is opened is a part of its own
  await openFile(page, fixture)
  await page.getByRole('dialog', { name: 'Replace the sessions on this device?' }).getByLabel('Close').click()
  await goTo(page, 'Library')
  await page.getByRole('tab', { name: 'Target faces' }).click()
  await page.getByRole('textbox', { name: 'Search target faces' }).fill('50m rifle')
  await expect(page.getByRole('link', { name: '50m Rifle Target' })).toBeVisible()
  await context.setOffline(false)
})

test('works offline right after the first visit: a first session, another language, a file', async ({
  page,
  context,
}) => {
  await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  // nothing but the empty first screen was open: every other part comes from the service worker
  await startSession(page)
  await fillPlace(page, 'North range')
  await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
  await goTo(page, 'Settings')
  await page.getByRole('combobox', { name: 'Language' }).click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.getByRole('heading', { name: 'Einstellungen', level: 1 })).toBeVisible()
  await page.goto('./#/sessions')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sitzungen', level: 1 })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link')).toHaveCount(1)
  const download = page.waitForEvent('download')
  await fileAction(page, 'Datei speichern', 'Aktionen: Sitzungen')
  expect((await download).suggestedFilename()).toMatch(/\.shotbook\.json$/)
})

test('a first visit that loses the connection says that nothing is kept, before anything is typed', async ({
  page,
}) => {
  await page.route('**/assets/file-*.js', (route) => route.abort())
  await start(page)
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByRole('banner')).toContainText('Not saved')
  await page.unroute('**/assets/file-*.js')
  await page.getByRole('alert').getByRole('button', { name: 'Reload' }).click()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await startSession(page)
  await expect(page.getByRole('button', { name: /^Saved/ })).toBeVisible()
})

test('a start that runs a new version says so once', async ({ page }) => {
  await start(page)
  await page.evaluate(async () => {
    const { active } = await navigator.serviceWorker.ready
    // until then it may write its own list over the one below
    if (active && active.state !== 'activated')
      await new Promise((resolve) => active.addEventListener('statechange', resolve, { once: true }))
    // a copy of an older version, as the worker finds it when it takes over: the next start is the first of a new one
    await caches.open('shotbook-app-older')
    const own = (await caches.keys()).find((k) => k.startsWith('shotbook-app-') && k !== 'shotbook-app-older') ?? ''
    await (await caches.open(own)).put('./older-copies', Response.json(['shotbook-app-older']))
  })
  await page.reload()
  const notice = page.getByRole('status').filter({ hasText: 'Shotbook was updated to a new version.' })
  await expect(notice).toBeVisible()
  await notice.getByRole('button', { name: 'Close' }).click()
  await expect(notice).toBeHidden()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Sessions', level: 1 })).toBeVisible()
  await expect(notice).toHaveCount(0)
  expect(
    await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('shotbook-app-'))),
  ).toHaveLength(1)
})
