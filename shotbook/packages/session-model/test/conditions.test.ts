import { describe, expect, it } from 'vitest'
import { conditionChoices, readCondition, windPoints, writeCondition } from '../src/index.ts'

describe('the wind and the light of a session', () => {
  it('come back as they were chosen', () => {
    for (const choice of [undefined, ...conditionChoices.wind])
      for (const from of [undefined, ...windPoints])
        for (const note of choice || from ? ['', 'gusts at the berm; 3 m/s', 'two\nlines'] : ['']) {
          const wind = { choice, from, note }
          expect(readCondition('wind', writeCondition(wind))).toEqual(wind)
        }
    for (const choice of conditionChoices.light)
      expect(readCondition('light', writeCondition({ choice, note: 'low sun' }))).toEqual({ choice, note: 'low sun' })
    expect(writeCondition({ choice: 'strong', from: 'NE', note: 'gusts' })).toBe('strong from NE; gusts')
  })

  it.each([
    'light, from the left',
    "2 m/s from 9 o'clock",
    'Strong',
    'strong ; x',
    'strong; ',
    'strong from the N',
    '; note',
    ' calm',
    'Böig aus NW',
  ])('keep the text of an older session as the note: %j', (text) => {
    expect(readCondition('wind', text)).toEqual({ note: text })
    expect(writeCondition(readCondition('wind', text))).toBe(text)
  })

  it('gives a light no direction', () => {
    expect(readCondition('light', 'sunny from N')).toEqual({ note: 'sunny from N' })
    expect(readCondition('light')).toEqual({ note: '' })
  })
})
