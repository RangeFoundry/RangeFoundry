/** The public photo page of apps/photo-page, opened from a file and below a path, as it is published. */
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { build } from '../../photo-page/src/index.ts'
import { env, store } from '../../photo-page/test/download.ts'

const name = `<img src=x onerror="document.title='hacked'">${'x'.repeat(15)}`

/** Builds a page with one approved photo; returns its folder. */
async function built(root: string): Promise<string> {
  const [folder, out] = [join(root, 'download'), join(root, 'page')]
  mkdirSync(join(folder, 'deleted'), { recursive: true })
  await store(folder, randomUUID(), { submittedBy: name })
  const run = () => build(folder, out, { env, log: () => undefined })
  await run()
  const [, line = ''] = /<code>(.+?)<\/code>/.exec(readFileSync(join(folder, 'review.html'), 'utf8')) ?? []
  writeFileSync(join(folder, 'approved.txt'), line)
  await run()
  return out
}

async function look(page: Page, address: string): Promise<void> {
  const asked: string[] = []
  const errors: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  page.on('console', (message) => errors.push(message.text()))
  await page.goto(address)
  const photo = page.getByRole('img', { name: 'Photo of a target: 50m Rifle Target' })
  await expect(photo).toBeVisible()
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(200)
  await expect(page.getByText(`Submitted by ${name}`)).toBeVisible()
  // the ring lies on its hole: 50.5 of 200 px across
  const [on, ring] = [await photo.boundingBox(), await page.locator('circle').first().boundingBox()]
  if (!on || !ring) throw new Error('no photo or no ring')
  expect(Math.abs((ring.x + ring.width / 2 - on.x) / on.width - 50.5 / 200)).toBeLessThan(0.01)
  await page.getByRole('checkbox', { name: 'Show the hole marks' }).uncheck()
  await expect(page.locator('circle').first()).toBeHidden()
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  expect(wide).toBeLessThanOrEqual(0)
  await photo.click()
  await expect(page).toHaveURL(/\/photos\/[0-9a-f]{64}\.jpg$/)
  await page.goBack()
  await page.getByRole('link', { name: 'Deutsch' }).click()
  await expect(page).toHaveTitle('Shotbook-Fotos')
  const folder = address.slice(0, address.lastIndexOf('/') + 1)
  expect(asked.filter((url) => !url.startsWith(folder))).toEqual([])
  expect(errors).toEqual([])
}

async function expectAxe(page: Page): Promise<void> {
  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(scan.violations.map((v) => v.id)).toEqual([])
}

test('the photo page works from a file, with marks to switch off and a name as plain text', async ({ page }, info) => {
  await look(page, pathToFileURL(join(await built(info.outputPath()), 'index.html')).href)
})

test('the photo page works below a path, asks no other server and passes axe', async ({ page }, info) => {
  const out = await built(info.outputPath())
  const server = createServer((request, response) => {
    const file = (request.url ?? '').replace('/some/path/', '')
    const type = file.endsWith('.jpg') ? 'image/jpeg' : 'text/html'
    response.writeHead(200, { 'Content-Type': type }).end(readFileSync(join(out, file)))
  })
  await new Promise<void>((resolve) => void server.listen(0, '127.0.0.1', resolve))
  const at = server.address()
  try {
    await look(page, `http://127.0.0.1:${typeof at === 'object' ? at?.port : ''}/some/path/index.html`)
    await expectAxe(page)
  } finally {
    server.close()
  }
})
