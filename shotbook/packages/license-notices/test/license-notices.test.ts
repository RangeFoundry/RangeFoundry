import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { build } from 'vite'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { licenseNotices, noticesFor, noticesText } from '../src/index.ts'

let root: string
beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'license-notices-')))
})
afterEach(() => rmSync(root, { recursive: true }))

const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
  return join(root, path)
}
const terms = 'Permission is hereby granted, free of charge,\nto any person.'
const mit = (holder: string) => `MIT License\n\nCopyright (c) 2020 ${holder}\n\n${terms}\n`

/** Installs a package and returns its one file. */
function install(name: string, license: string | undefined, text?: string, version = '1.0.0'): string {
  const folder = `node_modules/${name}`
  write(`${folder}/package.json`, JSON.stringify({ name, version, license }))
  // a folder inside a package may have a package.json without a name
  write(`${folder}/esm/package.json`, '{"type":"module"}')
  if (text !== undefined) write(`${folder}/LICENSE`, text)
  return write(`${folder}/esm/index.js`, `export default ${JSON.stringify(`code of ${name}`)}`)
}

const textFor = (...files: string[]) => noticesText({ own: [], ...noticesFor(files) })

it('writes a text once, below the packages it is for', () => {
  const other = mit('Bea').replace('charge,\nto', 'charge, to')
  const text = textFor(install('a', 'MIT', mit('Ada')), install('@b/c', 'MIT', other))
  expect(text.match(/Permission is hereby granted/g)).toHaveLength(1)
  expect(text).toContain(
    '@b/c (1.0.0)\n  Copyright (c) 2020 Bea\na (1.0.0)\n  Copyright (c) 2020 Ada\n\nMIT License\n\nPermission',
  )
})

it('takes only the copyright lines out of a text, not its terms', () => {
  const bsd = '// Copyright (c) 2009 Ada\n// must retain the above\n// copyright notice, this list'
  expect(textFor(install('a', 'BSD-3-Clause', bsd))).toContain(
    'a (1.0.0)\n  Copyright (c) 2009 Ada\n\n// must retain the above\n// copyright notice, this list',
  )
})

it('names every package that cannot ship', () => {
  const files = [
    install('no-text', 'MIT'),
    install('no-license', undefined, mit('Ada')),
    install('closed', 'GPL-2.0-only', mit('Ada')),
    install('nobody', 'MIT', terms),
    install('fine', 'MIT', mit('Ada')),
  ]
  expect(() => noticesFor(files)).toThrow(
    [
      'Licenses:',
      'no-text 1.0.0: no license text',
      'no-license 1.0.0: the license "none named" is not known to go with AGPL-3.0-or-later',
      'closed 1.0.0: the license "GPL-2.0-only" is not known to go with AGPL-3.0-or-later',
      'nobody 1.0.0: no copyright line',
    ].join('\n'),
  )
})

it('lists what is inside the ONNX runtime, only for the version it was read from', () => {
  const text = textFor(install('onnxruntime-web', 'MIT', undefined, '1.31.1'))
  for (const part of ['onnxruntime-web (1.31.1)', 'Eigen, in onnxruntime-web', 'musl, in onnxruntime-web'])
    expect(text).toContain(part)
  expect(text).toContain('THIRD PARTY SOFTWARE NOTICES AND INFORMATION')
  expect(text).toContain('Notices of ONNX 1.22.0\n')
  const newer = install('onnxruntime-web', 'MIT', undefined, '99.0.0')
  expect(() => noticesFor([newer])).toThrow('onnxruntime-web is 99.0.0')
})

const inter = { name: 'Inter', license: 'OFL-1.1', text: `Copyright (c) 2016 Inter\n${terms}` }

/** Builds an app that uses a package on the page, one in a worker, one only in its style sheet, and a font. */
async function built(files: Record<string, typeof inter>, css = ''): Promise<string> {
  install('on-page', 'MIT', mit('Ada'))
  install('in-css', 'MIT', mit('Dan'))
  write('node_modules/in-css/index.css', 'p { color: red }')
  write('style.css', `@import 'in-css/index.css';\n${css}`)
  write('small.woff2', 'x')
  install('in-worker', 'MIT', mit('Bea'))
  install('unused', 'GPL-2.0-only', mit('Cid'))
  for (const name of ['on-page', 'in-worker']) {
    const path = `node_modules/${name}/package.json`
    write(path, JSON.stringify({ name, version: '1.0.0', license: 'MIT', type: 'module', main: 'esm/index.js' }))
  }
  symlinkSync(realpathSync(join(import.meta.dirname, '../node_modules/vite')), join(root, 'node_modules/vite'))
  write('package.json', '{"name":"app","version":"1.0.0"}')
  write('font.woff2', 'x'.repeat(5000))
  write('worker.js', "import text from 'in-worker'\npostMessage(text)")
  write('index.html', '<script type="module" src="./main.js"></script>')
  const main = [
    "import text from 'on-page'",
    "import './style.css'",
    "import font from './font.woff2'",
    "console.log(text, font, new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }))",
  ]
  write('main.js', main.join('\n'))
  await build({
    root,
    configFile: false,
    logLevel: 'silent',
    worker: { format: 'es' },
    plugins: [licenseNotices({ fileName: 'licenses.txt', own: [], files })],
  })
  return readFileSync(join(root, 'dist/licenses.txt'), 'utf8')
}

it('lists what the bundler used, on the page, in a worker, in CSS, as a file and of its own, and nothing else', async () => {
  const text = await built({ 'font.': inter, 'other.': { ...inter, name: 'Not used' } })
  const listed = text.split('\n').flatMap((line) => /^- ([\w-]+)/.exec(line)?.[1] ?? [])
  expect(listed).toEqual(expect.arrayContaining(['on-page', 'in-worker', 'in-css', 'Inter', 'vite']))
  expect(text).not.toMatch(/unused|Not used/)
})

it('stops a build with a font nobody named', async () => {
  await expect(built({})).rejects.toThrow('no notice for the font')
})

it('stops a build with a font that a style sheet holds as text', async () => {
  const css = "@font-face { font-family: Small; src: url('./small.woff2') }"
  await expect(built({ 'font.': inter }, css)).rejects.toThrow('holds a font as text')
})
