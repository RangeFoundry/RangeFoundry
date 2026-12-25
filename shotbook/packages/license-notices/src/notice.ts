/** One shipped part, and the file that lists them all. */

export interface Notice {
  name: string
  version?: string
  /** An SPDX id. */
  license: string
  /** The copyright lines, when they are not the ones at the start of `text`. */
  copyright?: readonly string[]
  /** Where its source code is. */
  source?: string
  text: string
}

/** The licences read and found to go with AGPL-3.0-or-later. Add one only after reading it. */
const goesWithAgpl = new Set([
  '0BSD',
  'Apache-2.0',
  'Apache-2.0 WITH LLVM-exception',
  'BSD-3-Clause',
  'BSL-1.0',
  'CC0-1.0',
  'ISC',
  'MIT',
  // file by file, and its section 3.3 names the AGPL
  'MPL-2.0',
  // a font beside the program, not a part of it
  'OFL-1.1',
])

/** With a capital: "copyright notice" may start a line inside the terms. */
const copyrightLine = /^[\s/*#]*(?:Copyright\b|\([cC]\)|©)/
const isCopyright = (line: string, i: number) => i < 12 && copyrightLine.test(line)

/** The copyright lines of a notice, and its text without them: many packages share the rest. */
function split({ text, copyright }: Notice): { copyright: readonly string[]; rest: string } {
  const all = text.replaceAll('\r\n', '\n').trimEnd().split('\n')
  // without empty lines at the start, but with the indent of a title
  const lines = all.slice(all.findIndex((line) => line.trim() !== ''))
  if (copyright) return { copyright, rest: lines.join('\n') }
  return {
    copyright: lines.filter(isCopyright).map((line) => line.replace(/^[\s/*#]+/, '').trim()),
    rest: lines
      .filter((line, i) => !isCopyright(line, i))
      .join('\n')
      .replaceAll(/\n{3,}/g, '\n\n')
      .trim(),
  }
}

/** Why `notice` cannot ship, if so. */
export function problemOf(notice: Notice): string | undefined {
  const name = `${notice.name} ${notice.version ?? ''}`.trim()
  if (!goesWithAgpl.has(notice.license))
    return `${name}: the license "${notice.license}" is not known to go with AGPL-3.0-or-later`
  const { copyright, rest } = split(notice)
  if (!rest) return `${name}: no license text`
  return copyright.length > 0 ? undefined : `${name}: no copyright line`
}

const line = '='.repeat(80)
/** A title between two lines: the screen of the app makes it a heading (apps/web/src/Licenses.tsx). */
const titled = (title: string, body: string) => `${line}\n${title}\n${line}\n\n${body}\n`
const nameOf = ({ name, version }: Notice) => (version ? `${name} (${version})` : name)

/** Each text once, below the parts it is for. */
function sections(notices: readonly Notice[]): string[] {
  const byText = new Map<string, { title: string; rest: string; parts: string[] }>()
  for (const notice of notices) {
    const { copyright, rest } = split(notice)
    // the same words with other line breaks are the same text
    const key = `${notice.license} ${rest.replaceAll(/\s+/g, ' ')}`
    const section = byText.get(key) ?? { title: `${notice.name}: ${notice.license}`, rest, parts: [] }
    const facts = [...copyright, ...(notice.source ? [`Source: ${notice.source}`] : [])]
    section.parts.push([nameOf(notice), ...facts.map((fact) => `  ${fact}`)].join('\n'))
    byText.set(key, section)
  }
  return [...byText.values()].map(({ title, rest, parts }) =>
    titled(parts.length > 1 ? `${title}, also for ${parts.length - 1} more` : title, `${parts.join('\n')}\n\n${rest}`),
  )
}

export interface Notices {
  /** The app and its own data. */
  own: readonly Notice[]
  /** What others made. */
  shipped: readonly Notice[]
  /** Documents of others that cover more than what ships, whole. */
  documents: readonly { title: string; text: string }[]
}

const list = (notices: readonly Notice[]) => notices.map((n) => `- ${nameOf(n)}: ${n.license}`).join('\n')

export function noticesText({ own, shipped, documents }: Notices): string {
  const sorted = shipped.toSorted((a, b) => nameOf(a).localeCompare(nameOf(b), 'en'))
  return [
    titled('This app', list(own)),
    titled(
      'Parts by others',
      `${list(sorted)}\n\nThe texts of these licenses follow, each one once, below the names of the parts it is for.`,
    ),
    ...sections(own),
    ...sections(sorted),
    ...documents.map(({ title, text }) => titled(title, text.trim())),
  ].join('\n')
}
