import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, ShotbookFile } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { expect, it } from 'vitest'
import {
  type Chosen,
  cutTo,
  type IdsOf,
  isOf,
  mixedKinds,
  optionsOf,
  resultsByDiscipline,
  wholeResults,
} from '../src/index.ts'

const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
const dsb = 'dsb-25m-grosskaliber-38'

/** 20 shots in the middle of one of the two targets of a match. */
const on = (id: string, stage: 'precision-50m' | 'rapid-fire', weaponId?: string): Group => ({
  id,
  name: '',
  faceId: `issf-25m-${stage}-pistol`,
  disciplineId: dsb,
  cartridgeId: '38-special',
  distance: si(25),
  ...(weaponId && { weaponId }),
  aim: { x: si(0), y: si(0) },
  shots: Array.from({ length: 20 }, () => ({ x: si(0), y: si(0) })),
})
const file: ShotbookFile = {
  format: 'shotbook',
  version: 11,
  sessions: [
    { id: 'both', date: '2026-12-03', groups: [on('1', 'precision-50m', 'a'), on('2', 'rapid-fire', 'b')] },
    { id: 'one', date: '2026-12-02', groups: [on('3', 'precision-50m', 'a'), on('4', 'rapid-fire', 'a')] },
    { id: 'half', date: '2026-12-01', groups: [on('5', 'precision-50m', 'b'), on('6', 'rapid-fire')] },
  ],
}
const idsOf: IdsOf = {
  discipline: (g) => [g.disciplineId],
  weapon: (g) => [g.weaponId],
  ammunition: (g) => [g.ammunitionId],
  cartridge: (g) => [g.cartridgeId],
}
const results = resultsByDiscipline(file, { faces, disciplines, cartridges }).get(dsb) ?? []

const left = (chosen: Chosen) => {
  const sessions = cutTo(file.sessions, (g) => isOf(g, chosen, idsOf))
  const shown = new Set(sessions.flatMap((s) => s.groups))
  return {
    groups: sessions.map((s) => [s.id, ...s.groups.map((g) => g.id)]),
    results: wholeResults(results, shown).map((r) => [r.session.id, r.score?.rings, r.shots]),
    mixed: mixedKinds(results, shown, chosen, idsOf),
  }
}

it('counts the groups of a session shot with two weapons for each, and its result for neither', () => {
  expect(left({})).toMatchObject({
    results: [
      ['both', 400, 40],
      ['one', 400, 40],
      ['half', 400, 40],
    ],
    mixed: [],
  })
  expect(left({ weapon: 'a' })).toEqual({
    groups: [
      ['both', '1'],
      ['one', '3', '4'],
    ],
    // never a part of one, with 200 of 400
    results: [['one', 400, 40]],
    mixed: ['weapon'],
  })
  // nor for the one where the other group names none
  expect(left({ weapon: 'b' })).toEqual({
    groups: [
      ['both', '2'],
      ['half', '5'],
    ],
    results: [],
    mixed: ['weapon'],
  })
  expect(left({ cartridge: '38-special' })).toMatchObject({ results: [{}, {}, {}], mixed: [] })
})

it('offers what was used, the last first, with its sessions under what else is chosen, also with none', () => {
  const { sessions } = file
  const now = sessions.slice(1, 2)
  expect(optionsOf('weapon', { of: sessions, now: sessions, chosen: { weapon: 'a' }, idsOf })).toEqual([
    { id: 'a', sessions: 2 },
    { id: 'b', sessions: 2 },
  ])
  expect(optionsOf('weapon', { of: sessions, now, chosen: {}, idsOf })).toEqual([
    { id: 'a', sessions: 1 },
    { id: 'b', sessions: 0 },
  ])
  expect(optionsOf('ammunition', { of: sessions, now, chosen: {}, idsOf })).toEqual([])
})
