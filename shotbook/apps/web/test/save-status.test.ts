import { describe, expect, it } from 'vitest'
import { type SaveState, type SaveStatusKind, saveStatusOf } from '../src/save-status.ts'

/** A session the browser holds, in no file. */
const stored: SaveState = {
  loaded: true,
  on: true,
  savingSince: undefined,
  failed: false,
  holdsWork: true,
  fileName: undefined,
  dirty: true,
  downloaded: false,
}
const inFile = { fileName: 'a.json', dirty: false }
const changed = { fileName: 'a.json', dirty: true }

describe('saveStatusOf', () => {
  it.each<[string, Partial<SaveState>, SaveStatusKind]>([
    ['the stored copy is being read', { loaded: false, savingSince: 0 }, 'none'],
    ['no session', { holdsWork: false, dirty: false }, 'none'],
    ['the last session deleted', { holdsWork: false }, 'none'],
    ['the last session deleted, a file has it', { holdsWork: false, ...changed }, 'changedSince'],
    ['stored', {}, 'stored'],
    ['stored and in a file', inFile, 'savedTo'],
    ['stored and changed since the file', changed, 'changedSince'],
    ['stored, and a download was started', { downloaded: true }, 'downloaded'],
    ['not stored, but a download was started', { failed: true, downloaded: true }, 'downloaded'],
    ['a save began just now', { savingSince: 901 }, 'stored'],
    ['the first session is being stored', { savingSince: 901, holdsWork: false }, 'none'],
    ['a save takes long', { savingSince: 900 }, 'saving'],
    ['the first save takes long', { savingSince: 900, holdsWork: false }, 'saving'],
    ['a save takes long, in a file', { savingSince: 0, ...inFile }, 'saving'],
    ['a save takes long, changed since the file', { savingSince: 0, ...changed }, 'saving'],
    ['failed', { failed: true }, 'notSaved'],
    ['failed, no session', { failed: true, holdsWork: false }, 'notSaved'],
    ['failed, in a file', { failed: true, ...inFile }, 'savedTo'],
    ['failed, changed since the file', { failed: true, ...changed }, 'notSaved'],
    ['failed and pending', { failed: true, savingSince: 0 }, 'notSaved'],
    ['off', { on: false }, 'notSaved'],
    ['off, in a file', { on: false, failed: true, ...inFile }, 'savedTo'],
    ['off, in a file, nothing will end the save', { on: false, savingSince: 0, ...inFile }, 'savedTo'],
    ['off, changed since the file', { on: false, ...changed }, 'notSaved'],
  ])('%s', (_, state, status) => {
    expect(saveStatusOf({ ...stored, ...state }, 1000)).toBe(status)
  })

  it('shows one slow save, its end at once, and no fast save while typing goes on', () => {
    // a save of 600 ms, then a key every 150 ms with a save of 40 ms
    const saves = [[0, 600], ...Array.from({ length: 30 }, (_, i) => [650 + i * 150, 690 + i * 150])]
    const seen: string[] = []
    for (let now = 0; now < 5500; now += 10) {
      const save = saves.find(([from = 0, to = 0]) => from <= now && now < to)
      const status = saveStatusOf({ ...stored, savingSince: save?.[0] }, now)
      if (seen.at(-1) !== status) seen.push(status)
    }
    expect(seen).toEqual(['stored', 'saving', 'stored'])
  })
})
