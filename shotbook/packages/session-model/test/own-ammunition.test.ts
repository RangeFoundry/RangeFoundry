import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  differingAmmunition,
  inOldestVersion,
  listedId,
  newGroup,
  type OwnAmmunition,
  ownAmmunition,
  type Session,
  type ShotbookFile,
  suggestionSources,
  suggestionsFor,
  withGroupSetup,
  withOwn,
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

const file = (ammunition: OwnAmmunition): ShotbookFile => ({
  format: 'shotbook',
  version: 8,
  sessions: [],
  ammunition: [ammunition],
})

it('a load passed on later fills what is missing here and overwrites nothing', () => {
  const load = { powder: 'P', charge: si<'mass'>(0.0027), overallLength: si<'length'>(0.071) }
  const whole = { ...own, bullet: 'HP', lot: '7', load }
  expect(withOwn(file(own), file(whole)).ammunition).toEqual([whole])
  expect(differingAmmunition(file(own), file(whole))).toEqual([])
  // a poorer one takes nothing away
  const here = file(whole)
  expect(withOwn(here, file(own))).toBe(here)
  expect(differingAmmunition(here, file(own))).toEqual([])
  // another charge, and the length said the other way
  const other = { powder: 'P', charge: si<'mass'>(0.0028), baseToOgive: si<'length'>(0.055), primer: 'Z' }
  const joined = withOwn(here, file({ ...own, load: other }))
  expect(joined.ammunition).toEqual([{ ...whole, load: { ...load, primer: 'Z' } }])
  expect(differingAmmunition(here, file({ ...own, load: other }))).toEqual([whole])
  expect(differingAmmunition(here, file({ ...own, load: { baseToOgive: other.baseToOgive } }))).toEqual([whole])
})

it('ammunition of the list is suggested for the next group, is nobody’s own, and goes with its last group', () => {
  const listed: OwnAmmunition = { id: listedId('x'), name: 'Factory', kind: 'factory', cartridgeId: 'c', retired: true }
  const next = newGroup('n', 'N')
  const session: Session = {
    id: 's',
    date: '2026-12-29',
    ammunitionId: listed.id,
    groups: [{ ...newGroup('g', 'G'), ammunitionId: listed.id }, next],
  }
  const used = withOwnAmmunition({ format: 'shotbook', version: 8, sessions: [session] }, listed)
  expect(suggestionsFor(used, session, next)).toMatchObject({ ammunitionId: listed.id })
  expect(ownAmmunition(used)).toEqual([])
  // a name corrected in the list is no value of the user's
  expect(differingAmmunition(used, file({ ...listed, name: 'Corrected' }))).toEqual([])
  expect(inOldestVersion(used)).toMatchObject({ version: 8, ammunition: [listed] })
  expect(inOldestVersion({ ...used, sessions: [] })).not.toHaveProperty('ammunition')
})
