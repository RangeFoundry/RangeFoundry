import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  batchOf,
  canBeOn,
  type FieldRule,
  fields,
  inOldestVersion,
  isLotTaken,
  listedId,
  newGroup,
  type OwnAmmunition,
  type OwnWeapon,
  type Session,
  type ShotbookFile,
  shotbookFileSchema,
  suggestionsFor,
  valuesAfter,
  type WeaponChange,
  weaponOn,
  withBatch,
  withChange,
  withNextSetup,
  withoutBatch,
  withoutChange,
  withSetupAt,
  withSetupOf,
  withShared,
} from '../src/index.ts'

const rad = si<'angle'>
const kg = si<'mass'>
const weapon: OwnWeapon = { id: 'w', name: 'Rifle' }
const load: OwnAmmunition = { id: 'a', name: 'My load', kind: 'load' }
const session: Session = { id: 's', date: '2026-12-01', groups: [] }
const fileOf = (over: Partial<ShotbookFile>): ShotbookFile => ({
  format: 'shotbook',
  version: 11,
  sessions: [],
  ...over,
})

const newIn = (rules: Readonly<Record<string, FieldRule>>) =>
  Object.keys(rules).filter((key) => rules[key]?.since === 10)

const versionOf = (over: Partial<ShotbookFile>) => inOldestVersion(fileOf(over)).version
// the version asks for the key alone
const withKey = <T extends object>(entry: T, key: string): T => ({ ...entry, [key]: 'x' })
const change = (id: string, date: string, was: WeaponChange['was'], over: Partial<WeaponChange> = {}) => ({
  id,
  date,
  parts: ['trigger' as const],
  was,
  ...over,
})
const pull = (of: OwnWeapon, date: string) => weaponOn(of, date).triggerPull
const at = (id: string, date: string, lots: (string | undefined)[], ammunitionId = 'a'): Session => ({
  id,
  date,
  ammunitionId,
  ...(lots.at(-1) !== undefined && { lot: lots.at(-1) ?? '' }),
  groups: lots.map((lot, i) => ({ ...newGroup(`${id}${i}`, ''), ammunitionId, ...(lot !== undefined && { lot }) })),
})
const december = { lot: 'December', loadedOn: '2026-12-10', powderLot: 'P1' }
const used = fileOf({
  sessions: [
    at('s', '2026-12-12', ['december ', 'Sommer', undefined, 'December']),
    at('o', '2026-12-13', ['December'], 'b'),
  ],
  ammunition: [
    { ...load, lot: 'Alt', batches: [december] },
    { ...load, id: 'b' },
  ],
})
const lotsIn = (file: ShotbookFile) => file.sessions.map((s) => [s.lot, ...s.groups.map((g) => g.lot)])

it('writes a file with any one of the new values as version 10, and without as before', () => {
  const files = [
    ...newIn(fields.weapon).map((key) => ({ weapons: [withKey(weapon, key)] })),
    ...newIn(fields.ammunition).map((key) => ({ ammunition: [withKey(load, key)] })),
    ...newIn(fields.load).map((key) => ({ ammunition: [{ ...load, load: withKey({}, key) }] })),
    ...newIn(fields.session).map((key) => ({ sessions: [withKey(session, key)] })),
    ...newIn(fields.group).map((key) => ({ sessions: [{ ...session, groups: [withKey(newGroup('g', ''), key)] }] })),
  ]
  expect(files.length).toBeGreaterThan(15)
  expect(files.filter((f) => versionOf(f) !== 10)).toEqual([])
  expect([{}, { weapons: [weapon] }, { ammunition: [load] }].map(versionOf)).toEqual([5, 6, 8])
})

describe('what a weapon was on a day', () => {
  const now = { ...weapon, triggerPull: kg(0.8), click: rad(1e-4) }
  const may = withChange(now, change('m', '2026-05-03', { triggerPull: kg(1.5), click: null }), {
    triggerPull: kg(0.8),
    click: rad(1e-4),
  })

  it('has the values from before a change until its day, and none where there was none', () => {
    expect(weaponOn(may, '2026-05-02')).toEqual({ ...may, triggerPull: 1.5, click: undefined })
    expect(weaponOn(may, '2026-05-02')).not.toHaveProperty('click')
    expect(weaponOn(may, '2026-05-03')).toMatchObject(now)
    const before = withChange(may, { ...change('m', '2026-05-03', { triggerPull: kg(1.5) }), counts: 'before' }, {})
    expect(pull(before, '2026-05-03')).toBe(1.5)
    expect(pull(before, '2026-05-04')).toBe(0.8)
    // of two on one day the last one holds
    const twice = withChange(may, change('n', '2026-05-03', { triggerPull: kg(0.8) }), { triggerPull: kg(0.5) })
    expect(['2026-05-02', '2026-05-03'].map((day) => pull(twice, day))).toEqual([1.5, 0.5])
  })

  it('keeps the values of all other days when a change is entered between two, and gets them back without it', () => {
    const later = withChange(may, change('z', '2026-09-01', { triggerPull: kg(0.8) }), { triggerPull: kg(0.3) })
    const days = ['2026-05-02', '2026-05-03', '2026-08-31', '2026-09-01', '2026-12-31']
    expect(days.map((day) => pull(later, day))).toEqual([1.5, 0.8, 0.8, 0.3, 0.3])
    const between = withChange(later, change('i', '2026-07-01', { triggerPull: kg(0.8) }), { triggerPull: kg(0.7) })
    expect([...days, '2026-06-30', '2026-07-01'].map((day) => pull(between, day))).toEqual([
      1.5, 0.8, 0.7, 0.3, 0.3, 0.8, 0.7,
    ])
    expect(valuesAfter(between, 'i')).toEqual({ triggerPull: 0.7 })
    expect(withoutChange(between, 'i')).toEqual(later)
    expect(withoutChange(later, 'z')).toEqual(may)
    // the first one: what held before it holds until the next one
    expect(['2026-05-02', '2026-08-31', '2026-09-01'].map((day) => pull(withoutChange(later, 'm'), day))).toEqual([
      1.5, 1.5, 0.3,
    ])
    // one that was empty before empties nothing
    expect(withoutChange(may, 'm')).toEqual({ ...now, triggerPull: 1.5 })
  })

  it('a change stays between its neighbours of the same value', () => {
    const optic = { ...change('o', '2026-06-01', { optic: null }), parts: ['optic' as const] }
    const all = [change('z', '2026-09-01', { triggerPull: kg(0.8) }), optic].reduce((w, c) => withChange(w, c, {}), may)
    const days = ['2026-05-02', '2026-06-01', '2026-08-31', '2026-09-01', '2026-10-01']
    expect(days.map((day) => canBeOn(all, 'm', day))).toEqual([true, true, true, false, false])
    expect(days.map((day) => canBeOn(all, 'o', day))).toEqual(days.map(() => true))
  })
})

describe('the batches of a load', () => {
  it('renames one in its groups and sessions, and no other lot', () => {
    const next = withBatch(used, 'a', { ...december, lot: 'Winter' }, 'December')
    expect(lotsIn(next)).toEqual([
      ['Winter', 'Winter', 'Sommer', undefined, 'Winter'],
      ['December', 'December'],
    ])
    const [own = load] = used.ammunition ?? []
    expect(['alt ', 'DECEMBER', 'Sommer'].map((lot) => isLotTaken(own, lot))).toEqual([true, true, false])
    expect(isLotTaken(own, 'DECEMBER', 'December')).toBe(false)
  })

  it('forgets the details of one alone, and finds its groups when it is made again', () => {
    const without = withoutBatch(used, 'a', 'December')
    expect(without.ammunition?.[0]).not.toHaveProperty('batches')
    expect(lotsIn(without)).toEqual(lotsIn(used))
    const [own = load] = withBatch(without, 'a', december).ammunition ?? []
    expect(batchOf(own, without.sessions[0]?.groups[0]?.lot)).toEqual(december)
  })

  it('a lot stays beside an own load when the file is opened again, and beside no bought ammunition of the user', () => {
    expect(lotsIn(shotbookFileSchema.parse({ ...inOldestVersion(used), version: 11 }))).toEqual(lotsIn(used))
    expect(inOldestVersion({ ...used, ammunition: [load, { ...load, id: 'b' }] }).version).toBe(10)
    const bought = { ...used, ammunition: (used.ammunition ?? []).map((a) => ({ ...a, kind: 'factory' as const })) }
    expect(lotsIn(shotbookFileSchema.parse(bought)).flat().filter(Boolean)).toEqual([])
  })

  it('offers the batch loaded since the last session, but none loaded after the day', () => {
    const newer = { ...december, lot: 'Neu', loadedOn: '2026-12-20' }
    const file = withBatch(used, 'a', newer)
    const lotOn = (date: string) => {
      const now: Session = { id: 'n', date, groups: [] }
      return suggestionsFor({ ...file, sessions: [...file.sessions.slice(0, 1), now] }, now).lot
    }
    expect(['2026-12-15', '2026-12-20'].map(lotOn)).toEqual(['December', 'Neu'])
  })
})

it('the position and the rest are shared like a lot: Undo gives each group its own back, and the last group hands them on', () => {
  const place = { position: 'prone', rest: 'bipod' }
  const shot: Session = {
    ...session,
    ...place,
    groups: [{ ...newGroup('g', ''), ...place }, { ...newGroup('h', ''), ...place, rest: 'sling' }, newGroup('i', '')],
  }
  const changed = withShared(withShared(shot, 'position', 'sitting'), 'rest', undefined)
  expect(changed.groups.map((g) => [g.position, g.rest])).toEqual([
    ['sitting', undefined],
    ['sitting', 'sling'],
    ['sitting', undefined],
  ])
  expect(withSetupOf(changed, shot)).toEqual(shot)
  const given = withNextSetup(shot, withSetupAt(shot, 'i', { position: 'kneeling' }))
  expect(given).toMatchObject({ position: 'kneeling', rest: 'bipod' })
  // nothing asks for it: a group from before has none
  expect(suggestionsFor(fileOf({ sessions: [shot] }), shot, shot.groups[2])).toEqual({})
})

it('ammunition of the list that an older app gave a lot gets the same id as ever', () => {
  const id = listedId('example-match-55')
  const stored = fileOf({
    sessions: [{ ...session, ammunitionId: id }],
    ammunition: [
      { id, name: 'Example Match 55 gr', kind: 'factory', bullet: 'FMJ', bulletWeight: kg(0.0035), lot: '7' },
    ],
  })
  expect(shotbookFileSchema.parse(stored).sessions[0]?.ammunitionId).toBe(
    'own-list:example-match-55-c2sz6yvwm48wgc9ocum3tmskv',
  )
})
