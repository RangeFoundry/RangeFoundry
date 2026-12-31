import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { fewerShots } from '../src/index.ts'

const mm = (x: number) => si<'length'>(x / 1000)
const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
const records = { faces, disciplines, cartridges }

const [precision, rapid] = ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol'] as const
/** 20 shots on one face; 20 on each of two; twice 15 on one face. */
const [one, two, twice] = ['bds-1001', 'dsb-25m-grosskaliber-38', 'bds-6142'] as const
const z9 = 'bds-z9-25m-kurzwaffe'
/** It names no number of shots. */
const [open, rifle] = ['dsb-feuerstutzen-50m', 'issf-50m-rifle'] as const

let made = 0
/** A target with `n` holes. */
const sheet = (n: number, own: Partial<Group> = {}): Group => ({
  id: `g${++made}`,
  name: '',
  faceId: z9,
  cartridgeId: '9-mm-luger',
  distance: mm(25_000),
  aim: { x: mm(0), y: mm(0) },
  shots: Array.from({ length: n }, (_, i) => ({ x: mm(i / 5), y: mm(0) })),
  ...own,
})
const sheets = (counts: readonly number[], own?: Partial<Group>) => counts.map((n) => sheet(n, own))

/** What is asked of each target of a session, as "4/5"; the ones nothing is asked of are left out. */
const asked = (groups: Group[]): string[] => {
  const session = { id: 's', date: '2026-12-26', groups }
  return groups.flatMap(({ id }) => {
    const fewer = fewerShots({ format: 'shotbook', version: 11, sessions: [session] }, session, id, records)
    return fewer ? [`${fewer.here}/${fewer.others}`] : []
  })
}

describe('with a programme', () => {
  const of = { disciplineId: one }
  it.each<[string, Group[], string[]]>([
    ['4 x 5', sheets([5, 5, 5, 5], of), []],
    ['2 x 10', sheets([10, 10], of), []],
    ['1 x 20', sheets([20], of), []],
    ['3 x 5 so far', sheets([5, 5, 5], of), []],
    ['5 x 5, too many', sheets([5, 5, 5, 5, 5], of), []],
    ['5, 5, 5, 4', sheets([5, 5, 5, 4], of), ['4/5']],
    ['5, 5, 5, 3', sheets([5, 5, 5, 3], of), ['3/5']],
    ['5, 5, 5, 4 and a miss', [...sheets([5, 5, 5], of), sheet(4, { ...of, misses: 1 })], []],
    ['5, 5, 5, 6, too many', sheets([5, 5, 5, 6], of), []],
    ['4, 6, 5, 5, which fits', sheets([4, 6, 5, 5], of), []],
    [
      'two faces, one hole lost on the first',
      [
        ...sheets([5, 5, 5, 4], { disciplineId: two, faceId: precision }),
        ...sheets([5], { disciplineId: two, faceId: rapid }),
      ],
      ['4/5'],
    ],
    ['two stages on one face, 15 + 15', sheets([15, 15], { disciplineId: twice }), []],
    ['a sheet photographed again: 5, 10, 5', sheets([5, 10, 5], of), []],
    ['a full programme and one target more', sheets([5, 5, 5, 5, 4], of), []],
    ['two fewer, but only one is left to shoot', sheets([3, 3, 3, 3, 3, 3, 1], of), []],
  ])('%s', (_, groups, expected) => {
    expect(asked(groups)).toEqual(expected)
  })
})

describe('with room in the programme', () => {
  const of = { disciplineId: one }
  it.each<[string, Group[], string[]]>([
    ['three others are the least', sheets([5, 5, 4], of), []],
    ['one fewer than three others', sheets([5, 4, 5, 5], of), ['4/5']],
    ['three fewer are a shorter series', sheets([5, 5, 5, 2], of), []],
    ['the others differ', sheets([4, 4, 4, 3, 3], of), []],
    ['without a discipline', sheets([5, 4, 5, 5]), []],
    [
      'a discipline that does not say its number of shots',
      sheets([5, 4, 5, 5], { disciplineId: open, faceId: rifle }),
      [],
    ],
    ['another distance', [...sheets([5, 5, 5], of), sheet(4, { ...of, distance: mm(50_000) })], []],
    ['another face', [...sheets([5, 5, 5], of), sheet(4, { ...of, faceId: rapid })], []],
  ])('%s', (_, groups, expected) => {
    expect(asked(groups)).toEqual(expected)
  })

  it('does not take a shot that the user left out for a lost one', () => {
    const five = sheet(5, of)
    const shots = five.shots.map((shot, i) => (i === 0 ? { ...shot, excluded: true } : shot))
    expect(asked([...sheets([5, 5, 5], of), { ...five, shots }])).toEqual([])
    // nor is it asked about beside one that is
    expect(asked([...sheets([5, 5, 5], of), { ...five, shots: shots.slice(0, 4) }])).toEqual(['4/5'])
  })
})
