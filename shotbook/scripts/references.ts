// Fails when a relative path leaves this folder, when a package of our own scope
// would come from the npm registry, which has older ones of the same names, or when a JSON file holds a vendor key; a
// federation of the catalogue may have its website, and a package.json the url of its repository.
import { readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'

const skippedFolders = new Set(['.git', 'node_modules', 'dist', 'coverage', 'test-results', 'playwright-report'])
// These two spell out what they look for.
const ownFiles = new Set(['scripts/references.ts', 'scripts/references.test.ts'])
// In a package.json a version other than the workspace's; in the lockfile a package with a version, not a link
const fromRegistry = /"@rangefoundry\/[^"]+": "(?!workspace:\*")|^ +'?@rangefoundry\/[^'@:]+@/
const linkedFile = 'packages/range-catalog/src/data/federations.json'
const vendorKeys = new Set(['manufacturer', 'productNumber', 'website', 'price', 'publisher', 'url'])
// A quoted or linked path that starts by going up: '../../x', "../x", `../x/${id}`, ](../x)
const upPaths = /[('"`]((?:\.\.\/)+[^/'"`)\s]*)/g

/** Every file below `root`, relative to it with `/` separators. */
function filesBelow(root: string, folder = root): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name)
    if (entry.isDirectory()) return skippedFolders.has(entry.name) ? [] : filesBelow(root, path)
    return entry.isFile() ? [relative(root, path).split(sep).join('/')] : []
  })
}

const isAllowed = (key: string, file: string) =>
  (key === 'website' && file === linkedFile) || (key === 'url' && basename(file) === 'package.json')

function keyProblems(value: unknown, where: string): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => keyProblems(item, where))
  if (value === null || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, item]) => [
    ...(vendorKeys.has(key) && !isAllowed(key, where) ? [`${where}: vendor key "${key}"`] : []),
    ...keyProblems(item, where),
  ])
}

function jsonProblems(text: string, file: string): string[] {
  try {
    return keyProblems(JSON.parse(text), file)
  } catch {
    return [`${file}: not valid JSON, so its keys cannot be checked`]
  }
}

function lineProblems(line: string, where: string, folder: string, root: string): string[] {
  const paths = [...line.matchAll(upPaths)]
    .filter((m) => relative(root, resolve(folder, m[1] ?? '')).startsWith('..'))
    .map((m) => `${where}: path leaves the shotbook folder ("${m[1]}")`)
  const registry = fromRegistry.test(line) ? [`${where}: takes a package of ours from the registry`] : []
  return [...paths, ...registry]
}

/** The problems of one file, as `path:line: what`. */
function fileProblems(root: string, file: string): string[] {
  const text = readFileSync(join(root, file), 'utf8')
  if (text.includes('\0')) return []
  const folder = dirname(join(root, file))
  const lines = text.split('\n').flatMap((line, i) => lineProblems(line, `${file}:${i + 1}`, folder, root))
  return file.endsWith('.json') ? [...lines, ...jsonProblems(text, file)] : lines
}

/** Every problem under `root`; empty when the folder is clean. */
export function referenceProblems(root: string): string[] {
  return filesBelow(root)
    .toSorted()
    .filter((file) => !ownFiles.has(file))
    .flatMap((file) => fileProblems(root, file))
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '..')
  const problems = referenceProblems(root)
  for (const problem of problems) console.error(problem)
  if (problems.length > 0) process.exit(1)
  console.log(`references: ${filesBelow(root).length} files checked, no outside paths, registry copies or vendor keys`)
}
