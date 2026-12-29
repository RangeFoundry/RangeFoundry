import {
  type Discipline,
  disciplineChoice,
  distanceText,
  findById,
  loadDisciplines,
  loadFederations,
  loadTargetFaces,
} from '@rangefoundry/range-catalog'
import { newGroup, newSession, type Session, type Setup, withShared } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { withCommon } from '../src/SessionDetails.tsx'
import { offerOf, setupOf, shotBefore } from '../src/setup.ts'
import { sharedIn } from '../src/use-own-choice.ts'

const session = (id: string, date: string, over: Partial<Session>): Session => ({ ...newSession(id), date, ...over })

const at = (id: string, faceId: string) => ({ ...newGroup(id, id), faceId })

it('knows what the groups of other sessions were shot with', () => {
  const now = session('now', '2026-06-02', { cartridgeId: 'x', groups: [at('a', 'f1'), at('b', 'f2')] })
  const old = session('old', '2026-06-01', { groups: [{ ...at('c', 'f3'), distance: si<'length'>(25) }] })
  const file = { format: 'shotbook' as const, version: 9 as const, sessions: [now, old] }
  expect(shotBefore(file, now)).toEqual([{ faceId: 'f3', distance: 25 }])
  // the cartridge of the session is only suggested to a group
  expect(setupOf(now, now.groups[1])).toEqual({ faceId: 'f2' })
  expect(setupOf(now)).toEqual({ cartridgeId: 'x' })
})

it('says for all groups only what all of them have, and what was just set for all', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((id) => ({ ...newGroup(id, id), cartridgeId: 'c' }))
  if (!a || !b || !c) throw new Error('no groups')
  const opened = session('s', '2026-06-01', { groups: [{ ...a, ammunitionId: 'm' }, b] })
  expect(sharedIn(withCommon(opened))).toMatchObject({ cartridgeId: 'c' })
  expect(sharedIn(withCommon(opened)).ammunitionId).toBeUndefined()
  // another one goes to those without their own; it stays in the open sheet though not all have it
  const apart = { ...opened, groups: [...opened.groups, { ...c, ammunitionId: 'own' }] }
  const set = withShared(apart, 'ammunitionId', 'new', apart)
  expect(set.groups.map((g) => g.ammunitionId)).toEqual(['new', 'new', 'own'])
  expect(sharedIn(withCommon(set, apart), apart).ammunitionId).toBe('new')
  expect(sharedIn(withCommon(set)).ammunitionId).toBeUndefined()
})

describe('the discipline list', () => {
  it('tells every two disciplines apart by name, federation, distance and number', async () => {
    const [disciplines, federations] = await Promise.all([loadDisciplines(), loadFederations()])
    const choices = disciplines.map((d) =>
      disciplineChoice(d, findById(federations, d.federation)?.abbreviation ?? d.federation),
    )
    expect(new Set(choices.map((c) => `${c.name} ${c.detail}`)).size).toBe(disciplines.length)
  })

  it('writes the distance as the rule book does', () => {
    expect(distanceText({ value: 300_000, unit: 'm' })).toBe('300 m')
    expect(distanceText({ value: 91_440, unit: 'yd' })).toBe('100 yd')
  })
})

const discipline = (faces: string[]): Discipline => ({
  id: 'd',
  name: 'D',
  federation: 'f',
  distance: { value: 300_000, unit: 'm' },
  targets: faces.map((faceId) => ({ faceId, eventId: 'e' })),
})

describe('picking a discipline', () => {
  const now: Setup = { faceId: 'mine', distance: si(100) }

  it('offers the distance and the only face, where they differ', () => {
    expect(offerOf(discipline(['f1', 'f1']), now, true)).toEqual({ distance: 300, faceId: 'f1' })
    expect(offerOf(discipline(['f1', 'f2']), now, true)).toEqual({ distance: 300 })
    expect(offerOf(discipline(['f1']), now, false)).toEqual({ distance: 300 })
    // suggested where they stand
    expect(offerOf(discipline(['f1']), {}, true)).toBeUndefined()
    expect(offerOf(discipline(['mine']), { ...now, distance: si(300) }, true)).toBeUndefined()
  })

  it('offers no distance of a discipline that is shot at several', async () => {
    const [disciplines, faces] = await Promise.all([loadDisciplines(), loadTargetFaces()])
    const several = disciplines.find((d) => d.id === 'bds-1201')
    expect(several && offerOf(several, now, false, faces)).toBeUndefined()
  })
})
