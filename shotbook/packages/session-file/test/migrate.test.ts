import { readFileSync } from 'node:fs'
import { fileVersion } from '@rangefoundry/session-model'
import { expect, it } from 'vitest'
import { parseShotbook, serialiseShotbook } from '../src/index.ts'
import { migrate } from '../src/migrate.ts'

// Two made-up steps: version 1 to 2 renames `sessions` to `entries`, version 2 to 3 adds `units`.
const steps = [
  ({ sessions, ...rest }: Record<string, unknown>) => ({ ...rest, entries: sessions }),
  (data: Record<string, unknown>) => ({ ...data, units: 'si' }),
]

it('runs every step from the file version on, and sets each new version', () => {
  expect(migrate({ format: 'shotbook', version: 1, sessions: [] }, steps)).toEqual({
    format: 'shotbook',
    version: 3,
    entries: [],
    units: 'si',
  })
  expect(migrate({ format: 'shotbook', version: 2, entries: [] }, steps)).toEqual({
    format: 'shotbook',
    version: 3,
    entries: [],
    units: 'si',
  })
})

it('leaves a file of the latest version as it is', () => {
  const file = { format: 'shotbook', version: 3, entries: [] }
  expect(migrate(file, steps)).toBe(file)
  expect(() => migrate({ ...file, version: 4 }, steps)).toThrow('This app reads up to 3.')
})

it('ends at the file version of the model', () => {
  expect(migrate({ format: 'shotbook', version: 1, sessions: [] })).toMatchObject({ version: fileVersion })
})

/** Each file was written by the app that first wrote its version, with every field that version has. */
it.each([5, 6, 7, 8, 9, 10, 11])(
  'opens a version %i file, and writes it in that version again with the same content',
  (v) => {
    const text = readFileSync(new URL(`./fixtures/v${v}.shotbook.json`, import.meta.url), 'utf8')
    expect(JSON.parse(serialiseShotbook(parseShotbook(text)))).toEqual(JSON.parse(text))
  },
)

it('a hole read from a photo that no shot leaves is dropped, and the file opens', () => {
  const text = readFileSync(new URL('./fixtures/v11.shotbook.json', import.meta.url), 'utf8')
  const holesIn = (size: string) =>
    parseShotbook(text.replace('"holeFromPhoto": 0.00903', `"holeFromPhoto": ${size}`)).sessions.flatMap((s) =>
      s.groups.flatMap((g) => g.holeFromPhoto ?? []),
    )
  expect(['0.00903', '1e9', '0', '"9 mm"'].map(holesIn)).toEqual([[0.00903], [], [], []])
})
