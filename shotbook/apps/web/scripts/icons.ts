// Draws the app icons in public/brand from shotbook-icon.svg there. Run it again when the icon in the RangeFoundry brand files changes.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

const folder = resolve(import.meta.dirname, '..', 'public', 'brand')
const svg = readFileSync(join(folder, 'shotbook-icon.svg'))

/** `share`: the drawing's part of the width. Its cog reaches 40 % of the drawing from the centre, a maskable icon's whole safe zone. */
const icons = [
  { name: 'shotbook-180', px: 180, share: 0.9, white: true },
  { name: 'shotbook-192', px: 192, share: 1, white: true },
  { name: 'shotbook-512', px: 512, share: 1, white: true },
  { name: 'shotbook-maskable-512', px: 512, share: 0.8, white: true },
  // the system fills the shape with a colour of its own: only the opacity counts
  { name: 'shotbook-monochrome-512', px: 512, share: 0.8, white: false },
]

for (const { name, px, share, white } of icons) {
  const edge = Math.round((px * (1 - share)) / 2)
  const drawing = await sharp(svg, { density: 300 })
    .resize(px - 2 * edge)
    .extend({ top: edge, bottom: edge, left: edge, right: edge, background: '#0000' })
    .png({ compressionLevel: 9 })
    .toBuffer()
  const icon = white ? sharp(drawing).flatten({ background: '#fff' }) : sharp(drawing)
  await icon.png({ compressionLevel: 9 }).toFile(join(folder, `${name}.png`))
}
