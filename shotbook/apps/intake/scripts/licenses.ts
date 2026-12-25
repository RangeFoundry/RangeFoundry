// Writes dist/licenses.txt when the built Worker holds code of others, from the source files its source map names. Today it holds none.
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { noticesFor, noticesText } from '@rangefoundry/license-notices'

const app = join(import.meta.dirname, '..')
const dist = join(app, 'dist')
const map: { sources: string[] } = JSON.parse(readFileSync(join(dist, 'index.js.map'), 'utf8'))
const notices = noticesFor(map.sources.map((source) => resolve(dist, source)))
const own = {
  name: 'Shotbook by RangeFoundry, upload Worker',
  license: 'AGPL-3.0-or-later',
  copyright: ['Copyright (c) 2026 the RangeFoundry contributors'],
  text: readFileSync(join(app, 'LICENSE'), 'utf8'),
}
const file = join(dist, 'licenses.txt')
if (notices.shipped.length > 0) writeFileSync(file, noticesText({ own: [own], ...notices }))
else rmSync(file, { force: true })
console.log(`Packages of others in the Worker: ${notices.shipped.length}`)
