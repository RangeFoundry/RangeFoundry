import { beforeEach, expect, it } from 'vitest'
import { fileReminder, noteFile } from '../src/last-file.ts'

const day = 24 * 3600 * 1000
const now = Date.UTC(2026, 11, 27)
const ago = (days: number) => now - days * day

beforeEach(() => localStorage.clear())

it.each([
  ['no file yet', {}, true],
  ['a file 27 days ago', { fileAt: ago(27) }, false],
  ['a file 28 days ago', { fileAt: ago(28) }, true],
  ['an old file that holds the sessions as they are', { fileAt: ago(90), fileHolds: ago(1) }, false],
  ['an old file, changed since', { fileAt: ago(90), fileHolds: ago(80) }, true],
  ['Later 27 days ago', { fileAt: ago(90), fileLater: ago(27) }, false],
  ['a file a year ahead, of a wrong clock', { fileAt: ago(-365) }, true],
  ['Later in another tab, a moment ahead', { fileLater: now + 5000 }, false],
  ['Later 28 days ago', { fileAt: ago(90), fileLater: ago(28) }, true],
])('reminds of a file: %s', (_, kept, isDue) => {
  for (const [key, at] of Object.entries(kept)) localStorage.setItem(`shotbook.${key}`, String(at))
  expect(fileReminder(new Date(ago(1)), now).isDue).toBe(isDue)
})

it('tells the day of the last file', () => {
  expect(fileReminder(new Date(now), now).last).toBeUndefined()
  noteFile(ago(40))
  expect(fileReminder(new Date(now), now)).toMatchObject({ last: new Date(ago(40)), isDownload: false })
  noteFile(ago(30), true)
  expect(fileReminder(new Date(now), now)).toMatchObject({ last: new Date(ago(30)), isDownload: true })
})
