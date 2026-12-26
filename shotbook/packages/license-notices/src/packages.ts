/** The npm packages behind the files of a bundle, with the licences they come with. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Notice } from './notice.ts'

/** What a package holds that its own files do not say: `texts/<package>/contents.json`. */
interface Contents {
  /** The licence of the package, when it comes without. */
  textFile?: string
  /** The line that ends the licence of what ships in the package's own file. */
  textUntil?: string
  contains?: readonly (Omit<Notice, 'text'> & { textFile: string })[]
}

const texts = join(import.meta.dirname, '..', 'texts')

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

/** The nearest package.json above `file` with a name and a version: folders inside a package may have one without. */
function packageOf(file: string): { folder: string; name: string; version: string; license: string } {
  for (let folder = dirname(file); folder !== dirname(folder); folder = dirname(folder)) {
    const path = join(folder, 'package.json')
    const found: unknown = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined
    if (!isRecord(found)) continue
    const { name, version, license } = found
    if (typeof name === 'string' && typeof version === 'string')
      return { folder, name, version, license: typeof license === 'string' ? license : 'none named' }
  }
  throw new Error(`No package.json for ${file}.`)
}

/** The licence and notice files of a package. */
const ownText = (folder: string) =>
  readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /^(?:licen[cs]e|copying|notice)/i.test(entry.name))
    .map((entry) => readFileSync(join(folder, entry.name), 'utf8').trim())
    .join('\n\n')

function contentsOf(name: string): { contents: Contents; read: (file: string) => string } {
  const folder = join(texts, name)
  const read = (file: string) => readFileSync(join(folder, file), 'utf8')
  if (!existsSync(folder)) return { contents: {}, read }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a file of this package
  return { contents: JSON.parse(read('contents.json')) as Contents, read }
}

function textOf(folder: string, { textFile, textUntil }: Contents, read: (file: string) => string): string {
  const text = textFile ? read(textFile) : ownText(folder)
  if (!textUntil) return text
  const end = text.indexOf(textUntil)
  if (end < 0) throw new Error(`The license in ${folder} has no line "${textUntil}" any more.`)
  return text.slice(0, end)
}

/** The notices of the packages that `files` belong to, and of what those packages hold. */
export function packageNotices(files: Iterable<string>): Notice[] {
  // one version may be installed in several folders
  const packages = new Map([...files].map(packageOf).map((found) => [`${found.name} ${found.version}`, found]))
  return [...packages.values()].flatMap(({ folder, name, version, license }) => {
    const { contents, read } = contentsOf(name)
    return [
      { name, version, license, text: textOf(folder, contents, read) },
      ...(contents.contains ?? []).map(({ textFile, ...part }) => ({
        ...part,
        name: `${part.name}, in ${name}`,
        text: read(textFile),
      })),
    ]
  })
}
