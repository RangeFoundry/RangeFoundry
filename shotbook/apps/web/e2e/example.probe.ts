/**
 * A probe: shows what the app does in a case, without a judgement. Copy it to `<name>.probe.ts`, put your case in, and
 * get one case to work before you add others. `PROBE=1 pnpm run e2e <name> --project phone` runs it.
 */
import { writeFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { fileAction, withoutPickers } from './app.ts'
import { searching } from './photo-screen.ts'
import { facePhoto } from './photos.ts'

// no wait goes on for longer; the search of a photo has its own limit below
test.use({ actionTimeout: 10_000, navigationTimeout: 20_000 })
test.setTimeout(120_000)

/** One session with one group, which waits for its photo. */
const group = { id: 'g', name: '1', faceId: 'issf-50m-rifle', distance: 50, aim: { x: 0, y: 0 }, shots: [] }
const file = { format: 'shotbook', version: 5, sessions: [{ id: 's', date: '2026-11-14', groups: [group] }] }

// a test for each case: a second file on the same page would ask whether to replace the first
for (const language of ['en', 'de'] as const)
  test.describe(`in ${language}`, () => {
    test.use({ locale: language })

    test('a drawn photo is searched', async ({ page }, info) => {
      // most helpers know the English names only: take names from `t`, and look into a helper before you use it
      const t = await loadTranslate(language)
      const picture = (name: string) => page.screenshot({ path: info.outputPath(`${name}.png`), fullPage: true })

      const path = info.outputPath('case.shotbook.json')
      writeFileSync(path, JSON.stringify(file))
      await withoutPickers(page)
      await page.goto('./')
      const book = page.waitForEvent('filechooser')
      await fileAction(page, t('file.open'), t('session.actions', { session: t('nav.sessions') }))
      await (await book).setFiles(path)
      await expect(page.getByRole('link', { name: /2026/ })).toBeVisible()

      await page.goto('./#/sessions/s/groups/g')
      const chooser = page.waitForEvent('filechooser')
      await page.getByRole('button', { name: t('photo.choose') }).click()
      await (await chooser).setFiles(await facePhoto())
      await expect(page.getByRole('group', { name: t('photo.check') })).toBeVisible({ timeout: 30_000 })
      await expect(searching(page, t('photo.searching'))).toBeHidden({ timeout: 90_000 })
      await picture('searched')

      // your case from here on
      console.log(`${language}: ${await page.locator('svg [data-mark]').count()} marks, pictures in ${info.outputDir}`)
    })
  })
