import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { modelManifest } from '../src/model-manifest.ts'

const example = JSON.parse(readFileSync(join(import.meta.dirname, 'fixtures', 'model-manifest.json'), 'utf8'))
const withFile = (file: object) => ({ ...example, file: { ...example.file, ...file } })
const withSynthetic = (synthetic: object) => ({
  ...example,
  measured: { ...example.measured, synthetic: { ...example.measured.synthetic, ...synthetic } },
})
const { model: _, ...licenseWithoutModel } = example.license

const rejected: [string, object, object][] = [
  ['an unknown key', { ...example, notes: 'x' }, { code: 'unrecognized_keys', keys: ['notes'], path: [] }],
  [
    'an id that is not a slug',
    { ...example, id: 'Hole heatmap, v1' },
    { code: 'invalid_format', format: 'regex', path: ['id'] },
  ],
  ...['CC0-1.0; free text', 'file-1.txt', 'site.example', 'LicenseRef-x'].map((model): [string, object, object] => [
    `${model} as the model license`,
    { ...example, license: { ...example.license, model } },
    { code: 'invalid_value', path: ['license', 'model'] },
  ]),
  [
    'a p90 below 20 photos',
    withSynthetic({ photos: 19, p90: 1 }),
    { code: 'custom', message: 'p90 set below 20 photos', path: ['measured', 'synthetic', 'p90'] },
  ],
  [
    'no p90 from 20 photos',
    withSynthetic({ photos: 20, p90: null }),
    {
      code: 'custom',
      message: 'p90 missing from 20 photos',
      path: ['measured', 'synthetic', 'p90'],
    },
  ],
  [
    'a sha256 that is not 64 hex characters',
    withFile({ sha256: '9f86d081' }),
    { code: 'invalid_format', format: 'regex', path: ['file', 'sha256'] },
  ],
  ['zero bytes', withFile({ bytes: 0 }), { code: 'too_small', minimum: 0, inclusive: false, path: ['file', 'bytes'] }],
  ...['https://example.org/m.onnx', '/models/m.onnx', '../m.onnx'].map((path): [string, object, object] => [
    `${path} as the file path`,
    withFile({ path }),
    { code: 'invalid_format', format: 'regex', path: ['file', 'path'] },
  ]),
  [
    'no model license',
    { ...example, license: licenseWithoutModel },
    { code: 'invalid_value', path: ['license', 'model'] },
  ],
  [
    'a schema version it does not know',
    { ...example, schemaVersion: 2 },
    { code: 'invalid_value', values: [1], path: ['schemaVersion'] },
  ],
  ...[0, -16].map((holePx): [string, object, object] => [
    `a working hole size of ${holePx}`,
    { ...example, input: { ...example.input, holePx } },
    { code: 'too_small', minimum: 0, inclusive: false, path: ['input', 'holePx'] },
  ]),
  [
    'a file name with a path',
    withFile({ name: '../model.onnx' }),
    { code: 'invalid_format', format: 'regex', path: ['file', 'name'] },
  ],
  [
    'a runtime version range',
    { ...example, runtime: { ...example.runtime, version: '^1.31.1' } },
    { code: 'invalid_format', format: 'regex', path: ['runtime', 'version'] },
  ],
  [
    'an input range whose minimum is not below its maximum',
    { ...example, input: { ...example.input, range: [1, 0] } },
    { code: 'custom', path: ['input', 'range'] },
  ],
  [
    'a sure value below the default threshold',
    { ...example, output: { ...example.output, sure: 0.2 } },
    { code: 'custom', message: 'sure below threshold', path: ['output', 'sure'] },
  ],
  [
    'a default threshold above 1',
    { ...example, output: { ...example.output, threshold: 1.5 } },
    { code: 'too_big', maximum: 1, path: ['output', 'threshold'] },
  ],
  [
    'a default threshold below 0',
    { ...example, output: { ...example.output, threshold: -0.1 } },
    { code: 'too_small', minimum: 0, path: ['output', 'threshold'] },
  ],
]

describe('model manifest schema', () => {
  it('parses the example to an equal value', () => {
    expect(modelManifest.parse(example)).toEqual(example)
  })

  for (const [name, manifest, issue] of rejected)
    it(`rejects ${name}`, () => {
      expect(modelManifest.safeParse(manifest).error?.issues).toMatchObject([issue])
    })
})
