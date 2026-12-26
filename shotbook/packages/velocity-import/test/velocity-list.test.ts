import { describe, expect, it } from 'vitest'
import { readVelocityList } from '../src/index.ts'

describe('readVelocityList', () => {
  it.each([
    ['810 815.5\n808', 'en', [810, 815.5, 808]],
    ['810,815,808', 'en', [810, 815, 808]],
    ['810, 815;\n\n808,', 'en', [810, 815, 808]],
    ['810,5 815,5\n808', 'de', [810.5, 815.5, 808]],
    ['810, 815, 808', 'de', [810, 815, 808]],
    ['810,815,808', 'de', [810, 815, 808]],
    ['810,5;815.5', 'de', [810.5, 815.5]],
    ['810 m/s\n815.5 m/s', 'en', [810, 815.5]],
    ['810 M/S, 815,5 m/s; 808', 'de', [810, 815.5, 808]],
    [' \n', 'en', []],
  ])('reads %j in %s, in order', (text, language, values) => {
    expect(readVelocityList(text, language, 'm/s')).toEqual({ values })
  })

  it.each([
    ['2850,2900', 'ft/s', [2850, 2900]],
    ['812,5', 'm/s', [812.5]],
    ['812,81,815,5', 'm/s', [812.81, 815.5]],
  ] as const)('parts at a comma only before three digits: %j', (text, unit, values) => {
    for (const language of ['en', 'de']) expect(readVelocityList(text, language, unit)).toEqual({ values })
  })

  it.each([
    // thousands
    ['2,850', 'en', '2,850'],
    ['810 1,812', 'de', '1,812'],
    // a space left out
    ['810815', 'en', '810815'],
    ['810 fast', 'en', 'fast'],
    ['810 2660fps', 'en', '2660fps'],
    ['810 2660 fps', 'en', '2660fps'],
    ['810 -815', 'en', '-815'],
    ['0', 'en', '0'],
  ])('refuses %j in %s and names what it cannot read', (text, language, unread) => {
    expect(readVelocityList(text, language, 'm/s').unread).toBe(unread)
  })
  it('tells whether something follows the word it cannot read', () => {
    expect(readVelocityList('812 8', 'en', 'm/s')).toEqual({ values: [812], unread: '8', unended: true })
    expect(readVelocityList('812 8 ', 'en', 'm/s').unended).toBe(false)
    expect(readVelocityList('8 812', 'en', 'm/s').unended).toBe(false)
    expect(readVelocityList('812m', 'en', 'm/s').unended).toBe(true)
    // nothing typed after these makes a velocity of them
    for (const word of ['abc', '-5', '99999', '810815'])
      expect(readVelocityList(`812 ${word}`, 'en', 'm/s')).toEqual({ values: [812], unread: word, unended: false })
  })

  it('reads a very long paste without spaces', () => {
    expect(readVelocityList('812,'.repeat(150_000), 'en', 'm/s').values).toHaveLength(150_000)
  })
})
