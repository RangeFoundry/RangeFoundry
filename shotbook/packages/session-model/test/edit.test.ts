import { si } from '@rangefoundry/units'
import { describe, expect, it, vi } from 'vitest'
import { inGroup, newGroup, newId, newSession, today, withField, withVelocities } from '../src/index.ts'

describe('edits', () => {
  it('makes version 4 ids without crypto.randomUUID, as over plain http', () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
    try {
      const ids = Array.from({ length: 50 }, newId)
      for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      expect(new Set(ids).size).toBe(ids.length)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('writes today in the local time zone', () => {
    expect(today(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05')
  })

  it('changes one group and keeps the rest', () => {
    const session = { ...newSession('s'), groups: [newGroup('a', 'Group 1'), newGroup('b', 'Group 2')] }
    const next = inGroup(session, 'b', (g) => ({ ...g, name: 'Ladder' }))
    expect(next.groups.map((g) => g.name)).toEqual(['Group 1', 'Ladder'])
    expect(session.groups[1]?.name).toBe('Group 2')
  })

  it('drops an optional field set to empty text or undefined', () => {
    const s = newSession('s')
    expect(withField(s, 'place', 'Range 3').place).toBe('Range 3')
    expect('place' in withField({ ...s, place: 'x' }, 'place', '')).toBe(false)
    expect('notes' in withField({ ...s, notes: 'x' }, 'notes', undefined)).toBe(false)
  })

  it('keeps no empty list of velocities', () => {
    const velocities = [{ velocity: si<'velocity'>(800) }]
    const group = withVelocities(newGroup('a', 'Group 1'), velocities)
    expect(group.velocities).toEqual(velocities)
    expect(withVelocities(group, [])).toStrictEqual(newGroup('a', 'Group 1'))
  })
})
