import { describe, expect, it } from 'vitest'
import { isMarks } from '../src/marks.ts'
import { marks } from './upload.ts'

/** The marks as JSON gives them, with the value at `path` replaced by the JSON text `value`; left out without one. */
function changed(path: string, value?: string): unknown {
  const copy: unknown = structuredClone(marks)
  const names = path.split('.')
  const last = names.pop() ?? ''
  const parent = names.reduce<unknown>((at, name) => Reflect.get(Object(at), name), copy) as Record<string, unknown>
  if (value === undefined) delete parent[last]
  // defined, not set: a key such as __proto__ is then a field of its own, as JSON.parse makes it
  else Object.defineProperty(parent, last, { value: JSON.parse(value), enumerable: true, configurable: true })
  return copy
}

const objects = ['image', 'shots.0', 'proposals.0', 'unsure.0', 'regions.0', 'regions.0.outline.0', 'corrections']
const optional = ['caliberMm', 'target', 'submittedBy', 'shots.0.diameter_px', 'proposals.0.leftOut']
const numbers = [
  'version',
  'image.width',
  'image.height',
  'shots.0.x_px',
  'shots.0.y_px',
  'shots.0.diameter_px',
  'proposals.0.x_px',
  'proposals.0.diameter_px',
  'proposals.0.confidence',
  'unsure.0.y_px',
  'regions.0.outline.0.x_px',
  'regions.0.holes',
  'corrections.added',
  'corrections.moved',
  'corrections.deleted',
  'caliberMm',
  'consentVersion',
]
const flags = ['allMarked', 'ownPhoto', 'publicOk', 'proposals.0.leftOut']
const strings = ['appVersion', 'target', 'submittedBy', 'rightsTo', 'consentLanguage']
const others = [...strings, ...flags, 'shots', 'proposals', 'unsure', 'regions', 'regions.0.outline']

describe('isMarks', () => {
  it('takes the marks, with and without each optional field', () => {
    expect(isMarks(marks)).toBe(true)
    for (const path of optional) expect(isMarks(changed(path)), path).toBe(true)
  })

  it.each([...numbers, ...others, ...objects.filter((path) => !path.endsWith('.0'))])('needs %s', (path) => {
    expect(isMarks(changed(path))).toBe(optional.includes(path))
  })

  it.each([...numbers, ...others, ...objects])('refuses another type for %s', (path) => {
    const string = strings.includes(path) ? '1' : '"1"'
    const wrong = ['null', string, '{}', '{"length":3}', '[]', '[1]', ...(flags.includes(path) ? ['0', '1'] : ['true'])]
    // these may be empty
    const empty = ['proposals', 'unsure', 'regions'].includes(path)
    for (const value of wrong) expect(isMarks(changed(path, value)), value).toBe(empty && value === '[]')
  })

  // JSON has no NaN, but 1e999 reads as Infinity
  it.each(numbers)('refuses a number out of range for %s', (path) => {
    for (const value of ['-1', '1e999', '-1e999', '100000']) expect(isMarks(changed(path, value)), value).toBe(false)
  })

  it.each(['', ...objects])('refuses a field it does not name in "%s"', (path) => {
    for (const name of ['extra', '__proto__', 'constructor', 'toString', 'toJSON']) {
      expect(isMarks(changed(path ? `${path}.${name}` : name, '1')), name).toBe(false)
    }
  })
})

describe('isMarks at the limits', () => {
  it.each<[string, string[], string[]]>([
    ['version', ['1'], ['0', '2', '1.5']],
    ['appVersion', ['"1.2.3-rc.1+x"', `"${'1'.repeat(40)}"`], ['""', '"a b"', '"1\\n"', `"${'1'.repeat(41)}"`]],
    ['target', ['"é-1"', `"${'a'.repeat(100)}"`], ['""', '"a/b"', '"a\\n"', `"${'a'.repeat(101)}"`]],
    ['shots.0.x_px', ['0', '200', '0.5'], ['-0.1', '200.1']],
    ['shots.0.y_px', ['0', '100'], ['100.1']],
    ['shots.0.diameter_px', ['0.1', '2000'], ['0', '2000.1']],
    ['proposals.0.diameter_px', ['0.1', '2000'], ['0', '2000.1']],
    ['proposals.0.confidence', ['0', '1'], ['1.01']],
    ['regions.0.holes', ['0', '2.5', '300'], ['300.1']],
    ['regions.0.outline', [], ['[{"x_px":1,"y_px":1},{"x_px":1,"y_px":1}]']],
    ['corrections.moved', ['0', '10000'], ['0.5', '10001']],
    ['caliberMm', ['0.1', '50'], ['0', '50.1']],
    ['consentVersion', ['1', '10000'], ['0', '1.5', '10001']],
    ['consentLanguage', ['"de"'], ['""', '"deu"', '"DE"', '"d\\n"']],
    ['rightsTo', ['"Erika Beispiel"'], ['""']],
    ['ownPhoto', ['true'], ['false']],
    ['publicOk', ['true', 'false'], []],
  ])('of %s', (path, good, bad) => {
    for (const value of good) expect(isMarks(changed(path, value)), value).toBe(true)
    for (const value of bad) expect(isMarks(changed(path, value)), value).toBe(false)
  })

  it.each([
    [64, true],
    [2000, true],
    [63, false],
    [2001, false],
    [100.5, false],
  ])('of a photo side, %s: %s', (side, expected) => {
    const spot = { x_px: 1, y_px: 1 }
    const small = { ...marks, shots: [spot], proposals: [], unsure: [], regions: [] }
    expect(isMarks({ ...small, image: { width: side, height: 100 } })).toBe(expected)
    expect(isMarks({ ...small, image: { width: 100, height: side } })).toBe(expected)
  })

  it.each([null, 1, 'x', true, [], [marks], {}])('refuses %j', (value) => {
    expect(isMarks(value)).toBe(false)
  })
})

describe('isMarks on a name', () => {
  it.each(['"Zoë 🎯"', '"👨‍👩‍👧 ❤️"', '"<img src=x onerror=alert(1)>"', `"${'a'.repeat(60)}"`, `"${'🎯'.repeat(60)}"`])(
    'takes %s',
    (value) => {
      expect(isMarks(changed('submittedBy', value))).toBe(true)
    },
  )

  it.each([
    '""',
    '"  "',
    `"${'a'.repeat(61)}"`,
    '"a\\nb"',
    '"a\\r"',
    '"a\\tb"',
    '"a\\u0000"',
    '"a\\u007f"',
    '"a\\u0085b"',
    '"a\\u2028b"',
    '"a\\u202eb"',
    '"a\\ud83d"',
    '"a\\u200eb"',
    '"a\\u200fb"',
    '"a\\u061cb"',
    '"a\\u200bb"',
    '"\\u200d"',
    '"\\u3164"',
    '"\\u2800"',
    '" a"',
  ])('refuses %s', (value) => {
    expect(isMarks(changed('submittedBy', value))).toBe(false)
  })
})
