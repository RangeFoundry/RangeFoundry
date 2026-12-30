import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  differingAmmunition,
  inOldestVersion,
  listedId,
  lotsOf,
  newGroup,
  type OwnAmmunition,
  offered,
  ownAmmunition,
  type Session,
  type ShotbookFile,
  shotbookFileSchema,
  suggestionSources,
  suggestionsFor,
  withGroupSetup,
  withLot,
  withNextSetup,
  withOthers,
  withOwn,
  withOwnAmmunition,
  withoutOwnAmmunition,
  withSetupAt,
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

  // so does the lot of one of the list; typed letter by letter, it holds for the next group too
  const id = listedId('a')
  const listed: Session = { ...session, ammunitionId: id, groups: [{ ...newGroup('g', 'G'), ammunitionId: id }] }
  const typed = (from: Session, lot: string) => withNextSetup(from, withSetupAt(from, 'g', { ammunitionId: id, lot }))
  const noted = typed(typed(listed, 'L'), 'L7')
  expect(noted).toMatchObject({ lot: 'L7', groups: [{ lot: 'L7' }] })
  expect(typed(typed(listed, 'L'), '')).toEqual(listed)
  const changed = withShared(noted, 'ammunitionId', listedId('b'))
  expect(JSON.stringify(changed)).not.toContain('lot')
  expect(withSetupOf(changed, noted)).toEqual(noted)
  // for all groups, but for one that had another lot when the sheet opened
  const apart = {
    ...noted,
    groups: ['L7', 'X', 'L7'].map((lot, i) => ({ ...newGroup(`${i}`, ''), ammunitionId: id, lot })),
  }
  const lotted = (from: Session, lot: string) => withLot(from, { ammunitionId: id, lot }, apart)
  const all = lotted(lotted(apart, 'M'), 'M8')
  expect([all, ...all.groups].map((x) => x.lot)).toEqual(['M8', 'M8', 'X', 'M8'])
  // that of other ammunition is offered with it or not at all, and never set on this one
  const foreign = { weaponId: 'w', ammunitionId: listedId('b'), lot: 'B9' }
  expect(offered(foreign, { leftOpen: ['weaponId'] })).toEqual({ ammunitionId: foreign.ammunitionId, lot: 'B9' })
  expect(offered(foreign, { leftOpen: ['ammunitionId'] })).toEqual({ weaponId: 'w' })
  expect(withLot(apart, foreign)).toBe(apart)
})

it('ammunition says its cartridge, and is suggested until it is deleted', () => {
  const next = newGroup('n', 'N')
  const session: Session = { id: 's', date: '2026-12-28', ammunitionId: 'a', groups: [group, next] }
  const file: ShotbookFile = withOwnAmmunition({ format: 'shotbook', version: 10, sessions: [session] }, own)
  expect(suggestionsFor(file, session, next)).toMatchObject({ ammunitionId: 'a' })
  const set = { ...next, ammunitionId: 'a' }
  expect(suggestionsFor(file, session, set).cartridgeId).toBe('c')
  expect(suggestionSources(file, session, set).cartridgeId).toBe('ammunition')
  expect(suggestionsFor(withoutOwnAmmunition(file, 'a'), session, next)).toEqual({})
})

const file = (ammunition: OwnAmmunition): ShotbookFile => ({
  format: 'shotbook',
  version: 10,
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

  // batches go by their name, and one more is no other value
  const [batch, more] = [{ lot: 'December', powderLot: 'P1' }, { lot: 'Summer' }]
  const batched = { ...whole, batches: [batch] }
  const theirs = { ...whole, batches: [{ lot: 'december ', powderLot: 'P1', loaded: 50 }, more] }
  expect(withOwn(file(batched), file(theirs)).ammunition).toEqual([
    { ...whole, batches: [{ ...batch, loaded: 50 }, more] },
  ])
  for (const [a, b] of [[batched, theirs] as const, [theirs, batched] as const])
    expect(differingAmmunition(file(a), file(b))).toEqual([])
  expect(differingAmmunition(file(batched), file({ ...whole, batches: [{ ...batch, powderLot: 'P2' }] }))).toEqual([
    batched,
  ])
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
  const used = withOwnAmmunition({ format: 'shotbook', version: 10, sessions: [session] }, listed)
  expect(suggestionsFor(used, session, next)).toMatchObject({ ammunitionId: listed.id })
  expect(ownAmmunition(used)).toEqual([])
  // a name corrected in the list is no value of the user's
  expect(differingAmmunition(used, file({ ...listed, name: 'Corrected' }))).toEqual([])
  expect(inOldestVersion(used)).toMatchObject({ version: 8, ammunition: [listed] })
  expect(inOldestVersion({ ...used, sessions: [] })).not.toHaveProperty('ammunition')

  // with a lot, which goes along with it, and which only version 9 knows
  const [first] = session.groups
  const lotted = { ...session, lot: 'L7', groups: [{ ...newGroup('g', 'G'), ...first, lot: 'L7' }, next] }
  const noted = { ...used, sessions: [lotted] }
  expect(suggestionsFor(noted, lotted, next)).toEqual({ ammunitionId: listed.id, lot: 'L7' })
  const given = { groupId: 'g', before: session, values: { ammunitionId: listed.id } }
  expect(withOthers(lotted, given).session.groups[1]).toMatchObject({ ammunitionId: listed.id, lot: 'L7' })
  expect(lotsOf(noted, listed.id)).toEqual(['L7'])
  expect(inOldestVersion(noted).version).toBe(9)
  expect(shotbookFileSchema.parse({ ...inOldestVersion(noted), version: 10 })).toEqual(noted)
  // so is what a session tries
  const tried: ShotbookFile = { ...file(own), sessions: [{ id: 's', date: '2026-12-29', test: 'ladder', groups: [] }] }
  expect(inOldestVersion(tried).version).toBe(9)
  expect(shotbookFileSchema.parse({ ...inOldestVersion(tried), version: 10 })).toEqual(tried)
  // bought ammunition of the user's own has its lot itself
  const twice = {
    ...noted,
    ammunition: [{ ...own, kind: 'factory' as const }],
    sessions: [{ ...lotted, ammunitionId: 'a', groups: [] }],
  }
  expect(shotbookFileSchema.parse(twice).sessions[0]).not.toHaveProperty('lot')
})
