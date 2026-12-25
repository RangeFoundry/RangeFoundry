import { expect, it } from 'vitest'
import { maxNameLength, readName, sessionName, shownName } from '../src/index.ts'

it.each([
  ['  Club final ', 'Club final'],
  ['👨‍👩‍👧', '👨‍👩‍👧'],
  ['\u200Fגמר', '\u200Fגמר'],
  ['', undefined],
  [undefined, undefined],
  [' \t\n', undefined],
  // zero-width spaces, direction marks, a soft hyphen, a Hangul filler, an empty Braille cell
  ['\u200B\u200E\u200F\u202E\u2060\uFEFF', undefined],
  ['\u00AD\u3164\u2800', undefined],
])('reads the name %j as %j', (text, name) => {
  expect(readName(text)).toBe(name)
  expect(sessionName(text === undefined ? {} : { name: text })).toBe(name)
})

it('shows a long name shortened, never with half an emoji', () => {
  expect(shownName({ name: 'a'.repeat(maxNameLength) })).toBe('a'.repeat(maxNameLength))
  expect(shownName({ name: 'a'.repeat(3000) })).toBe(`${'a'.repeat(maxNameLength)}…`)
  expect(shownName({ name: '🎯'.repeat(maxNameLength + 1) })).toBe(`${'🎯'.repeat(maxNameLength)}…`)
  expect(shownName({ name: '\u200B' })).toBeUndefined()
  expect(shownName({})).toBeUndefined()
})
