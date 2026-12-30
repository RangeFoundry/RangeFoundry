import { loadCartridges, loadDisciplines, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import { isFinal, nextDistance, sectionsOf, sessionResults } from '../src/index.ts'

const mm = (x: number) => si<'length'>(x / 1000)
const [faces, disciplines, cartridges] = await Promise.all([loadTargetFaces(), loadDisciplines(), loadCartridges()])
const catalogue = { faces, disciplines, cartridges }

const [precision, rapid] = ['issf-25m-precision-50m-pistol', 'issf-25m-rapid-fire-pistol'] as const
const [z9, z20] = ['bds-z9-25m-kurzwaffe', 'bds-z20-25m-intervall'] as const
const air = 'issf-10m-air-rifle'

let n = 0
/** A group with a shot at each of `right`, mm right of the middle. */
const on = (faceId: string, right: readonly number[], disciplineId?: string): Group => ({
  id: `g${++n}`,
  name: '',
  faceId,
  ...(disciplineId !== undefined && { disciplineId }),
  cartridgeId: faceId === air ? '4-5-mm-diabolo' : '38-special',
  distance: mm(faceId === air ? 10_000 : 25_000),
  aim: { x: mm(0), y: mm(0) },
  shots: right.map((x) => ({ x: mm(x), y: mm(0) })),
})
/** `count` shots in the middle: tens. */
const tens = (count: number) => Array.from({ length: count }, () => 0)
const resultsOf = (...groups: Group[]) => resultsIn({ groups })
const resultsIn = (own: Pick<Session, 'groups' | 'distance' | 'disciplineId'>) => {
  const session = { id: 's', date: '2026-12-26', ...own }
  return sessionResults({ format: 'shotbook', version: 10, sessions: [session] }, session, catalogue)
}

// 25 mm for each ring on the precision face, 40 mm on the rapid-fire face from 50 mm on; every shot well inside its ring
const five = { rings: 10 + 9 + 8 + 7 + 6, at: [0, 40, 65, 90, 115] }
const fast = { rings: 10 + 9 + 8 + 5 + 0, at: [0, 70, 110, 230, 262] }

const dsb = 'dsb-25m-grosskaliber-38'

describe('a match on two target faces', () => {
  const half = [on(precision, five.at, dsb), on(rapid, fast.at, dsb)]

  it('adds up each stage out of what its programme allows', () => {
    const { results, ...rest } = resultsOf(...half, ...half, ...half, ...half)
    expect(rest).toEqual({ scored: 8, groups: 8, waiting: 0 })
    expect(results).toMatchObject([
      {
        disciplineId: dsb,
        score: { rings: 4 * five.rings + 4 * fast.rings, countsTenths: false },
        shots: 40,
        programme: 40,
        max: 400,
        state: 'complete',
        cartridgeOpen: false,
        stages: [
          { names: [expect.stringMatching(/^150 Sek/)], score: { rings: 160 }, shots: 20, max: 200, state: 'complete' },
          { names: [expect.stringMatching(/^20 Sek/)], score: { rings: 128 }, shots: 20, max: 200, state: 'complete' },
        ],
      },
    ])
  })
})

/** How many wait in the session, in each result and in each stage of the first. */
const waitingOf = (...groups: Group[]) => {
  const { results, waiting } = resultsOf(...groups)
  return [waiting, ...results.map((r) => r.waiting), ...(results[0]?.stages.map((s) => s.waiting) ?? [])]
}

/** Which results of the session are shown large. */
const isLarge = (...groups: Group[]) => {
  const of = resultsOf(...groups)
  return of.results.map((r) => isFinal(r, of))
}

it('counts the targets that wait for their face, but no shots on plain paper', () => {
  const open = (own: Partial<Group>) => {
    const { faceId: _, ...rest } = on(rapid, fast.at)
    return { ...rest, ...own }
  }
  const done = on(precision, five.at, dsb)
  // of the discipline, of a photo that shows a face, and of another discipline
  expect(waitingOf(done, open({ disciplineId: dsb }), open({ suggestedFaceId: rapid }))).toEqual([2, 2, 2, 2])
  // its discipline is only suggested by the session, and has two faces
  expect(resultsIn({ disciplineId: dsb, groups: [done, open({})] }).waiting).toBe(1)
  expect(waitingOf(done, open({ disciplineId: 'issf-50m-rifle-prone' }))).toEqual([0, 0, 0, 0])
  expect(waitingOf({ ...open({}), leftOpen: ['faceId'] })).toEqual([0])
  expect(waitingOf(open({}))).toEqual([0])
  // the user has cleared the face: that is the answer
  expect(waitingOf(done, open({ disciplineId: dsb, leftOpen: ['faceId'] }))).toEqual([0, 0, 0, 0])
  // a complete match waits for nothing, whatever else was shot
  const match = [on(precision, tens(20), dsb), on(rapid, tens(20), dsb)]
  for (const own of [
    {},
    { disciplineId: dsb },
    { suggestedFaceId: rapid },
    { disciplineId: dsb, suggestedFaceId: air },
  ])
    expect(waitingOf(...match, open(own))).toEqual([0, 0, 0, 0])
  expect(resultsIn({ disciplineId: dsb, groups: [...match, open({})] }).waiting).toBe(0)
  // so it is shown large, and a sum so far never is
  expect(isLarge(...match, open({ disciplineId: dsb }))).toEqual([true])
  expect(isLarge(done, open({ disciplineId: dsb }))).toEqual([false])
  const { disciplineId: _, ...alone } = done
  expect(isLarge(alone, open({ suggestedFaceId: rapid }))).toEqual([false])
})

it('keeps the complete part of a match that is a discipline of its own, while the rest of it waits', () => {
  const kombi = disciplines.find((d) => d.targets.some((x) => x.alsoScoredAs !== undefined && x.shots === 20))
  const part = kombi?.targets.find((x) => x.alsoScoredAs !== undefined)
  if (!kombi || !part) throw new Error('no such match')
  const { faceId: _, ...rest } = on(rapid, tens(5), kombi.id)
  const { results } = resultsOf(on(part.faceId, tens(20), kombi.id), rest)
  expect(results.map((r) => [r.disciplineId, r.waiting])).toEqual([
    [kombi.id, 1],
    [part.alsoScoredAs, 0],
  ])
})

describe('a match with other shots than its programme', () => {
  it('is incomplete with a stage half shot, and names the stage without a shot', () => {
    const { results, ...rest } = resultsOf(on(rapid, [], dsb), on(precision, five.at, dsb))
    expect(rest).toEqual({ scored: 1, groups: 2, waiting: 0 })
    expect(results).toMatchObject([
      { score: { rings: 40 }, shots: 5, programme: 40, max: 400, state: 'incomplete', stages: [{}, { shots: 0 }] },
    ])
    expect(results[0]?.stages[1]).toMatchObject({ score: undefined, programme: 20, state: 'incomplete' })
  })

  it('has no maximum with a shot too many, which the stage before it does not lack', () => {
    const { results } = resultsOf(on(precision, tens(19), dsb), on(rapid, tens(21), dsb))
    expect(results).toMatchObject([
      {
        score: { rings: 400 },
        shots: 40,
        max: undefined,
        state: 'tooMany',
        stages: [
          { state: 'incomplete', max: 200 },
          { state: 'tooMany', max: undefined },
        ],
      },
    ])
  })

  it('counts neither excluded shots nor those on a face it is not shot on, which are a result of their own', () => {
    const { shots, ...group } = on(precision, tens(21), dsb)
    const one = { ...group, shots: shots.map((s, i) => (i === 0 ? { ...s, excluded: true } : s)) }
    const { results } = resultsOf(one, on(rapid, tens(20), dsb), on(air, tens(3), dsb))
    expect(results).toMatchObject([
      { disciplineId: dsb, score: { rings: 400 }, state: 'complete' },
      { disciplineId: undefined, score: { rings: 30 }, shots: 3, max: 30, state: undefined },
    ])
  })

  it('counts a miss as a shot of 0 rings, also in a group without a hole', () => {
    const { results } = resultsOf({ ...on(precision, tens(19), dsb), misses: 1 }, { ...on(rapid, [], dsb), misses: 20 })
    expect(results).toMatchObject([{ score: { rings: 190 }, shots: 40, max: 400, state: 'complete' }])
  })

  it('names the group that lacks shots only where no other can be meant', () => {
    const [short, full, other] = [on(precision, tens(4), dsb), on(precision, tens(5), dsb), on(precision, tens(5), dsb)]
    expect(resultsOf(full, short, other).results[0]?.stages[0]?.lacking).toBe(short.id)
    expect(resultsOf(full, other).results[0]?.stages[0]?.lacking).toBeUndefined()
  })

  it('has a maximum of 600 with 60 shots', () => {
    const { results } = resultsOf(on(precision, tens(30), 'issf-25m-pistol'), on(rapid, tens(30), 'issf-25m-pistol'))
    expect(results).toMatchObject([{ score: { rings: 600 }, max: 600, state: 'complete' }])
  })
})

describe('a Kombi, whose precision stage is a discipline too', () => {
  const [kombi, alone] = ['bds-1101', 'bds-1001'] as const
  const fastPart = on(z20, tens(20), kombi)

  it('gives two results that are not added together', () => {
    const { results } = resultsOf(on(z9, tens(20), kombi), fastPart)
    expect(results).toMatchObject([
      { disciplineId: kombi, score: { rings: 400 }, max: 400, stages: [{ names: ['Präzision'] }, {}] },
      { disciplineId: alone, stageOf: kombi, score: { rings: 200 }, max: 200, state: 'complete' },
    ])
    expect(results).toHaveLength(2)
  })

  it('takes precision shots set to that discipline for both, when together they are its programme', () => {
    for (const own of [20, 10])
      expect(resultsOf(on(z9, tens(own), alone), on(z9, tens(20 - own), kombi), fastPart).results).toMatchObject([
        { disciplineId: kombi, shots: 40, state: 'complete' },
        { disciplineId: alone, stageOf: kombi, shots: 20, state: 'complete' },
      ])
  })

  it('names the groups of each result, whichever discipline they are set to', () => {
    const [own, part] = [on(z9, tens(10), alone), on(z9, tens(10), kombi)]
    expect(resultsOf(own, part, fastPart).results.map((r) => r.groups)).toEqual([
      [own, part, fastPart],
      [own, part],
    ])
  })

  it('keeps them apart when each has its own', () => {
    const { results } = resultsOf(on(z9, tens(20), alone), on(z9, tens(20), kombi), fastPart)
    expect(results).toMatchObject([
      { disciplineId: alone, shots: 20, state: 'complete' },
      { disciplineId: kombi, shots: 40, state: 'complete' },
    ])
    expect(results.map((r) => r.stageOf)).toEqual([undefined, undefined])
  })
})

describe('a Kombi with all stages on one face', () => {
  const kombi = 'bkv-1101'
  const parts = (...counts: number[]) => resultsOf(...counts.map((c) => on(z9, tens(c), kombi))).results

  it('tells the stages apart by the order of the groups when they fit it', () => {
    const results = parts(5, 15, 10, 5, 5)
    expect(results).toMatchObject([
      { disciplineId: kombi, score: { rings: 400 }, max: 400, state: 'complete' },
      { disciplineId: 'bkv-1001', stageOf: kombi, score: { rings: 200 }, max: 200 },
    ])
    expect(results[0]?.stages.map((s) => [...s.names, s.shots])).toEqual([
      ['Präzision', 20],
      ['Intervall', 10],
      ['Zeitserie 20 s', 5],
      ['Zeitserie 10 s', 5],
    ])
    // which groups those are, by which the paper sorts them
    expect(results[0]?.stages.map((s) => s.groups.length)).toEqual([2, 1, 1, 1])
  })

  it.each([
    ['another order', [5, 5, 5, 10, 15], 'complete'],
    ['a part of the programme', [20, 10], 'incomplete'],
  ] as const)('leaves them together with %s', (_, counts, state) => {
    const results = parts(...counts)
    expect(results).toMatchObject([{ programme: 40, max: 400, state }])
    expect(results.map((r) => r.stages.map((s) => s.names))).toEqual([
      [['Präzision', 'Intervall', 'Zeitserie 20 s', 'Zeitserie 10 s']],
    ])
  })
})

const several = 'bds-1201'
const onSeveral = disciplines.find((d) => d.id === several)
/** A sheet of `count` shots at `m`, or at several distances without one. */
const sheet = (m: number | undefined, count: number): Group => {
  const { distance: _, ...group } = on(onSeveral?.targets[0]?.faceId ?? '', tens(count), several)
  return m === undefined ? group : { ...group, distance: mm(m * 1000) }
}
const stagesOf = (...groups: Group[]) =>
  resultsOf(...groups).results.flatMap((r) => r.stages.map((s) => [s.names.join(), s.shots, s.programme]))

describe('a match at several distances on one face', () => {
  it('tells the stages apart by distance, in whatever order they were shot', () => {
    const twice = [20, 5, 15, 10, 10, 15, 5, 20].map((m) => sheet(m, 5))
    expect(resultsOf(...twice).results).toMatchObject([{ programme: 40, state: 'complete' }])
    expect(stagesOf(...twice)).toEqual(
      ['Fertigkeit 5 m', 'Fertigkeit 10 m', 'Fertigkeit 15 m', 'Fertigkeit 20 m']
        .concat(['Parcours 20 m', 'Parcours 15 m', 'Parcours 10 m', 'Parcours 5 m'])
        .map((name) => [name, 5, 5]),
    )
  })

  it('names what is still to be shot at each distance', () => {
    expect(stagesOf(sheet(10, 5), sheet(5, 5))).toEqual([
      ['Fertigkeit 5 m,Parcours 5 m', 5, 10],
      ['Fertigkeit 10 m,Parcours 10 m', 5, 10],
      ['Fertigkeit 15 m,Parcours 15 m', 0, 10],
      ['Fertigkeit 20 m,Parcours 20 m', 0, 10],
    ])
  })

  it('is complete with 5 and 10 m on one sheet, which has no distance', () => {
    const groups = [sheet(undefined, 10), sheet(20, 10), sheet(15, 10), sheet(undefined, 10)]
    expect(resultsOf(...groups).results).toMatchObject([{ shots: 40, max: 400, state: 'complete' }])
    expect(stagesOf(...groups)).toEqual([
      ['Fertigkeit 5 m,Fertigkeit 10 m,Parcours 10 m,Parcours 5 m', 20, 20],
      ['Fertigkeit 15 m,Parcours 15 m', 10, 10],
      ['Fertigkeit 20 m,Parcours 20 m', 10, 10],
    ])
  })

  it.each([
    ['all targets have', [sheet(20, 20), sheet(20, 20)]],
    ['one of them has none and the others have', [sheet(20, 30), sheet(undefined, 10)]],
  ])('stays complete where %s the distance of the session, as in an older file', (_, sheets) => {
    expect(resultsOf(...sheets).results).toMatchObject([{ shots: 40, state: 'complete', max: 400, stages: [{}] }])
  })
})

/** The distance offered to a group after `groups`. */
const next = (...groups: Group[]) => {
  const now = sheet(undefined, 0)
  return onSeveral && nextDistance({ id: 's', date: '2026-12-26', groups: [...groups, now] }, now, onSeveral, faces)
}

it('offers the distance of the first stage that lacks shots, and none after the last', () => {
  expect(next()).toBe(5)
  expect(next(sheet(5, 5))).toBe(10)
  // in yards, and shot before its turn
  expect(next(sheet(5 * 0.9144, 5), sheet(15, 5))).toBe(10)
  // 5 and 10 m on one sheet
  expect(next(sheet(undefined, 10))).toBe(15)
  expect(next(...[5, 10, 15, 20].map((m) => sheet(m, 5)))).toBe(20)
  expect(next(...[5, 10, 15, 20].map((m) => sheet(m, 10)))).toBeUndefined()
  // a target the discipline is not shot on
  expect(next({ ...sheet(undefined, 40), faceId: air })).toBe(5)
})

it('counts shots without a distance for the stages on their face', () => {
  const match = 'cmp-national-match-pistol'
  const discipline = disciplines.find((d) => d.id === match)
  const { distance: _, ...rapidFire } = on('nra-b-8', tens(20), match)
  const now = { ...rapidFire, id: 'now', faceId: 'nra-b-6', shots: [] }
  const session = { id: 's', date: '2026-12-26', groups: [rapidFire, now] }
  expect(discipline && nextDistance(session, now, discipline, faces)).toBe(45.72)
})

describe('a match of which the best shots count', () => {
  const kuchenreuter = 'mlaic-6-kuchenreuter'
  const fives = [115, 115, 115].map((x) => x + 25)

  it('has the score of the best ten out of 100 once all 13 are there, over all its groups', () => {
    const groups = [on(precision, [...fives, 40], kuchenreuter), on(precision, tens(9), kuchenreuter)]
    expect(resultsOf(...groups).results).toMatchObject([
      { score: { rings: 99 }, best: 10, max: 100, shots: 13, programme: 13, state: 'complete' },
    ])
  })

  it('has a miss as one of the 13', () => {
    const groups = [on(precision, tens(9), kuchenreuter), { ...on(precision, [40, 40], kuchenreuter), misses: 2 }]
    expect(resultsOf(...groups).results).toMatchObject([
      { score: { rings: 99 }, max: 100, shots: 13, programme: 13, state: 'complete' },
    ])
    expect(resultsOf({ ...on(precision, tens(9), kuchenreuter), misses: 4 }).results).toMatchObject([
      { score: { rings: 90 }, state: 'complete' },
    ])
  })

  it('counts no excluded shot among them', () => {
    const { shots, ...group } = on(precision, [...tens(10), ...fives, 0], kuchenreuter)
    const one = { ...group, shots: shots.map((s, i) => (i === 0 ? { ...s, excluded: true } : s)) }
    expect(resultsOf(one).results).toMatchObject([{ score: { rings: 100 }, shots: 13, state: 'complete' }])
  })

  it.each([
    [12, 'incomplete'],
    [14, 'tooMany'],
  ] as const)('has the sum of all and no maximum with %i shots', (count, state) => {
    const [result] = resultsOf(on(precision, tens(count), kuchenreuter)).results
    expect(result).toMatchObject({ score: { rings: 10 * count }, best: 10, max: undefined, state })
  })
})

describe('a match that leaves a choice of distance or class', () => {
  const prone = 'nsra-50-yd-prone-40'
  const [metres, yards] = ['issf-50m-rifle', 'nsra-1989-long-range-50-yd'] as const

  it('has the programme of the one that was shot', () => {
    expect(resultsOf(on(metres, tens(40), prone)).results).toMatchObject([
      { score: { rings: 400 }, programme: 40, max: 400, state: 'complete', stages: [{ names: ['50 metres'] }] },
    ])
  })

  it('has a result for each when both were shot, never added together', () => {
    const [far, near] = [on(metres, tens(40), prone), on(yards, tens(20), prone)]
    expect(resultsOf(far, near).results).toMatchObject([
      { shots: 40, max: 400, state: 'complete', groups: [{ id: far.id }] },
      { shots: 20, max: 400, state: 'incomplete', groups: [{ id: near.id }] },
    ])
  })

  it('goes by the distance where both are shot on one face, without a distance by the first', () => {
    const { distance: _, ...open } = on('nsra-pistol-pl14', tens(30), 'nsra-light-sport-rifle')
    const [near, far] = [18_288, 25_000].map((x) => ({ ...open, id: `at ${x}`, distance: mm(x) }))
    if (!near || !far) throw new Error('two')
    const [at20Yards, at25Metres] = ['20 yards', '25 metres'].map((name) => ({
      shots: 30,
      programme: 30,
      max: 300,
      state: 'complete',
      stages: [{ names: [name] }],
    }))
    expect(resultsOf(near, far).results).toMatchObject([at20Yards, at25Metres])
    expect(resultsOf(far).results).toMatchObject([at25Metres])
    expect(resultsOf(open).results).toMatchObject([at20Yards])
  })

  it.each([
    ['its three positions on the face of the distance', 'cmp-smallbore-3-position', metres, 60],
    ['one programme where both are shot on one face', 'nsra-light-sport-rifle', 'nsra-pistol-pl14', 30],
  ] as const)('has %s', (_, id, faceId, shots) => {
    expect(resultsOf(on(faceId, tens(shots), id)).results).toMatchObject([
      { programme: shots, max: shots * 10, state: 'complete' },
    ])
  })
})

describe('a choice of distance on one face', () => {
  const light = 'nsra-light-sport-rifle'
  const at = (m: number | undefined, count: number): Group => {
    const { distance: _, ...group } = on('nsra-pistol-pl14', tens(count), light)
    return m === undefined ? group : { ...group, distance: mm(m * 1000) }
  }

  it('is told by the distance of the target, else that of the session', () => {
    const at25 = [{ shots: 30, programme: 30, state: 'complete', stages: [{ names: ['25 metres'] }] }]
    expect(resultsOf(at(undefined, 15), at(25, 15)).results).toMatchObject(at25)
    expect(resultsIn({ distance: mm(25_000), groups: [at(undefined, 30)] }).results).toMatchObject(at25)
    const own = resultsIn({ distance: mm(25_000), groups: [at(18.288, 30)] }).results
    expect(own).toMatchObject([{ stages: [{ names: ['20 yards'] }] }])
  })

  it('offers the distance that was shot, and no other once its programme is complete', () => {
    const discipline = disciplines.find((d) => d.id === light)
    const now = at(undefined, 0)
    const session = { id: 's', date: '2026-12-26' }
    const offered = (...groups: Group[]) =>
      discipline && nextDistance({ ...session, groups: [...groups, now] }, now, discipline, faces)
    expect(offered(at(25, 15))).toBe(25)
    expect(offered(at(25, 30))).toBeUndefined()
    // the other choice is over, not the one of this session
    const both = { ...session, distance: mm(25_000), groups: [at(18.288, 30), now] }
    expect(discipline && nextDistance(both, now, discipline, faces)).toBe(25)
  })
})

it('shows no empty stage beside the shots on a target that the catalogue named before', () => {
  const [result] = resultsOf(on(precision, tens(15), 'dsb-luntenschlossgewehr-50m')).results
  expect(result).toMatchObject({ score: { rings: 150 }, stages: [{ faceId: precision, shots: 15 }] })
  expect(result?.stages).toHaveLength(1)
})

describe('the maximum', () => {
  it('is in tenths where the discipline counts them', () => {
    const [result] = resultsOf(on(air, tens(60), 'issf-10m-air-rifle')).results
    expect(result).toMatchObject({ score: { tenths: 654, countsTenths: true }, max: 654, state: 'complete' })
  })

  it('is that of the shots fired without a discipline, over all faces, and there is no programme', () => {
    const { results } = resultsOf(on(precision, five.at), on(rapid, fast.at), on(rapid, tens(1)))
    expect(results).toMatchObject([
      {
        score: { rings: 40 + 32 + 10 },
        shots: 11,
        programme: undefined,
        max: 110,
        state: undefined,
        stages: [
          { faceId: precision, names: [], score: { rings: 40 }, max: 50 },
          { faceId: rapid, names: [], score: { rings: 42 }, max: 60 },
        ],
      },
    ])
  })

  it('is missing without a result: a session without a score has none', () => {
    expect(resultsOf(on(precision, []))).toEqual({ results: [], scored: 0, groups: 1, waiting: 0 })
  })
})

it('puts each group once under its stage, and one without a score with the others on its face', () => {
  const [slow, quick, empty, other] = [
    on(precision, five.at, dsb),
    on(rapid, fast.at, dsb),
    on(precision, [], dsb),
    on(air, []),
  ]
  const groups = [quick, empty, slow, other]
  expect(sectionsOf(groups, resultsOf(...groups)).map((s) => [s.stage?.faceId, s.faceId, s.groups])).toEqual([
    [precision, precision, [empty, slow]],
    [rapid, rapid, [quick]],
    [undefined, air, [other]],
  ])
})
