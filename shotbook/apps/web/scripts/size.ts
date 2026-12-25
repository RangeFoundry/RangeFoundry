// Gzip size of the JavaScript the first screen (Sessions) loads: the entry, the screen's chunk and every chunk they
// import, read from the Vite manifest; also the largest screen. Fails when the first screen is over the budget.
import { appendFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

/** Initial JavaScript budget, gzip, bytes. */
const budget = 235_000
/** Loaded at every start too, but nothing waits for it to be drawn: the part that reads and writes files. */
const rightAfter = '../../packages/session-file/dist/file.js'
const firstScreen = 'src/routes/sessions.index.tsx?tsr-split=component'

interface Chunk {
  file: string
  isEntry?: boolean
  imports?: string[]
  css?: string[]
}

const dist = resolve(import.meta.dirname, '..', 'dist')
const manifest: Record<string, Chunk> = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'))
const gzip = (file: string) => gzipSync(readFileSync(join(dist, file)), { level: 9 }).length
const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`

/** The keys of `keys` and of every chunk they import, once each. */
function closure(keys: string[], seen = new Set<string>()): Set<string> {
  for (const key of keys) {
    if (seen.has(key)) continue
    seen.add(key)
    closure(manifest[key]?.imports ?? [], seen)
  }
  return seen
}

const entry = Object.keys(manifest).find((k) => manifest[k]?.isEntry)
if (!entry || !manifest[firstScreen] || !manifest[rightAfter])
  throw new Error('no entry, Sessions chunk or file reader in the manifest: build the app first')
const jsOf = (keys: string[]) => [...closure([entry, ...keys])].reduce((a, k) => a + gzip(manifest[k]?.file ?? ''), 0)
const first = jsOf([firstScreen])
const after = jsOf([firstScreen, rightAfter]) - first
const screens = Object.keys(manifest).filter((k) => k.startsWith('src/routes/'))
const largest = screens.map((k) => ({ k, bytes: jsOf([k]) })).toSorted((a, b) => b.bytes - a.bytes)[0]
const css = (manifest[entry]?.css ?? []).reduce((a, f) => a + gzip(f), 0)

const report = [
  `First screen JavaScript, gzip: ${kb(first)} of ${kb(budget)} budget${first > budget ? ': OVER BUDGET' : ''}`,
  `Loaded right after it, gzip: ${kb(after)}, ${kb(first + after)} together`,
  `Largest screen JavaScript, gzip: ${kb(largest?.bytes ?? 0)} (${largest?.k.replace(/\?.*/, '')})`,
  `CSS, gzip: ${kb(css)}`,
].join('\n')
console.log(report)
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Shotbook bundle size\n\n\`\`\`\n${report}\n\`\`\`\n`)
if (first > budget) process.exit(1)
