import type { Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { barrelShots } from '../src/weapon-use.ts'

const origin = { x: si<'length'>(0), y: si<'length'>(0) }
const shotOn = (date: string, n: number, weaponId = 'w'): Session => ({
  id: `${date} ${weaponId}`,
  date,
  groups: [{ id: 'g', name: '', aim: origin, weaponId, shots: Array.from({ length: n }, () => origin) }],
})
const barrel = (id: string, date: string, counts?: 'before' | 'after') => ({
  id,
  date,
  parts: ['barrel' as const],
  was: {},
  ...(counts && { counts }),
})

it('counts the shots of each barrel, those of the day of the change where the user said they belong', () => {
  const sessions = [
    shotOn('2026-01-10', 1),
    shotOn('2026-03-01', 10),
    shotOn('2026-05-01', 100),
    shotOn('2026-06-01', 1000),
    shotOn('2026-06-02', 5, 'other'),
  ]
  const trigger = { ...barrel('t', '2026-05-20'), parts: ['trigger' as const] }
  const weapon = (counts?: 'before' | 'after') => ({
    id: 'w',
    changes: [barrel('a', '2026-02-01'), barrel('b', '2026-05-01', counts), trigger],
  })
  expect(barrelShots({ sessions }, { id: 'w' })).toEqual({ n: 1111, since: undefined })
  expect(barrelShots({ sessions }, weapon())).toEqual({ n: 1100, since: '2026-05-01' })
  expect(barrelShots({ sessions }, weapon('before')).n).toBe(1000)
  expect(barrelShots({ sessions }, weapon(), 'b')).toEqual({ n: 10, since: '2026-02-01' })
  expect(barrelShots({ sessions }, weapon('before'), 'b').n).toBe(110)
  expect(barrelShots({ sessions }, weapon(), 'a')).toEqual({ n: 1, since: undefined })
})
