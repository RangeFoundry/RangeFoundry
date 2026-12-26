import { describe, expect, it } from 'vitest'
import { addNote, hasNote, removeNote, type Session, usedNotes } from '../src/index.ts'

const session = (date: string, notes?: string): Session => ({
  id: date,
  date,
  groups: [],
  ...(notes !== undefined && { notes }),
})

describe('short notes in a text', () => {
  it.each([
    [undefined, 'New scope'],
    ['  ', 'New scope'],
    ['Calm day', 'Calm day; New scope'],
    ['Calm day; ', 'Calm day; New scope'],
    ['A good day.', 'A good day.\nNew scope'],
    ['Calm day\n', 'Calm day\nNew scope'],
    ['Changes:', 'Changes:\nNew scope'],
    ['New scope mounted', 'New scope mounted; New scope'],
  ])('one is added to %j', (text, all) => {
    expect(addNote(text, 'New scope')).toBe(all)
    expect(hasNote(text, 'New scope')).toBe(false)
    expect(hasNote(all, 'new scope')).toBe(true)
  })

  it.each([
    ['New scope', ''],
    ['new scope; Calm  day', 'Calm  day'],
    ['Calm day; New scope', 'Calm day'],
    ['Calm day; New scope; two\nlines', 'Calm day; two\nlines'],
    ['A good day.\nNew scope', 'A good day.'],
    ['New scope mounted', 'New scope mounted'],
    ['\n\n  Calm day; New scope', '\n\n  Calm day'],
  ])('one is taken out of %j', (text, rest) => expect(removeNote(text, 'New scope')).toBe(rest))
})

describe('the notes used before', () => {
  it('are offered up to 40 characters', () => {
    const [longest, longer] = ['x'.repeat(40), 'y'.repeat(41)]
    expect(usedNotes([session('2026-01-01', `${longest}; ${longer}`)])).toEqual([longest])
  })

  it('come back as written in the session of a day that was made last', () => {
    const [first, last] = [session('2026-01-01', 'warm barrel'), session('2026-01-01', 'Warm barrel')]
    expect(usedNotes([first, last])).toEqual(['Warm barrel'])
  })

  it('count less the longer ago they were used', () => {
    const between = Array.from({ length: 30 }, (_, i) => session(`2024-01-${String(i + 1).padStart(2, '0')}`))
    const old = ['2020-01-01', '2020-01-02'].map((d) => session(d, 'Old mount'))
    expect(usedNotes([...old, ...between, session('2026-01-01', 'New scope')])).toEqual(['New scope', 'Old mount'])
  })

  it('come back often used and recent first, as last written, without long texts', () => {
    const old = Array.from({ length: 30 }, (_, i) => session(`2024-01-${String(i + 1).padStart(2, '0')}`))
    expect(
      usedNotes([
        session('2020-01-01', 'Old mount'),
        ...old,
        session('2026-01-01', 'warm barrel; Gusts'),
        session('2026-02-01', 'Warm barrel\nThe shooter beside me had a brake and I flinched a lot'),
        session('2026-03-01', 'New scope; New scope;'),
      ]),
    ).toEqual(['Warm barrel', 'New scope', 'Gusts', 'Old mount'])
  })
})
