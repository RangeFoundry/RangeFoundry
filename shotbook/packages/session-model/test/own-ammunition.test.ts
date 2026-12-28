import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  newGroup,
  type OwnAmmunition,
  type Session,
  type ShotbookFile,
  suggestionSources,
  suggestionsFor,
  withGroupSetup,
  withOwnAmmunition,
  withoutOwnAmmunition,
  withSetupOf,
  withShared,
} from '../src/index.ts'

const own: OwnAmmunition = { id: 'a', name: 'My load', kind: 'load', cartridgeId: 'c' }
const group = { ...newGroup('g', 'G'), ammunitionId: 'a', loadChange: { charge: si<'mass'>(0.0027) } }

it('a changed load goes with its ammunition, and Undo brings both back', () => {
  expect(withGroupSetup(group, { distance: si(100), ammunitionId: 'a' }).loadChange).toBe(group.loadChange)
  expect(withGroupSetup(group, { ammunitionId: 'b' })).not.toHaveProperty('loadChange')
  const session: Session = { id: 's', date: '2026-12-28', ammunitionId: 'a', groups: [group] }
  const other = withShared(session, 'ammunitionId', 'b')
  expect(other.groups[0]).not.toHaveProperty('loadChange')
  expect(withSetupOf(other, session)).toEqual(session)
})

it('ammunition says its cartridge, and is suggested until it is deleted', () => {
  const next = newGroup('n', 'N')
  const session: Session = { id: 's', date: '2026-12-28', ammunitionId: 'a', groups: [group, next] }
  const file: ShotbookFile = withOwnAmmunition({ format: 'shotbook', version: 8, sessions: [session] }, own)
  expect(suggestionsFor(file, session, next)).toMatchObject({ ammunitionId: 'a' })
  const set = { ...next, ammunitionId: 'a' }
  expect(suggestionsFor(file, session, set).cartridgeId).toBe('c')
  expect(suggestionSources(file, session, set).cartridgeId).toBe('ammunition')
  expect(suggestionsFor(withoutOwnAmmunition(file, 'a'), session, next)).toEqual({})
})
