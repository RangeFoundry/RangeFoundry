import { fileVersion } from '@rangefoundry/session-model'
import { expect, it } from 'vitest'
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
  expect(() => migrate({ ...file, version: 4 }, steps)).toThrow('newer than this app reads (3)')
})

it('ends at the file version of the model', () => {
  expect(migrate({ format: 'shotbook', version: 1, sessions: [] })).toMatchObject({ version: fileVersion })
})
