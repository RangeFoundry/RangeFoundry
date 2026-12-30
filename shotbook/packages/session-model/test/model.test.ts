import { type Si, toSi } from '@rangefoundry/units'
import { expect, expectTypeOf, it } from 'vitest'
import { emptyShotbookFile, type Reading, type Shot, type ShotbookFile, shotbookFileSchema } from '../src/index.ts'

const mm = (value: number) => toSi('length', value)

const file = (): ShotbookFile => ({
  format: 'shotbook',
  version: 10,
  sessions: [
    {
      id: 's1',
      date: '2026-12-20',
      place: 'Club range',
      distance: toSi('length', 100_000),
      conditions: { temperature: toSi('temperature', 8), wind: 'light, from the left' },
      groups: [
        {
          id: 'g1',
          name: 'Group 1',
          faceId: 'f',
          disciplineId: 'd',
          cartridgeId: 'c',
          distance: toSi('length', 50_000),
          aim: { x: mm(0), y: mm(0) },
          step: { label: 'seating depth, mm', value: 0.5 },
          shots: [
            { x: mm(3), y: mm(-2), coldBore: true },
            { x: mm(-4.5), y: mm(1), excluded: true, holeDiameter: mm(7.8) },
          ],
          velocities: [
            { velocity: toSi('velocity', 815), coldBore: true },
            { velocity: toSi('velocity', 80), excluded: true },
          ],
        },
      ],
    },
  ],
})

/** The messages of the issues of `data`, as `path: message`. */
const issues = (data: unknown) =>
  shotbookFileSchema.safeParse(data).error?.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`) ?? []

it('accepts a file and keeps every field', () => {
  expect(shotbookFileSchema.parse(file())).toEqual(file())
  expect(shotbookFileSchema.parse(emptyShotbookFile())).toEqual({ format: 'shotbook', version: 10, sessions: [] })
})

it('holds positions, distances and velocities in SI units', () => {
  const session = file().sessions[0]
  expect(session?.distance).toBe(100)
  expect(session?.groups[0]?.shots[0]?.x).toBeCloseTo(0.003, 12)
  expect(session?.conditions?.temperature).toBeCloseTo(281.15, 9)
  expectTypeOf<Shot['x']>().toEqualTypeOf<Si<'length'>>()
  expectTypeOf<Reading['velocity']>().toEqualTypeOf<Si<'velocity'>>()
})

it('refuses stored statistics and other unknown keys', () => {
  const data = file() as unknown as { sessions: { groups: Record<string, unknown>[] }[] }
  const group = data.sessions[0]?.groups[0]
  if (group) group['meanRadius'] = 0.002
  expect(issues(data)).toEqual([expect.stringMatching(/^sessions\.0\.groups\.0: Unrecognized key: "meanRadius"/)])
})

it('names the field and the expected unit of a bad quantity', () => {
  const data = file()
  const session = data.sessions[0]
  if (session) Object.assign(session, { distance: -1 })
  const shot = session?.groups[0]?.shots[0]
  if (shot) Object.assign(shot, { y: '2' })
  expect(issues(data)).toEqual([
    'sessions.0.distance: expected a positive length in m',
    'sessions.0.groups.0.shots.0.y: expected a length in m',
  ])
})

it('refuses duplicate session and group ids', () => {
  const data = file()
  const session = data.sessions[0]
  const group = session?.groups[0]
  if (!(session && group)) throw new Error('fixture')
  session.groups.push({ ...group })
  data.sessions.push({ ...session, groups: [] })
  expect(issues(data)).toEqual(['sessions.0.groups.1.id: duplicate id "g1"', 'sessions.1.id: duplicate id "s1"'])
})

it('refuses a bad date, format and version', () => {
  const data = { ...file(), format: 'other', version: 3 }
  const session = data.sessions[0]
  if (session) session.date = '20.12.2026'
  expect(issues(data)).toEqual([
    'format: expected format "shotbook"',
    'version: expected version 10',
    'sessions.0.date: expected a date as YYYY-MM-DD',
  ])
})

it('refuses a missing aim point and a missing shot list', () => {
  const data = file()
  const group = data.sessions[0]?.groups[0]
  if (group) Reflect.deleteProperty(group, 'aim')
  if (group) Reflect.deleteProperty(group, 'shots')
  expect(issues(data)).toEqual([
    'sessions.0.groups.0.aim: Invalid input: expected object, received undefined',
    'sessions.0.groups.0.shots: Invalid input: expected array, received undefined',
  ])
})

it('moves the velocities of shots to the front of the list, in shot order and with their flags', () => {
  const data = file()
  const group = data.sessions[0]?.groups[0]
  const own = group?.velocities ?? []
  const at = { x: mm(1), y: mm(1) }
  const shots: (typeof at & { velocity?: number; [flag: string]: unknown })[] = [
    { ...at, velocity: 812, coldBore: true, holeDiameter: mm(7.8) },
    at,
    { ...at, velocity: 900, excluded: true },
    { ...at, velocity: 805 },
  ]
  if (group) Object.assign(group, { shots })
  const read = shotbookFileSchema.parse(data)
  expect(read.sessions[0]?.groups[0]?.shots).toEqual(shots.map(({ velocity: _, ...shot }) => shot))
  expect(read.sessions[0]?.groups[0]?.velocities).toEqual([
    { velocity: 812, coldBore: true },
    { velocity: 900, excluded: true },
    { velocity: 805 },
    ...own,
  ])
  // once: reading the result again changes nothing
  expect(shotbookFileSchema.parse(read)).toEqual(read)
})

it('refuses a velocity that is zero, missing or has a position', () => {
  const data = file()
  const group = data.sessions[0]?.groups[0]
  if (group) Object.assign(group, { velocities: [{ velocity: 0 }, {}, { velocity: 800, x: 0 }] })
  expect(issues(data)).toEqual([
    'sessions.0.groups.0.velocities.0.velocity: expected a positive velocity in m/s',
    'sessions.0.groups.0.velocities.1.velocity: expected a positive velocity in m/s',
    'sessions.0.groups.0.velocities.2: Unrecognized key: "x"',
  ])
})
