// Takes the screenshots of the manifest (public/screenshots) from the running preview, with invented sessions and a
// drawn target: no real photo. Usage: node scripts/screenshots.ts http://localhost:4173/
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { chromium, type Page } from '@playwright/test'
import sharp from 'sharp'
import { goTo, openFile, pick, start } from '../e2e/app.ts'
import { facePhoto } from '../e2e/photos.ts'

const [, , baseURL = ''] = process.argv
if (!baseURL) throw new Error('Give the URL of the running preview.')
const folder = resolve(import.meta.dirname, '..', 'public', 'screenshots')

/** 10 shots around the centre, as many near and far as in normal scatter. */
const scatter = (spread: number, turn: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const radius = spread * Math.sqrt(-2 * Math.log((i + 0.5) / 10))
    return { x: radius * Math.cos(turn + i * 2.4), y: radius * Math.sin(turn + i * 2.4) }
  })
const group = (n: number, spread: number) => ({
  id: `g${n}`,
  name: `Group ${n}`,
  faceId: 'issf-50m-rifle',
  cartridgeId: '22-long-rifle',
  disciplineId: 'issf-50m-rifle-prone',
  distance: 50,
  aim: { x: 0, y: 0 },
  shots: scatter(spread, n),
  velocities: scatter(3, n).map(({ x }) => ({ velocity: 325 + x })),
})
const session = (id: string, date: string, place: string, spreads: number[]) => ({
  id,
  date,
  place,
  groups: spreads.map((spread, i) => group(i + 1, spread)),
})
const sessions = [
  session('s1', '2026-05-16', 'Club range', [0.005, 0.014, 0.008]),
  session('s2', '2026-05-09', 'Club range', [0.009, 0.007]),
  session('s3', '2026-04-25', 'Indoor range', [0.008]),
]
const temporary = mkdtempSync(join(tmpdir(), 'shotbook-'))
const file = join(temporary, 'example.shotbook.json')
writeFileSync(file, JSON.stringify({ format: 'shotbook', version: 5, sessions }))

const browser = await chromium.launch()

async function open(options: Parameters<typeof browser.newContext>[0]): Promise<Page> {
  const context = await browser.newContext({ ...options, baseURL, colorScheme: 'light' })
  const page = await context.newPage()
  await start(page)
  await openFile(page, file)
  await page.getByRole('link', { name: /16 May 2026/ }).click()
  return page
}

/** Saves the screen with a palette, which keeps the files small. */
async function shot(page: Page, name: string): Promise<void> {
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(500)
  await sharp(await page.screenshot())
    .png({ palette: true, quality: 80 })
    .toFile(join(folder, `${name}.png`))
}

const phone = await open({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
})
await phone.getByRole('link', { name: 'Group 1' }).first().click()
await shot(phone, 'phone-shots')
await goTo(phone, 'Compare')
await pick(phone, 'Groups', [/^16 May/, /Group 1/], [/^16 May/, /Group 2/])
await shot(phone, 'phone-compare')
await goTo(phone, 'Sessions')
const chooser = phone.waitForEvent('filechooser')
await phone.getByRole('button', { name: 'Choose photo' }).click()
await (await chooser).setFiles(await facePhoto())
await phone.getByRole('button', { name: /^Mark 1, / }).waitFor()
await shot(phone, 'phone-photo')

const desktop = await open({ viewport: { width: 1280, height: 800 } })
await desktop.getByRole('heading', { name: 'Groups' }).waitFor()
await shot(desktop, 'desktop-session')
await desktop.getByRole('link', { name: 'Group 1' }).first().click()
await desktop.getByRole('heading', { name: 'Group 1', level: 1 }).waitFor()
await shot(desktop, 'desktop-shots')
await browser.close()
rmSync(temporary, { recursive: true })
