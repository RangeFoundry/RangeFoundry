import { readFileSync } from 'node:fs'
import {
  emptyShotbookFile,
  type FieldRule,
  fields,
  groupSchema,
  newGroup,
  type OwnAmmunition,
  type OwnFace,
  ownAmmunitionSchema,
  ownFaceSchema,
  ownWeaponSchema,
  type Session,
  sessionSchema,
} from '@rangefoundry/session-model'
import { describe, expect, it } from 'vitest'
import {
  hidesLoads,
  oneSession,
  parseShotbook,
  sameSession,
  serialiseShotbook,
  sessionFileName,
  sessionToAdd,
  withAdded,
} from '../src/index.ts'

const sessionOf = (id: string): Session =>
  sessionSchema.parse({
    id,
    date: '2026-11-14',
    place: 'Club range',
    distance: 100,
    groups: [{ id: 'a', name: 'Group 1', aim: { x: 0, y: 0 }, shots: [] }],
  })

const face = (id: string): OwnFace =>
  ownFaceSchema.parse({ id, name: id, rings: [{ value: 10, diameter: 0.05 }], blackDiameter: 0.05 })

it('passes on ammunition without its load, lot and note, and says so, unless it is told to keep them', () => {
  const load = { powder: 'P', charge: 0.00274 }
  const known = ownAmmunitionSchema.parse({ id: 'a', name: 'My load', kind: 'load', bulletWeight: 0.0109 })
  const bought = ownAmmunitionSchema.parse({ id: 'b', name: 'Match', kind: 'factory', bullet: 'HP' })
  const ammunition: OwnAmmunition[] = []
  for (const own of [
    { ...known, bullet: 'HP', load, lot: '7', notes: 'Mine' },
    { ...bought, lot: '8' },
  ])
    ammunition.push(ownAmmunitionSchema.parse(own))
  const group = { ...newGroup('g', 'G'), ammunitionId: 'a' }
  const changed = groupSchema.parse({ ...group, loadChange: { charge: 0.00275 } })
  const session = { ...sessionOf('s'), ammunitionId: 'b', groups: [changed] }
  expect(hidesLoads(session, { ammunition })).toBe(true)
  const passed = oneSession(session, { ammunition })
  expect(passed.ammunition).toEqual([known, bought])
  expect(passed.sessions[0]?.groups).toEqual([group])
  const whole = oneSession(session, { ammunition }, true)
  expect(whole).toMatchObject({ ammunition, sessions: [session] })
  expect(hidesLoads({ ...session, groups: [group] }, { ammunition: [known, bought] })).toBe(false)
  // that of the list of the app becomes nobody's own
  const listed = ownAmmunitionSchema.parse({ ...bought, id: 'list:b', retired: true })
  expect(oneSession({ ...session, ammunitionId: 'list:b' }, { ammunition: [listed] }).ammunition).toEqual([listed])
  // and its lot stays with the user
  const noted = {
    ...session,
    ammunitionId: 'list:b',
    lot: '9',
    groups: [{ ...group, ammunitionId: 'list:b', lot: '9' }],
  }
  expect(hidesLoads(noted, { ammunition: [listed] })).toBe(true)
  expect(JSON.stringify(oneSession(noted, { ammunition: [listed] }))).not.toContain('"lot"')
  expect(oneSession(noted, { ammunition: [listed] }, true).sessions).toEqual([noted])
})

it('the file of one session takes along the weapon it was shot with, without the note on it', () => {
  const weapon = ownWeaponSchema.parse({ id: 'w', name: 'Club rifle', cartridgeId: '308-win', click: 0.0001 })
  const weapons = [
    { ...weapon, notes: 'Mine' },
    { id: 'x', name: 'Other' },
  ]
  expect(oneSession({ ...sessionOf('s'), weaponId: 'w' }, { weapons }).weapons).toEqual([weapon])
})

/** The keys of `entry` that the table holds back. */
const heldBack = (rules: Readonly<Record<string, FieldRule>>, entry: object = {}) =>
  Object.keys(entry).filter((key) => rules[key]?.passedOn !== 'always')

describe('a session with every value of version 10', () => {
  const file = parseShotbook(readFileSync(new URL('./fixtures/v10.shotbook.json', import.meta.url), 'utf8'))
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  it('is passed on without what the table of fields holds back, with the weapon of its day', () => {
    const { sessions, weapons = [], ammunition = [] } = oneSession(session, file)
    const [passed] = sessions
    const own = ammunition.filter((a) => a.kind === 'load')
    expect(own.length).toBeGreaterThan(0)
    expect([
      ...heldBack(fields.session, passed),
      ...(passed?.groups ?? []).flatMap((g) => heldBack(fields.group, g)),
      ...weapons.flatMap((w) => heldBack(fields.weapon, w)),
      ...own.flatMap((a) => heldBack(fields.ammunition, a)),
    ]).toEqual([])
    // shot before the change of 20 December
    expect(weapons.find((w) => w.id === 'w1')).toEqual({
      id: 'w1',
      name: 'Rifle 1',
      cartridgeId: '308-win',
      click: 0.0001,
      barrelLength: 0.61,
      twist: 0.3,
      optic: 'Example 5-25×56',
      variant: 'left-hand',
    })
  })

  it('goes with its load and the one batch it was shot from, when the user says so', () => {
    const { ammunition = [] } = oneSession(session, file, true)
    const [batch] = file.ammunition?.[0]?.batches ?? []
    expect(ammunition[0]).toEqual({ ...file.ammunition?.[0], batches: [batch] })
  })
})

describe('one session in a file', () => {
  const session = sessionOf('s')

  it('holds only that session, in the version of this app', () => {
    const text = serialiseShotbook(oneSession(session))
    expect(JSON.parse(text)).toEqual({ format: 'shotbook', version: 5, sessions: [session] })
    expect(parseShotbook(text).sessions).toEqual([session])
  })

  it('takes along the own faces of its groups and no other, and offers them to who opens it', () => {
    const [group] = session.groups
    if (!group) throw new Error('fixture')
    const groups = [
      { ...group, faceId: 'own' },
      { ...group, id: 'b', suggestedFaceId: 'seen' },
    ]
    const faces = [{ ...face('own'), retired: { next: 'new' } }, face('new'), face('seen')]
    const text = serialiseShotbook(oneSession({ ...session, groups }, { faces }))
    expect(parseShotbook(text).faces).toEqual([face('own'), face('seen')])
  })

  it('is added beside the others, under a new id and as a copy when its own is taken', () => {
    const one = oneSession(session)
    expect(withAdded(one, sessionOf('b'), 'free', 'Copy').sessions.map((s) => s.id)).toEqual(['s', 'b'])
    const both = withAdded(one, session, 'free', 'Copy').sessions
    expect(both[0]).toBe(session)
    expect(both[1]).toEqual({ ...session, id: 'free', name: 'Copy' })
    const named = { ...session, name: 'Load A' }
    expect(withAdded(one, named, 'free', 'Copy').sessions[1]?.name).toBe('Load A (Copy)')
    expect(() => serialiseShotbook(withAdded(one, session, 'free', 'Copy'))).not.toThrow()
  })

  it.each([
    [{ place: 'Club range' }, '2026-11-14 Club range'],
    [{ place: undefined }, '2026-11-14'],
    [{ place: ' ../Halle 3: "Süd"\n' }, '2026-11-14 .. Halle 3 Süd'],
    [{ place: 'x'.repeat(200) }, `2026-11-14 ${'x'.repeat(60)}`],
    [{ place: 'Club range', name: 'Load A' }, '2026-11-14 Load A'],
    // an emoji of one character in two halves, and one of three people
    [{ place: `${'x'.repeat(59)}🎯` }, `2026-11-14 ${'x'.repeat(59)}`],
    [{ place: `${'x'.repeat(58)}🎯` }, `2026-11-14 ${'x'.repeat(58)}🎯`],
    [{ place: `${'x'.repeat(55)}👨‍👩‍👧` }, `2026-11-14 ${'x'.repeat(55)}`],
    [{ place: 'Range 👨‍👩‍👧' }, '2026-11-14 Range 👨‍👩‍👧'],
  ])('is named by its date, and its name or place: %j', (over, name) => {
    const { place: _, ...rest } = session
    expect(
      sessionFileName({
        ...rest,
        ...(over.place === undefined ? {} : { place: over.place }),
        ...('name' in over && { name: over.name }),
      }),
    ).toBe(`${name} ${session.id.slice(-4)}.shotbook.json`)
  })
})

describe('the file names of several sessions', () => {
  it('differ also for the same day and place, whatever other sessions there are', () => {
    expect(sessionFileName(sessionOf('0c1d-5e6f'))).toBe('2026-11-14 Club range 5e6f.shotbook.json')
    expect(sessionFileName(sessionOf('0c1d-7a8b'), '.csv')).toBe('2026-11-14 Club range 7a8b.csv')
    // an id of another app
    expect(sessionFileName(sessionOf('a/:🎯'))).toBe('2026-11-14 Club range 🎯.shotbook.json')
  })
})

describe('sameSession', () => {
  it('compares what two sessions hold, not the order of the fields', () => {
    const { date, ...rest } = sessionOf('a')
    expect(sameSession(sessionOf('a'), { ...rest, date })).toBe(true)
    expect(sameSession(sessionOf('a'), { ...sessionOf('a'), notes: 'x' })).toBe(false)
  })
})

const file = (...ids: string[]) => ({ ...emptyShotbookFile(), sessions: ids.map(sessionOf) })

describe('the session that opening a file adds', () => {
  it('is the only one of the file, when there are others here', () => {
    expect(sessionToAdd(file('b'), file('a'))?.id).toBe('b')
    expect(sessionToAdd(file('b'), file())).toBeUndefined()
    expect(sessionToAdd(file('b', 'c'), file('a'))).toBeUndefined()
    expect(sessionToAdd(file(), file('a'))).toBeUndefined()
  })
})
