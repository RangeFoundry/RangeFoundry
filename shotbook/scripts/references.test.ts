import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { referenceProblems } from './references.ts'

/** A folder holding `files` (path to text). */
function folderWith(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'references-'))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}

describe('referenceProblems', () => {
  it('passes this folder', () => {
    expect(referenceProblems(resolve(import.meta.dirname, '..'))).toEqual([])
  })

  it('passes clean files and paths that stay inside', () => {
    const root = folderWith({
      'packages/a/src/index.ts': "import { x } from '@rangefoundry/units'\nimport { y } from '../../b/src/y.ts'\n",
      'packages/a/tsconfig.json': '{ "extends": "../../tsconfig.base.json" }',
    })
    expect(referenceProblems(root)).toEqual([])
  })

  it('finds relative paths that leave the folder', () => {
    const root = folderWith({
      'packages/a/test/t.ts': 'new URL(`../../../../catalog/x.json`, import.meta.url)\n',
      'README.md': 'See [the old docs](../docs/x.md).\n',
    })
    expect(referenceProblems(root)).toEqual([
      'README.md:1: path leaves the shotbook folder ("../docs")',
      'packages/a/test/t.ts:1: path leaves the shotbook folder ("../../../../catalog")',
    ])
  })

  it('finds vendor keys at any depth of a JSON file', () => {
    const root = folderWith({
      'data/a.json': JSON.stringify({ id: 'x', items: [{ manufacturer: 'm' }], meta: { website: 'w', price: 1 } }),
      'packages/a/package.json': JSON.stringify({ repository: { url: 'u' } }),
      'data/b.json': JSON.stringify({ productNumber: 'p', publisher: 'q', url: 'u', name: 'price' }),
    })
    expect(referenceProblems(root)).toEqual([
      'data/a.json: vendor key "manufacturer"',
      'data/a.json: vendor key "website"',
      'data/a.json: vendor key "price"',
      'data/b.json: vendor key "productNumber"',
      'data/b.json: vendor key "publisher"',
      'data/b.json: vendor key "url"',
    ])
  })

  it('skips dependencies and build output', () => {
    const root = folderWith({ 'node_modules/x/a.json': '{"price": 1}', 'packages/a/dist/b.js': "'../../../../x'" })
    expect(referenceProblems(root)).toEqual([])
  })
})

it('finds a package of our own scope that would come from the registry', () => {
  const root = folderWith({
    'packages/a/package.json': '{\n"@rangefoundry/units": "workspace:*",\n"@rangefoundry/statistics": "^0.1.0"\n}',
    'pnpm-lock.yaml': [
      "      '@rangefoundry/units':",
      '        version: link:../units',
      "  '@rangefoundry/statistics@0.1.0':",
    ].join('\n'),
  })
  expect(referenceProblems(root)).toEqual([
    'packages/a/package.json:3: takes a package of ours from the registry',
    'pnpm-lock.yaml:3: takes a package of ours from the registry',
  ])
})
