/** `node src/index.ts <folder of the site>`: adds the pages to the site there, and their addresses to its sitemap.xml. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { build } from './pages.ts'

const [, , out] = process.argv
if (!out) throw new Error('Give the folder of the site.')

const { files, addresses } = await build()
const sitemap = join(out, 'sitemap.xml')
const before = readFileSync(sitemap, 'utf8')
const end = '</urlset>'
if (!before.includes(end)) throw new Error(`${sitemap} has no ${end}.`)
const taken = [...files.keys()].filter((path) => existsSync(join(out, path)))
if (taken.length > 0) throw new Error(`The site has these files already: ${taken.join(', ')}`)

for (const [path, content] of files) {
  mkdirSync(dirname(join(out, path)), { recursive: true })
  writeFileSync(join(out, path), content)
}
writeFileSync(sitemap, before.replace(end, `${addresses.map((a) => `  <url><loc>${a}</loc></url>\n`).join('')}${end}`))
console.log(`${addresses.length} pages added.`)
