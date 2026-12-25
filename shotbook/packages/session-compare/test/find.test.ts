import type { Cartridge } from '@rangefoundry/range-catalog'
import { emptyShotbookFile, type Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { type CompareItem, finder, type ItemText, itemsOf, sectionsOf } from '../src/index.ts'

const session = (id: string, date: string, { cartridgeId, ...over }: Partial<Session>): Session => ({
  id,
  date,
  distance: si(100),
  groups: [1, 2].map((n) => ({
    id: `${n}`,
    name: `Group ${n}`,
    ...(cartridgeId !== undefined && { cartridgeId }),
    aim: { x: si(0), y: si(0) },
    shots: [],
  })),
  ...over,
})
const file = {
  ...emptyShotbookFile(),
  sessions: [
    session('new', '2026-12-06', { place: 'Quarry', cartridgeId: 'creedmoor' }),
    session('mid', '2026-11-29', { place: 'Club range' }),
    session('old', '2025-12-26', { place: 'Quarry' }),
    session('aug', '2024-08-30', { place: 'Hill', cartridgeId: 'creedmoor' }),
    session('mar', '2024-03-22', { place: 'Hill' }),
    session('win', '2024-03-16', { place: 'Hill', cartridgeId: 'win' }),
    session('jun', '2024-06-01', { place: 'Hill' }),
  ],
}
const days: Record<string, string> = {
  new: '6 December 2026',
  mid: '29 November 2026',
  old: '26 December 2025',
  aug: '30 August 2024',
  mar: '22 March 2024',
  win: '16 March 2024',
  jun: '1 June 2024',
}
const textOf = ({ session: s, group }: CompareItem): ItemText => {
  const day = days[s.id] ?? ''
  return group ? { name: group.name, where: `${day} · ${s.place}`, day } : { name: day, where: s.place ?? '', day }
}
const cartridges: Cartridge[] = [
  { id: 'creedmoor', name: '6.5 mm Creedmoor', aliases: ['6.5 CM'] },
  { id: 'win', name: '.308 Winchester' },
]
const groups = itemsOf(file, 'groups')
const find = finder(groups, textOf, cartridges)
const idsOf = (items: readonly CompareItem[]) => items.map((i) => i.id)

const newest = groups.filter((i) => i.session.date > '2025')

describe('the headings', () => {
  it('are the session of a group and the year of a session', () => {
    expect(sectionsOf(newest, textOf).map((s) => [s.key, s.title, s.items.length])).toEqual([
      ['new', '6 December 2026 · Quarry', 2],
      ['mid', '29 November 2026 · Club range', 2],
      ['old', '26 December 2025 · Quarry', 2],
    ])
    expect(sectionsOf(itemsOf(file, 'sessions'), textOf).map((s) => [s.title, idsOf(s.items)])).toEqual([
      ['2026', ['new', 'mid']],
      ['2025', ['old']],
      ['2024', ['aug', 'jun', 'mar', 'win']],
    ])
  })
})

describe('the search', () => {
  it('finds a session and its groups by the name the user gave it', () => {
    const named = { ...file, sessions: [...file.sessions, session('cup', '2023-05-04', { name: 'Club final' })] }
    const inNamed = (kind: 'groups' | 'sessions') => finder(itemsOf(named, kind), textOf)('final').map((i) => i.id)
    expect(inNamed('sessions')).toEqual(['cup'])
    expect(inNamed('groups')).toEqual(['cup/1', 'cup/2'])
  })

  it('finds a session by its notes when the caller gives them, and not by a cartridge that is only offered for its next target', () => {
    const empty = { ...session('none', '2023-05-04', { notes: 'Crosswind' }), cartridgeId: 'win', groups: [] }
    const items = itemsOf({ ...file, sessions: [...file.sessions, empty] }, 'sessions')
    const withNotes = finder(items, (i) => ({ ...textOf(i), day: '', notes: i.session.notes }), cartridges)
    expect(idsOf(withNotes('crosswind'))).toEqual(['none'])
    expect(idsOf(withNotes('winchester'))).toEqual(['win'])
    expect(finder(items, (i) => ({ ...textOf(i), day: '' }))('crosswind')).toEqual([])
  })

  it('keeps all for an empty query', () => {
    expect(find(' ')).toBe(groups)
  })

  it.each<readonly [string, readonly string[]]>([
    ['creedmoor', ['new/1', 'new/2', 'aug/1', 'aug/2']],
    ['club group', ['mid/1', 'mid/2']],
    ['november 2026', ['mid/1', 'mid/2']],
    ['2026-12-06', ['new/1', 'new/2']],
    ['6.12.2026', ['new/1', 'new/2']],
    ['06.12.2026', ['new/1', 'new/2']],
    ['quarry december 2026', ['new/1', 'new/2']],
    // half typed, short, and without a day or a month
    ...['6.12.', '6. 12. 2026', '6.12.26', '6/12/2026', '6.12.20'].map((q) => [q, ['new/1', 'new/2']] as const),
    ['12.2026', ['new/1', 'new/2']],
    ['2026-12', ['new/1', 'new/2']],
    ['2025', ['old/1', 'old/2']],
    ['quarry 2025', ['old/1', 'old/2']],
    ['creedmoor 30.8.2024', ['aug/1', 'aug/2']],
    ['16 march', ['win/1', 'win/2']],
    // a number alone is no date: not 30 August, 22 March, 1 June, 16 March or "Group 1, 6 December"
    ['308', ['win/1', 'win/2']],
    ['223', []],
    ['16', []],
    ['31.12.2026', []],
    ['6.5 creedmoor', ['new/1', 'new/2', 'aug/1', 'aug/2']],
    ['nowhere', []],
  ])('%j finds %j', (query, ids) => {
    expect(idsOf(find(query))).toEqual(ids)
  })
})
