// Takes public/screenshots/preview.png, the picture a shared link to the app shows (index.html): the example target in
// the running preview, beside the name. Usage: node scripts/preview.ts http://localhost:4173/
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { start } from '../e2e/app.ts'

const [, , baseURL = ''] = process.argv
if (!baseURL) throw new Error('Give the URL of the running preview.')
const folder = resolve(import.meta.dirname, '..', 'public')

const browser = await chromium.launch()
const phone = await browser.newPage({
  baseURL,
  colorScheme: 'light',
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
await start(phone)
await phone.getByRole('button', { name: 'Try it with an example target' }).click()
await phone.getByRole('button', { name: /^Mark 10, / }).waitFor()
await phone.waitForTimeout(500)
const screen = (await phone.screenshot()).toString('base64')

const card = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await card.setContent(`
  <style>
    body { margin: 0; height: 630px; display: flex; overflow: hidden; background: #fff; color: #000; font: 400 38px/1.35 system-ui, sans-serif }
    main { flex: 1; display: flex; flex-direction: column; justify-content: center; padding-left: 80px }
    svg { width: 150px; height: 150px }
    h1 { margin: 24px 0 0; font-size: 104px; line-height: 1; letter-spacing: -0.02em }
    h1 small { display: block; margin-top: 14px; font-size: 44px; font-weight: 400; letter-spacing: 0 }
    p { margin: 40px 0 0; color: #495057 }
    img { width: 372px; height: 805px; margin: 28px 90px 0 0; border: 2px solid #adb5bd; border-radius: 28px }
  </style>
  <main>
    ${readFileSync(join(folder, 'brand', 'shotbook-icon.svg'), 'utf8')}
    <h1>Shotbook <small>by RangeFoundry</small></h1>
    <p>Photograph your target,<br>check the marks,<br>get rings and group size.</p>
  </main>
  <img src="data:image/png;base64,${screen}" alt="">`)
await card.locator('img').evaluate((img: HTMLImageElement) => img.decode())
await sharp(await card.screenshot())
  .png({ palette: true, quality: 90 })
  .toFile(join(folder, 'screenshots', 'preview.png'))
await browser.close()
