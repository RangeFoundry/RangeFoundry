import { readFileSync } from 'node:fs'
import { presetUnits } from '@rangefoundry/locale-format'
import type { Session } from '@rangefoundry/session-model'
import { readColumn, readVelocityText } from '@rangefoundry/velocity-import'
import { expect, it } from 'vitest'
import { csvText, parseShotbook, type ShotsCsvOptions, serialiseShotbook, shotsCsv } from '../src/index.ts'

const file = parseShotbook(readFileSync(new URL('./fixtures/v1.shotbook.json', import.meta.url), 'utf8'))

const setupOf: ShotsCsvOptions['setupOf'] = (_, { distance }) => ({ distance })
const onFace: ShotsCsvOptions['placeOf'] = (_, { x, y }) => ({ sighter: false, x, y })

/** The text after the byte-order mark; only the distance is known of each group, unless `over` says more. */
function csvOf(sessions: readonly Session[], units: ShotsCsvOptions['units'], over: Partial<ShotsCsvOptions> = {}) {
  const text = shotsCsv(sessions, {
    units,
    language: 'en',
    setupOf,
    placeOf: onFace,
    scoresOf: () => undefined,
    cartridges: [],
    faces: [],
    disciplines: [],
    weapons: [],
    ammunition: [],
    ...over,
  })
  expect(text.startsWith('\uFEFFsession,')).toBe(true)
  return text.slice(1)
}

it('writes metric units: positions in mm, distance in m, velocity in m/s', () => {
  const lines = csvOf(file.sessions, presetUnits('metric-grams')).split('\r\n')
  expect(lines).toHaveLength(1 + 7 + 5 + 1)
  expect(lines[0]).toBe(
    'session,date,place,group,distance (m),step,step value,kind,number,x (mm),y (mm),velocity (m/s),excluded,cold bore,hole diameter (mm),session name,cartridge,target face,bull,sighter,x from bull (mm),y from bull (mm),discipline,rings,rings in tenths,inner ten',
  )
  expect(lines[1]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,300,"jump, mm",0.5,shot,1,12,-4,,false,true,,,,,,false,12,-4,,,,',
  )
  expect(lines[3]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,300,"jump, mm",0.5,shot,3,3,1,,false,false,7.8,,,,,false,3,1,,,,',
  )
  expect(lines[4]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,300,"jump, mm",0.5,velocity,1,,,801.5,false,true,,,,,,,,,,,,',
  )
  expect(lines[9]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",1.0 mm off the lands,300,"jump, mm",1,shot,3,94,-70,,true,false,,,,,,false,94,-70,,,,',
  )
  expect(lines[12]).toBe('2026-12-13-a,2026-12-13,,Zero check,50,,,shot,1,1,18,,false,false,,,,,,false,1,18,,,,')
  expect(lines[13]).toBe('')
})

it('has a row without a place for each shot that missed the paper, after the shots', () => {
  const [session] = file.sessions.slice(-1)
  if (!session) throw new Error('one')
  const lines = csvOf(
    [{ ...session, groups: session.groups.map((g) => ({ ...g, misses: 2 })) }],
    presetUnits('metric-grams'),
  ).split('\r\n')
  expect(lines.filter((l) => l.includes(',miss,'))).toEqual([
    '2026-12-13-a,2026-12-13,,Zero check,50,miss,1,,,,false,false,,,,,,,,,,,,',
    '2026-12-13-a,2026-12-13,,Zero check,50,miss,2,,,,false,false,,,,,,,,,,,,',
  ])
})

it('has the columns of the step only when a group has one', () => {
  const plain = file.sessions.map((s) => ({ ...s, groups: s.groups.map(({ step: _, ...g }) => g) }))
  const lines = csvOf(plain, presetUnits('metric-grams')).split('\r\n')
  expect(lines[0]).toBe(
    'session,date,place,group,distance (m),kind,number,x (mm),y (mm),velocity (m/s),excluded,cold bore,hole diameter (mm),session name,cartridge,target face,bull,sighter,x from bull (mm),y from bull (mm),discipline,rings,rings in tenths,inner ten',
  )
  expect(lines[1]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,300,shot,1,12,-4,,false,true,,,,,,false,12,-4,,,,',
  )
  expect(csvOf([], presetUnits('metric-grams')).split('\r\n')).toEqual([lines[0], ''])
})

/** A group with a shot in the middle at `distance`. */
const target = (id: string, distance: number) => ({
  id,
  name: id,
  distance,
  aim: { x: 0, y: 0 },
  shots: [{ x: 0, y: 0 }],
})

it('keeps a target at another distance than its session, in the file and in the table', () => {
  const session = {
    id: 's',
    date: '2026-12-26',
    distance: 25,
    groups: [target('a', 25), target('b', 10), target('c', 25)],
  }
  const again = parseShotbook(
    serialiseShotbook(parseShotbook(JSON.stringify({ format: 'shotbook', version: 5, sessions: [session] }))),
  )
  expect(again.sessions).toEqual([session])
  const [, ...lines] = csvOf(again.sessions, presetUnits('metric-grams')).trim().split('\r\n')
  expect(lines.map((line) => line.split(',').slice(3, 5))).toEqual([
    ['a', '25'],
    ['b', '10'],
    ['c', '25'],
  ])
})

it('leaves the distance of a group without one empty', () => {
  const sessions = file.sessions.map((s) => ({ ...s, groups: s.groups.map(({ distance: _, ...g }) => g) }))
  const [, line] = csvOf(sessions, presetUnits('metric-grams')).split('\r\n')
  expect(line).toContain('0.5 mm off the lands,,"jump, mm"')
})

it('writes US units: positions in in, distance in yd, velocity in ft/s', () => {
  const lines = csvOf(file.sessions, presetUnits('us')).split('\r\n')
  expect(lines[0]).toBe(
    'session,date,place,group,distance (yd),step,step value,kind,number,x (in),y (in),velocity (ft/s),excluded,cold bore,hole diameter (in),session name,cartridge,target face,bull,sighter,x from bull (in),y from bull (in),discipline,rings,rings in tenths,inner ten',
  )
  // 300 m = 328.084 yd, 12 mm = 0.472441 in, 801.5 m/s = 2629.59 ft/s, 7.8 mm = 0.307087 in
  expect(lines[1]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,328.084,"jump, mm",0.5,shot,1,0.472441,-0.15748,,false,true,,,,,,false,0.472441,-0.15748,,,,',
  )
  expect(lines[4]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,328.084,"jump, mm",0.5,velocity,1,,,2629.59,false,true,,,,,,,,,,,,',
  )
  expect(lines[3]).toBe(
    '2026-12-06-a,2026-12-06,"Club range, lane 4",0.5 mm off the lands,328.084,"jump, mm",0.5,shot,3,0.11811,0.0393701,,false,false,0.307087,,,,,false,0.11811,0.0393701,,,,',
  )
  expect(lines[12]).toBe(
    '2026-12-13-a,2026-12-13,,Zero check,54.6807,,,shot,1,0.0393701,0.708661,,false,false,,,,,,false,0.0393701,0.708661,,,,',
  )
})

it.each([
  ['=HYPERLINK("http://example.com")', `"'=HYPERLINK(""http://example.com"")"`],
  ['+1', "'+1"],
  ['-2+3', "'-2+3"],
  ['@SUM(A1)', "'@SUM(A1)"],
  ['\t=1', "'\t=1"],
  ['\r=1', `"'\r=1"`],
  ['a "quoted" word', '"a ""quoted"" word"'],
  ['two\nlines', '"two\nlines"'],
  ['\n=1', `"'\n'=1"`],
  ['＝1', "'＝1"],
  // a spreadsheet of another country may start a new cell at the other separator
  ['load;=1+1', `"load;'=1+1"`],
  ['load,=1+1', `"load,'=1+1"`],
  ['3-4; 5', '"3-4; 5"'],
  ['plain', 'plain'],
  ['', ''],
  [undefined, ''],
])('writes text %j as %j', (value, cell) => {
  expect(csvText(value)).toBe(cell)
})

it('guards text fields of a session against formula injection', () => {
  const session = file.sessions[1]
  if (!session) throw new Error('fixture')
  const csv = csvOf([{ ...session, place: '=cmd|"/c calc"!A1' }], presetUnits('us'))
  expect(csv).toContain(`,"'=cmd|""/c calc""!A1",`)
})

it('writes the name of a session whole, and none that cannot be seen', () => {
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  const nameCells = (name: string) =>
    csvOf([{ ...session, name, place: 'Range' }], presetUnits('us'))
      .trimEnd()
      .split('\r\n')
      .slice(1)
      // the cells before it hold one comma, in "jump, mm"
      .map((r) => r.split(',')[16])
  expect(new Set(nameCells('=Final'))).toEqual(new Set(["'=Final"]))
  expect(new Set(nameCells('n'.repeat(300)))).toEqual(new Set(['n'.repeat(300)]))
  expect(new Set(nameCells('\u200B'))).toEqual(new Set(['']))
})

it('writes velocities as rows of their own, those of shots first', () => {
  const { sessions } = parseShotbook(readFileSync(new URL('./fixtures/v2.shotbook.json', import.meta.url), 'utf8'))
  const rows = csvOf(sessions, presetUnits('metric-grams')).trimEnd().split('\r\n').slice(1)
  const ends = rows.map((r) => r.slice(r.search(/(shot|velocity),\d/)))
  expect(ends).toEqual([
    'shot,1,12,-4,,false,true,,,,,,false,12,-4,,,,',
    'shot,2,-6,9,,false,false,,,,,,false,-6,9,,,,',
    'shot,3,3,1,,false,false,7.8,,,,,false,3,1,,,,',
    'velocity,1,,,801.5,false,true,,,,,,,,,,,,',
    'velocity,2,,,797.2,false,false,,,,,,,,,,,,',
    'velocity,3,,,799.8,false,false,,,,,,,,,,,,',
    'velocity,4,,,802.4,false,true,,,,,,,,,,,,',
    'velocity,5,,,798.1,false,false,,,,,,,,,,,,',
    'velocity,6,,,120,true,false,,,,,,,,,,,,',
    'velocity,1,,,796.5,false,false,,,,,,,,,,,,',
    'velocity,2,,,801,false,false,,,,,,,,,,,,',
  ])
})

/** The bull of a sheet with two: one for sighting shots on the left. */
const onSheet: ShotsCsvOptions['placeOf'] = (_, { x, y }) =>
  x < -0.07 ? { bull: 1, sighter: true, x: x + 0.14, y } : { bull: 2, sighter: false, x, y }

it('says on a sheet of several bulls which one a shot belongs to, where on it, and which shots are sighters', () => {
  const { sessions } = parseShotbook(
    JSON.stringify({
      format: 'shotbook',
      version: 2,
      sessions: [
        {
          id: 's',
          date: '2026-12-20',
          distance: 50,
          groups: [
            {
              id: 'g',
              name: 'Group 1',
              aim: { x: 0, y: 0 },
              shots: [
                { x: -0.001, y: 0.004, excluded: true },
                { x: -0.139, y: -0.002 },
              ],
              velocities: [{ velocity: 800 }],
            },
          ],
        },
      ],
    }),
  )
  const csv = csvOf(sessions, presetUnits('metric-grams'), {
    cartridges: [{ id: 'c', name: '=1+1' }],
    faces: [{ id: 'sheet', name: 'Sheet, 2 bulls' }],
    placeOf: onSheet,
    setupOf: () => ({ cartridgeId: 'c', faceId: 'sheet' }),
  })
  // nobody confirmed the distance: its cell is empty
  const before = 's,2026-12-20,,Group 1,,'
  const records = `,'=1+1,"Sheet, 2 bulls",`
  expect(csv.trimEnd().split('\r\n').slice(1)).toEqual([
    `${before}shot,1,-1,4,,true,false,,${records}2,false,-1,4,,,,`,
    `${before}shot,2,-139,-2,,false,false,,${records}1,true,1,-2,,,,`,
    `${before}velocity,1,,,800,false,false,,${records},,,,,,,`,
  ])
})

it('leaves the cells on the bull empty while nobody has confirmed the sheet', () => {
  const [, shot] = csvOf(file.sessions, presetUnits('us'), { placeOf: () => undefined }).split('\r\n')
  expect(shot?.endsWith(',,,,,,,,,')).toBe(true)
})

it('writes the weapon, then the discipline and the score of a shot, with a decimal comma where the language has one', () => {
  const session = { id: 's', date: '2026-12-20', groups: [{ ...target('g', 25), velocities: [{ velocity: 800 }] }] }
  const [read] = parseShotbook(JSON.stringify({ format: 'shotbook', version: 5, sessions: [session] })).sessions
  if (!read) throw new Error('fixture')
  const missed = { ...read, groups: read.groups.map((g) => ({ ...g, misses: 1 })) }
  const lines = shotsCsv([missed], {
    units: presetUnits('metric-grams'),
    language: 'de',
    setupOf: () => ({ disciplineId: 'd', weaponId: 'w', ammunitionId: 'a', lot: '=7' }),
    placeOf: onFace,
    scoresOf: () => [{ value: 9, decimal: 9.4, innerTen: false }],
    cartridges: [],
    faces: [],
    disciplines: [{ id: 'd', name: 'Rapid; 25 m' }],
    weapons: [{ id: 'w', name: 'My rifle' }],
    ammunition: [{ id: 'a', name: 'My load' }],
  }).split('\r\n')
  expect(lines[0]?.endsWith(';weapon;discipline;rings;rings in tenths;inner ten;ammunition;lot')).toBe(true)
  expect(lines[1]?.endsWith(`;0;0;My rifle;"Rapid; 25 m";9;9,4;false;My load;'=7`)).toBe(true)
  expect(lines[2]?.endsWith(`;miss;1;;;;false;false;;;;;;;;;My rifle;"Rapid; 25 m";0;0;false;My load;'=7`)).toBe(true)
  // nobody knows which velocity belongs to which hole
  expect(lines[3]?.endsWith(`;800;false;false;;;;;;;;;My rifle;;;;;My load;'=7`)).toBe(true)
})

it('writes the id of a record the catalogue does not have', () => {
  const csv = csvOf(file.sessions, presetUnits('us'), { setupOf: () => ({ cartridgeId: 'own', faceId: '@face' }) })
  expect(csv.split('\r\n')[1]).toContain(",own,'@face,,false,")
})

it('writes semicolons and decimal commas in a language with a decimal comma', () => {
  const [session] = file.sessions
  if (!session) throw new Error('fixture')
  const options = {
    units: presetUnits('us'),
    setupOf,
    placeOf: onFace,
    scoresOf: () => undefined,
    cartridges: [],
    faces: [],
    disciplines: [],
    weapons: [],
    ammunition: [],
  }
  const place = 'Lane 4; "left", 1.5 km'
  const lines = shotsCsv([{ ...session, place }], { ...options, language: 'de' }).split('\r\n')
  expect(lines[0]).toBe(
    '\uFEFFsession;date;place;group;distance (yd);step;step value;kind;number;x (in);y (in);velocity (ft/s);excluded;cold bore;hole diameter (in);session name;cartridge;target face;bull;sighter;x from bull (in);y from bull (in);discipline;rings;rings in tenths;inner ten',
  )
  // the points of names stay as they were typed
  const before = '2026-12-06-a;2026-12-06;"Lane 4; ""left"", 1.5 km";0.5 mm off the lands;328,084;"jump, mm";0,5;'
  expect(lines[1]).toBe(`${before}shot;1;0,472441;-0,15748;;false;true;;;;;;false;0,472441;-0,15748;;;;`)
  expect(lines[4]).toBe(`${before}velocity;1;;;2629,59;false;true;;;;;;;;;;;;`)
})

it.each(['metric-grams', 'us'] as const)(
  'is read back by the import with the same numbers in both forms: %s',
  (preset) => {
    const units = presetUnits(preset)
    const sessions = file.sessions.map((s) => ({ ...s, place: 'Lane 4; "left", 1.5 km' }))
    const readBack = (language: string) => {
      const text = shotsCsv(sessions, {
        units,
        language,
        setupOf,
        placeOf: onFace,
        scoresOf: () => undefined,
        cartridges: [],
        faces: [],
        disciplines: [],
        weapons: [],
        ammunition: [],
      })
      return readVelocityText(text).strings.flatMap(({ rows, columns, suggested }) => {
        const column = columns.find((c) => c.index === suggested)
        if (!column) return []
        const { values, mark } = readColumn(rows, column.index, column.unit)
        return [{ unit: column.unit, mark, values: mark && values[mark], cold: rows.map((r) => r.coldBore ?? false) }]
      })
    }
    const written = sessions
      .flatMap((s) => s.groups.map((g) => g.velocities ?? []))
      .filter((velocities) => velocities.length > 0)
      .map((velocities) => ({
        unit: units.velocity.symbol,
        values: velocities.map((v) => Number(units.velocity.fromSi(v.velocity).toPrecision(6))),
        cold: velocities.map((v) => v.coldBore ?? false),
      }))
    expect(written).toHaveLength(2)
    expect(readBack('en')).toEqual(written.map((w) => ({ ...w, mark: '.' })))
    expect(readBack('de')).toEqual(written.map((w) => ({ ...w, mark: ',' })))
  },
)
