import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import { disciplinesOf, usesOf } from '../src/index.ts'

const zero = si<'length'>(0)
const group = (shots: number, more: Partial<Group> = {}): Group => ({
  id: 'g',
  name: '',
  aim: { x: zero, y: zero },
  shots: Array.from({ length: shots }, () => ({ x: zero, y: zero })),
  ...more,
})
const session = (date: string, ...groups: Group[]): Session => ({ id: date, date, groups })
const weaponOf = (g: Group) => [g.weaponId]

it('counts a session once, its misses too, and no group without a shot', () => {
  const a = { weaponId: 'a' }
  const sessions = [
    session('2026-05-02', group(5, a), group(4, { ...a, misses: 1 })),
    session('2026-03-01', group(3, a)),
    session('2026-06-01', group(0, a), group(0, { weaponId: 'never' }), group(9)),
  ]
  expect([...usesOf(sessions, weaponOf)]).toEqual([['a', { sessions: 2, shots: 13, last: '2026-05-02' }]])
})

it('gives the one used last first, and of one day that with more shots', () => {
  const sessions = [
    session('2026-05-02', group(5, { weaponId: 'few' }), group(6, { weaponId: 'more' })),
    session('2026-04-01', group(50, { weaponId: 'old' })),
    session('2026-06-01', group(1, { weaponId: 'new' })),
  ]
  expect([...usesOf(sessions, weaponOf).keys()]).toEqual(['new', 'more', 'few', 'old'])
})

it('counts a group once for a federation that has both its discipline and its face', () => {
  const uses = usesOf([session('2026-05-02', group(5))], () => ['dsb', 'dsb', undefined])
  expect([...uses]).toEqual([['dsb', { sessions: 1, shots: 5, last: '2026-05-02' }]])
})

it('counts a stage for the discipline that it is as well, and the rest of the match for the match alone', async () => {
  const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
  const kombi = disciplines.find((d) => d.targets.some((x) => x.alsoScoredAs !== undefined && x.shots === 20))
  const part = kombi?.targets.find((x) => x.alsoScoredAs !== undefined)
  const other = kombi?.targets.find((x) => x.faceId !== part?.faceId)
  if (!kombi || !part?.alsoScoredAs || !other) throw new Error('no such match')
  const on = (faceId: string, shots: number) =>
    group(shots, { faceId, disciplineId: kombi.id, cartridgeId: '38-special', distance: si(25) })
  const sessions = [session('2026-05-02', on(part.faceId, 20), on(other.faceId, 5))]
  const uses = usesOf(
    sessions,
    disciplinesOf({ format: 'shotbook', version: 11, sessions }, { faces, disciplines, cartridges }),
  )
  expect(uses.get(kombi.id)?.shots).toBe(25)
  expect(uses.get(part.alsoScoredAs)?.shots).toBe(20)
})
