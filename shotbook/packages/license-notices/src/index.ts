/** Writes the licences of everything a build ships into one file, and stops the build when one is missing or does not fit. */
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import type { CSSOptions, Plugin, Rolldown } from 'vite'
import { type Notice, type Notices, noticesText, problemOf } from './notice.ts'
import { packageNotices } from './packages.ts'

export { type Notice, noticesText }

const isInstalled = (file: string) => file.includes('/node_modules/')

/** The files of npm packages among `sources`, and the notices for them; throws when one cannot ship. */
export function noticesFor(sources: Iterable<string>, named: readonly Notice[] = []): Omit<Notices, 'own'> {
  const { shipped, documents } = packageNotices(new Set([...sources].filter(isInstalled)))
  const all = [...shipped, ...named]
  const problems = all.map(problemOf).filter((problem) => problem !== undefined)
  if (problems.length > 0) throw new Error(`Licenses:\n${problems.join('\n')}`)
  return { shipped: all, documents }
}

export interface Options {
  /** The file to write, in the output folder. */
  fileName: string
  /** The app itself and its own data. */
  own: readonly Notice[]
  /** Files of others in this repository: the start of their path from the root of the app, and their notice. */
  files: Readonly<Record<string, Notice>>
}

const font = /\.(?:woff2?|ttf|otf)$/
const inlinedFont = /url\(["']?data:(?:font|application\/(?:x-)?font)/

/** Adds the files the rules come from: a style sheet that another one imports is no module of the bundle. */
const styleSheets = (used: Set<string>): CSSOptions => ({
  postcss: {
    plugins: [
      {
        postcssPlugin: 'license-notices',
        OnceExit(sheet) {
          sheet.walk((node) => {
            if (node.source?.input.file) used.add(node.source.input.file)
          })
        },
      },
    ],
  },
})

/** Gathers what the bundler used, workers included, and writes `fileName`. Put it before a plugin that lists the files of the bundle. */
export function licenseNotices({ fileName, own, files }: Options): Plugin {
  let root = ''
  /** The files behind every chunk and asset, by their path or, for code the bundler adds, their id. */
  const used = new Set<string>()
  const gather = (bundle: Rolldown.OutputBundle) => {
    for (const item of Object.values(bundle)) {
      if (item.type === 'asset' && item.fileName.endsWith('.css') && inlinedFont.test(String(item.source)))
        throw new Error(
          `Licenses: ${item.fileName} holds a font as text, so nobody can tell whose it is. Keep fonts out with build.assetsInlineLimit.`,
        )
      const sources = item.type === 'chunk' ? item.moduleIds : item.originalFileNames.map((f) => resolve(root, f))
      for (const source of sources) used.add(source.split('?', 1)[0] ?? source)
    }
  }
  /** The file to look for the package of `source` from: Vite and Rolldown add code of their own under ids that are no paths. */
  const fileOf = (source: string): string => {
    if (!source.startsWith('\0')) return source
    if (isInstalled(source)) return source.slice(1)
    const vite = createRequire(join(root, 'package.json')).resolve('vite/package.json')
    if (source.startsWith('\0vite/')) return vite
    if (source.startsWith('\0rolldown/')) return createRequire(vite).resolve('rolldown/package.json')
    throw new Error(`Licenses: nobody knows which package ${source.slice(1)} comes from.`)
  }
  const named = (): Notice[] => {
    const local = [...used].filter((source) => !source.startsWith('\0') && !isInstalled(source))
    const startOf = (source: string) => Object.keys(files).find((start) => source.startsWith(resolve(root, start)))
    const unnamed = local.filter((source) => font.test(source) && !startOf(source))
    if (unnamed.length > 0) throw new Error(`Licenses: no notice for the font ${unnamed.join(', ')}.`)
    const starts = new Set(local.map(startOf))
    return Object.entries(files).flatMap(([start, notice]) => (starts.has(start) ? [notice] : []))
  }
  return {
    name: 'license-notices',
    apply: 'build',
    enforce: 'post',
    // shortcut: takes the place of worker plugins and of a PostCSS config file an app has itself, join them when one does
    config: () => ({
      css: styleSheets(used),
      worker: { plugins: () => [{ name: 'license-notices-worker', generateBundle: (_, bundle) => gather(bundle) }] },
    }),
    configResolved(config) {
      root = config.root
    },
    generateBundle(_, bundle) {
      gather(bundle)
      const notices = noticesFor([...used].map(fileOf), named())
      this.emitFile({ type: 'asset', fileName, source: noticesText({ own, ...notices }) })
    },
  }
}
