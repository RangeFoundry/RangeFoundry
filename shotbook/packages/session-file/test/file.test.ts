import { readFileSync } from 'node:fs'
import { emptyShotbookFile, ownWeaponSchema, type ShotbookFile, shotbookFileSchema } from '@rangefoundry/session-model'
import { describe, expect, it } from 'vitest'
import { maxFileBytes, openShotbookFile, parseShotbook, ShotbookFileError, serialiseShotbook } from '../src/index.ts'

const v1Text = readFileSync(new URL('./fixtures/v1.shotbook.json', import.meta.url), 'utf8')
const v2Text = readFileSync(new URL('./fixtures/v2.shotbook.json', import.meta.url), 'utf8')

/** The problems `run` throws with; fails when it throws anything else. */
function problemsOf(run: () => unknown): readonly string[] {
  try {
    run()
  } catch (error) {
    if (error instanceof ShotbookFileError) return error.message.split('\n')
    throw error
  }
  throw new Error('expected a ShotbookFileError')
}

describe('version 1 file', () => {
  it('opens with every field in SI units', () => {
    const file = parseShotbook(v1Text)
    expect(file.sessions.map((s) => s.id)).toEqual(['2026-12-06-a', '2026-12-13-a'])
    expect(file.sessions[0]?.conditions?.temperature).toBe(276.15)
    expect(file.sessions[0]?.groups[1]?.shots[2]).toEqual({ x: 0.094, y: -0.07, excluded: true })
    expect(file.sessions[1]?.groups[0]?.distance).toBe(50)
  })

  it('round-trips: model to file to model is equal, and the text is stable', () => {
    const file = parseShotbook(v1Text)
    const text = serialiseShotbook(file)
    expect(parseShotbook(text)).toEqual(file)
    expect(serialiseShotbook(parseShotbook(text))).toBe(text)
    expect(parseShotbook(serialiseShotbook(emptyShotbookFile()))).toEqual(emptyShotbookFile())
  })

  it('opens with the velocities of its shots in the list of the group', () => {
    const [first, second] = parseShotbook(v1Text).sessions[0]?.groups ?? []
    expect(first?.velocities).toEqual([{ velocity: 801.5, coldBore: true }, { velocity: 797.2 }, { velocity: 799.8 }])
    expect(second?.velocities).toEqual([{ velocity: 803.1 }, { velocity: 794.6 }])
  })

  it('opens from a Blob', async () => {
    // with a byte order mark, which the text of a blob leaves out
    const bytes = new TextEncoder().encode(`\uFEFF${v1Text}`)
    const { file, old } = await openShotbookFile(new Blob([bytes]))
    expect(file).toEqual(parseShotbook(v1Text))
    expect(old?.losses).toEqual(['shotVelocities'])
    expect(new Uint8Array(old?.data as ArrayBuffer)).toEqual(bytes)
  })

  it('has no old data for a file without velocities on its shots', async () => {
    await expect(openShotbookFile(new Blob([serialiseShotbook(parseShotbook(v2Text))]))).resolves.toEqual({
      file: parseShotbook(v2Text),
    })
  })
})

describe('the setup of a version 1 file', () => {
  it('gives each group the setup of its session where it has none of its own, and changes nothing else', () => {
    // the velocities have a test of their own
    const plain = JSON.parse(v1Text, (key, value) => (key === 'velocity' ? undefined : value))
    const before = structuredClone(plain)
    const [first, second] = before.sessions
    const setup = { cartridgeId: '308-win', disciplineId: 'fullbore-300m', distance: 300 }
    // what a group with shots lacks is not offered
    for (const group of first.groups)
      Object.assign(group, setup, group.faceId === undefined && { leftOpen: ['faceId'] })
    second.groups[0].leftOpen = ['cartridgeId', 'faceId', 'disciplineId']
    // this one has its own distance, 50 m in a session of 100 m
    second.groups.push({ ...second.groups[0], id: 'g2' })
    const data = structuredClone(plain)
    data.sessions[1].groups.push({ ...data.sessions[1].groups[0], id: 'g2' })
    delete data.sessions[1].groups[1].distance
    second.groups[1].distance = 100
    expect(parseShotbook(JSON.stringify(data))).toEqual({ ...before, version: 11 })
  })

  it('is written as the current version, so a value taken from a group does not come back from its session', () => {
    const file = parseShotbook(v1Text)
    const sessions = file.sessions.map((s) => ({ ...s, groups: s.groups.map(({ cartridgeId: _, ...g }) => g) }))
    const text = serialiseShotbook({ ...file, sessions })
    expect(JSON.parse(text).version).toBe(5)
    expect(parseShotbook(text)).toEqual({ ...file, sessions })
    expect(parseShotbook(text).sessions[0]?.cartridgeId).toBe('308-win')
  })
})

describe('version 2 file', () => {
  it('lists the velocities of shots before those of the list, each once, and round-trips', () => {
    const file = parseShotbook(v2Text)
    const [both, alone] = file.sessions[0]?.groups ?? []
    expect(both?.velocities?.map((r) => r.velocity)).toEqual([801.5, 797.2, 799.8, 802.4, 798.1, 120])
    const setup = { cartridgeId: '308-win', disciplineId: 'fullbore-300m', distance: 300 }
    expect(alone).toEqual({ ...JSON.parse(v2Text).sessions[0].groups[1], ...setup, leftOpen: ['faceId'] })
    expect(parseShotbook(serialiseShotbook(file))).toEqual(file)
  })
})

/** A file of the app that first wrote each version; `v2-listed` is v2 saved after the velocities left the shots. */
const saved = (name: string) => readFileSync(new URL(`./fixtures/${name}.shotbook.json`, import.meta.url), 'utf8')

it('opens a version 2 file saved with its velocities listed as the one from before, none twice', () => {
  expect(parseShotbook(saved('v2-listed'))).toEqual(parseShotbook(v2Text))
})

it('opens a version 3 file with the name of a session, and keeps the setup of one without groups', () => {
  const text = saved('v3')
  const file = parseShotbook(text)
  expect(file.sessions.map((s) => s.name)).toEqual(['Club final', undefined])
  expect(file.sessions[0]?.groups[0]?.distance).toBe(300)
  const empty = { cartridgeId: '223-rem', disciplineId: 'fullbore-300m', distance: 25, groups: [] }
  expect(file.sessions[1]).toMatchObject(empty)
  expect(parseShotbook(serialiseShotbook(file))).toEqual(file)
})

it('opens a version 4 file with and without a face to confirm and values left open, and writes them back', () => {
  const [plain, marked] = ['v3', 'v4'].map((name) => parseShotbook(saved(name)))
  const group = marked?.sessions[0]?.groups[0]
  if (!plain || !marked || !group) throw new Error('fixture')
  expect(group).toMatchObject({ suggestedFaceId: 'issf-50m-rifle', leftOpen: ['cartridgeId'] })
  for (const file of [plain, marked]) expect(parseShotbook(serialiseShotbook(file))).toEqual(file)
  const wrong = JSON.stringify({
    ...marked,
    sessions: [{ ...marked.sessions[0], groups: [{ ...group, leftOpen: ['x'] }] }],
  })
  expect(() => parseShotbook(wrong)).toThrow('sessions[0].groups[0].leftOpen[0]')
})

it('opens a version 4 file unchanged as version 8', () => {
  expect(parseShotbook(saved('v4'))).toEqual({ ...JSON.parse(saved('v4')), version: 11 })
})

it('opens a file with notes of a session, a group and a shot: only that of the session stays, with all sessions, groups and shots', () => {
  const kept = { ...JSON.parse(saved('v4')), version: 5 }
  // every blank and line end is the user's
  kept.sessions[0].notes = ' New scope\n'
  const noted = structuredClone(kept)
  const [group] = noted.sessions[0].groups
  group.notes = 'Warm barrel'
  group.shots[0].notes = 'Pulled'
  const file = parseShotbook(JSON.stringify(noted))
  expect(file).toEqual({ ...kept, version: 11 })
  expect(JSON.parse(serialiseShotbook(file))).toEqual(kept)
})

it('opens a version 5 file with own targets unchanged, and drops none when it is saved again', () => {
  const ring = { value: 10, diameter: 0.036 }
  const faces = [
    { id: 'old', name: 'Club', rings: [ring], blackDiameter: 0.12, retired: { next: 'new' } },
    {
      id: 'new',
      name: 'Club 2',
      rings: [
        { value: 9, diameter: 0.06 },
        { ...ring, white: true },
      ],
      innerTen: 0.01,
      blackDiameter: 0.12,
      paper: { width: 0.2, height: 0.3 },
    },
  ]
  const both = { ...JSON.parse(saved('v4')), version: 5, faces }
  expect(JSON.parse(serialiseShotbook(parseShotbook(JSON.stringify(both))))).toEqual(both)
})

it('is written as version 5, byte for byte, until it holds a weapon or a miss', () => {
  const text = `${JSON.stringify({ ...JSON.parse(saved('v4')), version: 5 }, null, 2)}\n`
  const file = parseShotbook(text)
  expect(serialiseShotbook(file)).toBe(text)
  // the user took a suggested weapon and ammunition away, and deleted the session it came from
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  const groups = session.groups.map((g) => ({
    ...g,
    leftOpen: [...(g.leftOpen ?? []), 'weaponId' as const, 'ammunitionId' as const],
  }))
  const taken = { ...file, sessions: [{ ...session, groups }, ...file.sessions.slice(1)] }
  expect(serialiseShotbook(taken)).toBe(text)
  // an empty list from another program, and a deleted weapon that nothing uses
  for (const weapons of [[], [{ id: 'a', name: 'Club rifle', retired: true as const }]])
    expect(serialiseShotbook({ ...file, weapons })).toBe(text)
  const ammunition = [{ id: 'a', name: 'My load', kind: 'load' as const, retired: true as const }]
  expect(serialiseShotbook({ ...file, ammunition })).toBe(text)
  const missed = { ...file, sessions: [{ ...session, groups: session.groups.map((g) => ({ ...g, misses: 1 })) }] }
  expect(JSON.parse(serialiseShotbook(missed)).version).toBe(6)
  expect(parseShotbook(serialiseShotbook(missed))).toEqual(missed)
})

it('with weapons is written as version 6 and opens again as it was', () => {
  const { sessions, ...rest } = parseShotbook(saved('v4'))
  const [session] = sessions
  if (!session) throw new Error('fixture')
  const file: ShotbookFile = {
    ...rest,
    sessions: [{ ...session, weaponId: 'a', groups: session.groups.map((g) => ({ ...g, weaponId: 'b' })) }],
    weapons: [
      ownWeaponSchema.parse({ id: 'a', name: 'Club rifle', cartridgeId: '308-win', notes: 'Bedded', click: 0.0001 }),
      { id: 'b', name: 'Old one', retired: true },
    ],
  }
  const text = serialiseShotbook(file)
  expect(JSON.parse(text).version).toBe(6)
  expect(parseShotbook(text)).toEqual(file)
  // one in the Library that nothing uses stays
  const unused = { ...file, sessions: [], weapons: [{ id: 'c', name: 'New one' }] }
  expect(parseShotbook(serialiseShotbook(unused))).toEqual(unused)
})

it('is written as version 8 with ammunition, a changed load or the barrel of a weapon alone, and opens again as it was', () => {
  const file = parseShotbook(saved('v4'))
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  const load = { powder: 'P', charge: 0.00274, baseToOgive: 0.055, primer: 'Z', case: 'H' }
  const loaded = {
    ...file,
    sessions: [
      {
        ...session,
        ammunitionId: 'a',
        groups: session.groups.map((g) => ({
          ...g,
          ammunitionId: 'b',
          loadChange: { charge: 0.00275 },
          leftOpen: ['ammunitionId'],
        })),
      },
    ],
    ammunition: [
      { id: 'a', name: 'Match', kind: 'factory', cartridgeId: '308-win', bullet: 'HP', lot: '7', notes: 'Shop' },
      { id: 'b', name: 'My load', kind: 'load', bulletWeight: 0.0109, load, retired: true },
      { id: 'c', name: 'Pellet', kind: 'pellet', headSize: 0.0045 },
    ],
  }
  const long = { ...file, weapons: [{ id: 'w', name: 'Rifle', barrelLength: 0.61, variant: 'Sport' }] }
  for (const one of [loaded, long].map((f) => shotbookFileSchema.parse(f))) {
    const text = serialiseShotbook(one)
    expect(JSON.parse(text).version).toBe(8)
    expect(parseShotbook(text)).toEqual(one)
  }
})

it("keeps what an app that does not know the list made of its ammunition as the user's own, each lot apart", () => {
  const file = parseShotbook(saved('v4'))
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  // it drops `retired`, and offers the entries as the user's own: one that got a lot is one
  const shot = (id: string, ammunitionId = id) => ({
    ...session,
    id,
    ammunitionId,
    groups: session.groups.map((g) => ({ ...g, ammunitionId })),
  })
  const plain = { id: 'list:plain', name: 'Match', kind: 'factory' }
  const noted = { ...plain, id: 'list:noted', lot: 'L7' }
  const passedOn = { ...file, sessions: [plain, noted].map((a) => shot(a.id)), ammunition: [plain, noted] }
  const opened = parseShotbook(JSON.stringify(passedOn))
  const id = opened.ammunition?.[1]?.id ?? ''
  expect(id).toMatch(/^own-/)
  const kept = { ...plain, retired: true }
  const settled = [kept, { ...noted, id }]
  expect(opened).toMatchObject({ ammunition: settled, sessions: [shot(plain.id), shot(noted.id, id)] })
  expect(parseShotbook(JSON.stringify(passedOn))).toEqual(opened)
  expect(parseShotbook(serialiseShotbook(opened))).toEqual(opened)
  // and where that app has joined it with the file it came from
  expect(parseShotbook(JSON.stringify({ ...opened, ammunition: [...settled, noted] }))).toEqual(opened)
  // each lot stays one of its own, also of two that a short hash takes for the same
  const [one, two] = ['Aa', 'BB'].map((lot) => ({ ...noted, lot }))
  const first = parseShotbook(JSON.stringify({ ...file, sessions: [shot(noted.id)], ammunition: [one] }))
  const sessions = [...first.sessions, { ...shot(noted.id), id: 'later' }]
  const joined = parseShotbook(JSON.stringify({ ...first, sessions, ammunition: [...(first.ammunition ?? []), two] }))
  const lots = new Map(joined.ammunition?.map((a) => [a.id, a.lot]))
  expect(joined.sessions.map((s) => lots.get(s.ammunitionId ?? ''))).toEqual(['Aa', 'BB'])
})

it('opens a session whose weapon is none of the file as one without a weapon', () => {
  const { sessions, ...rest } = parseShotbook(saved('v4'))
  const lost = sessions.map((s) => ({
    ...s,
    weaponId: 'nowhere',
    groups: s.groups.map((g) => ({ ...g, weaponId: 'nowhere' })),
  }))
  expect(parseShotbook(JSON.stringify({ ...rest, sessions: lost }))).toEqual({ ...rest, sessions })
})

it.each([
  ['sessions', [{ groups: [null, 3] }], 'sessions[0].groups[0]'],
  ['sessions', [3], 'sessions[0]'],
  ['sessions', {}, 'sessions'],
])('names the bad field of a damaged old file: %s %j', (key, value, problem) => {
  const text = JSON.stringify({ format: 'shotbook', version: 2, [key]: value })
  expect(problemsOf(() => parseShotbook(text)).join('\n')).toContain(`${problem}: `)
})

it('names the own target that is damaged, and by its place one without a name', () => {
  const face = { id: 'a', name: 'Club', rings: [{ value: 10, diameter: 20 }], blackDiameter: 0.05 }
  const text = JSON.stringify({ format: 'shotbook', version: 5, sessions: [], faces: [face, { ...face, name: 3 }] })
  const problems = problemsOf(() => parseShotbook(text)).join('\n')
  expect(problems).toContain('"Club" faces[0].rings[0].diameter: expected a length over 0 and up to 10 m')
  expect(problems).toContain('\nfaces[1].rings[0].diameter: ')
})

const noVersion = 'the file does not say of which version it is. It may be damaged.'
const badField = 'a value is missing or wrong. The data may be damaged.'
const notShotbook = 'not a Shotbook file, or a damaged one. Shotbook files end in .shotbook.json.'

describe('malformed files', () => {
  it.each([
    ['', notShotbook],
    ['this is no JSON', notShotbook],
    ['[]', notShotbook],
    ['{"format":"other","version":1,"sessions":[]}', notShotbook],
    ['{"format":"shotbook","sessions":[]}', noVersion],
    ['{"format":"shotbook","version":"1","sessions":[]}', noVersion],
    ['{"format":"shotbook","version":0,"sessions":[]}', noVersion],
    ['{"format":"shotbook","version":1.5,"sessions":[]}', noVersion],
    [
      '{"format":"shotbook","version":12,"sessions":[]}',
      'The file is version 12. This app reads up to 11. Reload Shotbook.',
    ],
    [
      '{"format":"shotbook","version":1,"sessions":[null]}',
      'sessions[0]: Invalid input: expected object, received null',
    ],
    ['{"format":"shotbook","version":1}', 'sessions: Invalid input: expected array, received undefined'],
  ])('refuses %j', (text, problem) => {
    expect(problemsOf(() => parseShotbook(text)).at(-1)).toBe(problem)
  })

  it('says a bad value in plain words, and names the path of every bad field in the details', () => {
    const data = JSON.parse(v1Text)
    data.sessions[0].groups[1].shots[0].velocity = -800
    data.sessions[0].groups[1].meanRadius = 0.02
    data.sessions[1].distance = '100 m'
    const details = [
      'sessions[0].groups[1].shots[0].velocity: expected a positive velocity in m/s',
      'sessions[0].groups[1]: Unrecognized key: "meanRadius"',
      'sessions[1].distance: expected a positive length in m',
    ]
    const text = JSON.stringify(data)
    expect(problemsOf(() => parseShotbook(text))).toEqual([badField, ...details])
    expect(() => parseShotbook(text)).toThrow(
      expect.objectContaining({ problems: [expect.objectContaining({ key: 'file.badField' })], details }),
    )
  })

  it('refuses a file over the size limit before parsing it', async () => {
    const big = ' '.repeat(maxFileBytes + 1)
    // one byte over the limit is not said to be 16 MB
    const problem = 'the file is 17 MB large. The app takes at most 16 MB.'
    expect(problemsOf(() => parseShotbook(big))).toEqual([problem])
    await expect(openShotbookFile(new Blob([big]))).rejects.toThrow(problem)
    // 'é' is two bytes in UTF-8, so this text is within the limit in characters but over it in bytes
    const wide = `"${'é'.repeat(maxFileBytes / 2)}"`
    expect(problemsOf(() => parseShotbook(wide))).toEqual([problem])
  })
})

it('refuses to save a model that would not open again', () => {
  const file = parseShotbook(v1Text)
  const session = file.sessions[1]
  if (session) Object.assign(session, { date: 'yesterday' })
  expect(problemsOf(() => serialiseShotbook(file))).toEqual([
    badField,
    'sessions[1].date: expected a date as YYYY-MM-DD',
  ])
  expect(problemsOf(() => serialiseShotbook({} as ShotbookFile))).toContain('format: expected format "shotbook"')
})
