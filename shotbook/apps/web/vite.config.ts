import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { licenseNotices } from '@rangefoundry/license-notices'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** The hole model of the photo screen and its engine: its worker (src/photo/model.ts) loads and keeps them once the app is idle (src/photo/files.ts), or on first use; an update brings new ones along. */
const onFirstUse = /\.(?:wasm|onnx)$/

/** Emits sw.js: service-worker.js with the list of every built and public file to precache but those, the list of those, and a version from all. */
function serviceWorker(): Plugin {
  let publicDir = ''
  return {
    name: 'shotbook-service-worker',
    apply: 'build',
    // after index.html is in the bundle
    enforce: 'post',
    configResolved(config) {
      publicDir = config.publicDir
    },
    generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const publicFiles = readdirSync(publicDir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile())
        .map((f) => join(f.parentPath, f.name).slice(publicDir.length + 1))
        // only the browser's install sheet shows the screenshots, and the example loads on its tap
        .filter((f) => !/^(?:screenshots|example)/.test(f))
      for (const f of publicFiles) hash.update(f).update(readFileSync(join(publicDir, f)))
      const built = Object.keys(bundle).filter((f) => !f.startsWith('.vite/'))
      for (const f of built) {
        hash.update(f)
        const file = bundle[f]
        // the names in assets/ hold a hash of the content, those of index.html and licenses.txt do not
        if (!f.startsWith('assets/') && file?.type === 'asset') hash.update(file.source)
      }
      const files = [...built.filter((f) => !onFirstUse.test(f)), ...publicFiles]
        .map((f) => (f === 'index.html' ? './' : f))
        .toSorted()
      const source = readFileSync(join(import.meta.dirname, 'service-worker.js'), 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const files = ${JSON.stringify(files)}\nconst photoFiles = ${JSON.stringify(built.filter((f) => onFirstUse.test(f)))}\nconst version = '${hash.digest('hex').slice(0, 16)}'\n${source}`,
      })
    },
  }
}

const base = (path: string) => path.split('/').at(-1) ?? ''
const load = (name: string) => `import("./${base(name)}")`

/**
 * Lets the file reader load after a failure without a reload: the chunks it needs that no loaded one has, such as its
 * validator, are asked for by an import() of their own first. WebKit asks again for a file whose own import() failed,
 * but never for one that failed as the import of another file, under whatever address that one is asked for again.
 */
function readerPartsFirst(): Plugin {
  return {
    name: 'shotbook-reader-parts-first',
    apply: 'build',
    // once the import() has the final names
    enforce: 'post',
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
      const importsOf = (name: string) => chunks.find((c) => c.fileName === name)?.imports ?? []
      /** `names` with every chunk they import. */
      const withImports = (names: readonly string[], all = new Set<string>()): Set<string> => {
        for (const name of names) if (!all.has(name)) withImports(importsOf(name), all.add(name))
        return all
      }
      const reader = chunks.find((c) => c.facadeModuleId?.endsWith('/session-file/dist/file.js'))
      const from = chunks.find((c) => reader && c.dynamicImports.includes(reader.fileName))
      if (!reader || !from) throw new Error('No chunk loads the file reader.')
      const there = withImports([from.fileName])
      const parts = [...withImports(reader.imports)].filter((name) => !there.has(name))
      const all = `Promise.all([${parts.map(load).join()}]).then(()=>${load(reader.fileName)})`
      const code = from.code.replace(new RegExp(String.raw`import\(.\./${base(reader.fileName)}.\)`), all)
      if (code === from.code) throw new Error('The import() of the file reader was not found.')
      from.code = code
    },
  }
}

const textOf = (license: string) =>
  readFileSync(join(import.meta.dirname, '..', '..', 'LICENSES', `${license}.txt`), 'utf8')

/** licenses.txt, which src/Licenses.tsx shows. REUSE.toml says the same of the files in this repository. */
function licenses(): Plugin {
  const own = (name: string, file: string, license = file) => ({
    name,
    license,
    copyright: ['Copyright (c) 2026 the RangeFoundry contributors'],
    text: textOf(file),
  })
  return licenseNotices({
    fileName: 'licenses.txt',
    own: [
      own('Shotbook by RangeFoundry', 'AGPL-3.0-or-later'),
      own('The Shotbook icon and wordmark', 'LicenseRef-Brand', 'all rights reserved'),
    ],
    files: {
      'src/fonts/inter-': {
        name: 'Inter',
        version: '4.1, only the letters and digits the drawings use',
        license: 'OFL-1.1',
        source: 'https://github.com/rsms/inter',
        text: textOf('OFL-1.1'),
      },
      'src/lists/guns/guns.json': {
        name: 'Référentiel Général des Armes',
        license: 'Licence Ouverte 1.0',
        copyright: [
          "Ministère de l'intérieur (France), last updated 20 November 2026",
          'Part of the gun list comes from this data, selected and changed.',
          'License: Licence Ouverte / Open Licence, version 1.0, https://www.etalab.gouv.fr/wp-content/uploads/2014/05/Licence_Ouverte.pdf',
        ],
        source: 'https://www.data.gouv.fr/datasets/referentiel-general-des-armes',
        text: textOf('LicenseRef-Licence-Ouverte-1.0'),
      },
    },
  })
}

/** Sharing photos (src/share) needs an address and the key of its bot check: with one alone the build would silently have no sharing. */
function checkSharing(mode: string): void {
  const { VITE_INTAKE_URL: url, VITE_BOT_CHECK_KEY: key, VITE_SHARING_OFF: off } = loadEnv(mode, import.meta.dirname)
  if (!url !== !key) throw new Error('Set both VITE_INTAKE_URL and VITE_BOT_CHECK_KEY, or neither.')
  if (off && off !== '1') throw new Error('VITE_SHARING_OFF is 1 or not set.')
  if (off && !url) throw new Error('VITE_SHARING_OFF needs VITE_INTAKE_URL: shared photos can still be deleted there.')
  if (url && !/^https:|^http:\/\/localhost[:/]/.test(url)) throw new Error('VITE_INTAKE_URL has to start with https:')
}

/** An imprint names somebody and says how to reach them, or is not there; without one nobody is responsible for shared photos. */
function checkImprint(mode: string): void {
  const env = loadEnv(mode, import.meta.dirname)
  const needed = ['VITE_IMPRINT_NAME', 'VITE_IMPRINT_ADDRESS', 'VITE_IMPRINT_EMAIL']
  const missing = needed.filter((name) => !env[name]?.trim())
  const wanted =
    env['VITE_INTAKE_URL'] || Object.keys(env).some((name) => name.startsWith('VITE_IMPRINT_') && env[name])
  if (wanted && missing.length > 0)
    throw new Error(`Sharing photos and the imprint need ${missing.join(', ')} (README.md).`)
  const spaced = Object.keys(env).filter((name) => name.startsWith('VITE_IMPRINT_') && env[name] !== env[name]?.trim())
  if (spaced.length > 0) throw new Error(`${spaced.join(', ')}: no space at the start or end.`)
  if (wanted && !/^[^\s@<>?&,;:"]+@[^\s@<>?&,;:"]+\.[^\s@<>?&,;:".]+$/.test(env['VITE_IMPRINT_EMAIL'] ?? ''))
    throw new Error('VITE_IMPRINT_EMAIL is no email address, such as name@example.org.')
}

export default defineConfig(({ mode }) => {
  checkSharing(mode)
  checkImprint(mode)
  return {
    // relative asset paths: the app runs from any folder of a static host
    base: './',
    // the budget is checked on gzip size by scripts/size.ts, not on this raw-size warning
    build: {
      chunkSizeWarningLimit: 1000,
      manifest: true,
      rolldownOptions: {
        output: {
          // the first load holds the names of all chunks; 7 letters of the hash, the fewest rolldown takes, are enough
          chunkFileNames: 'assets/[name]-[hash:7].js',
          codeSplitting: {
            // the dependencies of a package reach parts that only later screens use
            includeDependenciesRecursively: false,
            groups: [
              // files of their own: in the entry, every update of the app would load them again
              { name: 'react', test: /\/node_modules\/(?:react|react-dom|scheduler)\// },
              { name: 'router', test: /\/node_modules\/@tanstack\// },
              // the rest of the first load in two files: as some fifty small ones, each compressed alone, it is 16 kB more
              { name: 'libraries', tags: ['$initial'], test: /\/node_modules\/.*\.m?js$/ },
              // without the entry and the routes: they name the files of the later screens, and a change of one of those
              // screens would load this file and all that import it again
              { name: 'app', tags: ['$initial'], test: /\/src\/(?!main\.|route).*\.tsx?$|\/packages\/.*\.js$/ },
              // the addresses of all screens, without the screens: one small file each would be 9 kB more
              { name: 'routes', tags: ['$initial'], test: /\/apps\/web\/src\/route/ },
            ],
          },
        },
      },
    },
    plugins: [
      tanstackRouter({
        target: 'react',
        autoCodeSplitting: true,
        // the first screen comes with the entry: as a chunk of its own it was asked for only once the entry ran
        codeSplittingOptions: { splitBehavior: ({ routeId }) => (routeId === '/sessions/' ? [] : undefined) },
      }),
      react(),
      readerPartsFirst(),
      licenses(),
      serviceWorker(),
    ],
    worker: { format: 'es' },
    test: {
      environment: 'happy-dom',
      setupFiles: ['fake-indexeddb/auto'],
      include: ['test/**/*.test.{ts,tsx}'],
    },
  }
})
