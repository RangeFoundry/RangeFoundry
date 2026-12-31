import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Language, languageNames, loadTranslate } from '@rangefoundry/shotbook-texts'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

const publicFolder = join(import.meta.dirname, '..', 'public')
interface Picture {
  src: string
  sizes: string
  type: string
  purpose?: string
  form_factor?: string
}
const manifest = JSON.parse(readFileSync(join(publicFolder, 'manifest.webmanifest'), 'utf8'))
const icons: Picture[] = manifest.icons
const screenshots: Picture[] = manifest.screenshots
const pngs = [...icons, ...screenshots].filter((p) => p.type === 'image/png')

/** How far from the centre the drawing of an icon reaches, as a share of the width. */
async function reach(src: string, drawn: (rgba: Uint8Array) => boolean): Promise<number> {
  const { data, info } = await sharp(join(publicFolder, src)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let most = 0
  for (let y = 0; y < info.height; y++)
    for (let x = 0; x < info.width; x++)
      if (drawn(data.subarray(4 * (y * info.width + x))))
        most = Math.max(most, Math.hypot(x + 0.5 - info.width / 2, y + 0.5 - info.height / 2))
  return most / info.width
}

describe('the manifest', () => {
  it.each(pngs)('$src is a PNG of $sizes', async ({ src, sizes }) => {
    const { format, width, height } = await sharp(join(publicFolder, src)).metadata()
    expect({ format, sizes: `${width}x${height}` }).toEqual({ format: 'png', sizes })
  })

  it('the picture of a shared link is there, in the size index.html says', async () => {
    const page = readFileSync(join(publicFolder, '..', 'index.html'), 'utf8')
    const said = (name: string) => new RegExp(`"og:image${name}" content="([^"]+)"`).exec(page)?.[1] ?? ''
    const src = said('').replace('https://rangefoundry.github.io/shotbook/', '')
    const { width, height } = await sharp(join(publicFolder, src)).metadata()
    expect([`${width}`, `${height}`]).toEqual([said(':width'), said(':height')])
  })

  it('has the icons and screenshots Android and desktop Chromium ask for', () => {
    const plain = icons.filter((i) => i.purpose === undefined).map((i) => i.sizes)
    expect(plain).toEqual(expect.arrayContaining(['192x192', '512x512']))
    expect(new Set(screenshots.map((s) => s.form_factor))).toEqual(new Set(['narrow', 'wide']))
  })

  it('the maskable icon fills its square, and its drawing stays in the safe zone, 40 % around the centre', async () => {
    const src = icons.find((i) => i.purpose === 'maskable')?.src ?? ''
    expect((await sharp(join(publicFolder, src)).stats()).isOpaque).toBe(true)
    const share = await reach(src, ([r = 255]) => r < 250)
    expect(share).toBeGreaterThan(0.25)
    expect(share).toBeLessThan(0.4)
  })

  it('the monochrome icon is a shape on nothing, in the safe zone', async () => {
    const src = icons.find((i) => i.purpose === 'monochrome')?.src ?? ''
    expect(await reach(src, ([, , , a = 0]) => a > 5)).toBeLessThan(0.4)
  })

  it('describes the app in every language, as the translation files do', async () => {
    const languages = Object.keys(languageNames) as Language[]
    const texts = await Promise.all(languages.map(async (l) => [l, (await loadTranslate(l))('app.description')]))
    expect({ en: manifest.description, ...manifest.description_localized }).toEqual(Object.fromEntries(texts))
  })

  it('leaves the id to the browser, which takes start_url', () => {
    // a relative id counts from the root of the host: in a folder the app would share it with the app at the root
    expect(manifest).not.toHaveProperty('id')
    expect(manifest.start_url).toBe('./')
  })

  it('shares and opens files into addresses of the app', () => {
    const base = 'https://example.test/app/manifest.webmanifest'
    const scope = new URL(manifest.scope, base).href
    for (const action of [manifest.start_url, manifest.share_target.action, manifest.file_handlers[0].action])
      expect(new URL(action, base).href.startsWith(scope)).toBe(true)
  })
})
