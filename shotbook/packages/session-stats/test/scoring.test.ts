import {
  type Cartridge,
  type Discipline,
  loadCartridges,
  loadDisciplines,
  loadTargetFaces,
  ownTargetFace,
} from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  cartridgeOpen,
  compare,
  groupTotal,
  pointsPerShot,
  scoreOf,
  sessionResults,
  withPhotoHole,
} from '../src/index.ts'

const mm = (x: number) => si<'length'>(x / 1000)
const faces = await loadTargetFaces()

// a 10 and a 9 with a 4.5 mm hole on the 10 m air rifle face
const group: Group = {
  id: 'g',
  name: 'G',
  faceId: 'issf-10m-air-rifle',
  distance: mm(10_000),
  aim: { x: mm(0), y: mm(0) },
  shots: [
    { x: mm(0), y: mm(0) },
    { x: mm(3), y: mm(0) },
  ],
}
const session: Session = { id: 's', date: '2026-12-01', groups: [group] }
const total = (g: Group, r: Parameters<typeof scoreOf>[1]) => {
  const score = scoreOf(g, r)
  return score && ('issue' in score ? score.issue.code : score.score.total)
}

const resultsOf = (groups: Group[], r: Parameters<typeof sessionResults>[2], of: Session = session) =>
  sessionResults({ format: 'shotbook', version: 11, sessions: [] }, { ...of, groups }, r).results

describe('scoreOf', () => {
  it('takes the face event nearest the distance, with its gauge', () => {
    expect(total(group, { faces })).toBe(19)
  })

  it('takes the event of the discipline of the group on that face', () => {
    const discipline: Discipline = {
      id: 'd',
      name: 'D',
      federation: 'f',
      distance: { value: 10_000, unit: 'm' },
      targets: [{ faceId: 'issf-10m-air-rifle', eventId: 'no-such-event' }],
    }
    // an unknown event has no gauge: the hole size comes from the cartridge, else it is the usual one
    const g = { ...group, disciplineId: 'd', cartridgeId: 'c' }
    expect(total(g, { faces, disciplines: [discipline] })).toBe(19)
    const cartridge: Cartridge = { id: 'c', name: 'C', bulletDiameter: { value: 4.5 } }
    expect(total(g, { faces, disciplines: [discipline], cartridges: [cartridge] })).toBe(19)
  })

  it('counts anew once any of the records is another', () => {
    const g = { ...group, disciplineId: 'd', cartridgeId: 'c' }
    const target = { faceId: 'issf-10m-air-rifle', eventId: 'no-such-event' }
    const disciplines = [{ id: 'd', targets: [target] }]
    const cartridges = [{ id: 'c', bulletDiameter: { value: 4.5 } }]
    expect(total(g, { faces, disciplines, cartridges })).toBe(19)
    expect(total(g, { faces, disciplines, cartridges: [{ id: 'c', bulletDiameter: { value: 11 } }] })).toBe(20)
    expect(total(g, { faces, disciplines: [], cartridges: [] })).toBe(19)
    expect(total(g, { faces: [], disciplines, cartridges })).toBeUndefined()
    expect(total({ ...g, shots: g.shots.slice(1) }, { faces, disciplines, cartridges })).toBe(9)
  })

  it('takes the bullet of the cartridge over the gauge of an event no discipline chose', () => {
    // 28.5 mm from the centre of the precision pistol face: a 9 with the first event's 5.6 mm, a 10 with 9.03 mm
    const shots = [{ x: mm(28.5), y: mm(0) }]
    const faceId = 'issf-25m-precision-50m-pistol'
    const far = { ...group, faceId, shots, distance: mm(25_000), cartridgeId: 'c' }
    const cartridge: Cartridge = { id: 'c', name: 'C', bulletDiameter: { value: 9.03 } }
    expect(total(far, { faces, cartridges: [cartridge] })).toBe(10)
    expect(total(far, { faces, cartridges: [{ id: 'c' }] })).toBe(9)
    const discipline: Discipline = {
      id: 'd',
      name: 'D',
      federation: 'f',
      distance: { value: 25_000, unit: 'm' },
      targets: [{ faceId: far.faceId, eventId: faces.find((f) => f.id === far.faceId)?.events[0]?.id ?? '' }],
    }
    const chosen = { ...far, disciplineId: 'd' }
    expect(total(chosen, { faces, disciplines: [discipline], cartridges: [cartridge] })).toBe(9)
  })
})

describe('an old group whose discipline moved to a new face with the same rings', () => {
  // 28.5 mm from the centre: a 10 with the 9.03 mm bullet, a 9 with a guessed 5.6 mm hole
  const { distance: _, ...near } = group
  const old: Group = {
    ...near,
    faceId: 'issf-25m-precision-50m-pistol',
    disciplineId: 'bds-1201',
    cartridgeId: '9-mm-luger',
    shots: [{ x: mm(28.5), y: mm(0) }],
  }

  it('keeps its score on its own face, also without a distance', async () => {
    const r = { faces, disciplines: await loadDisciplines(), cartridges: await loadCartridges() }
    const score = scoreOf(old, r)
    // the old face counts tenths, the new one does not
    expect(score).toMatchObject({ score: { total: 10, decimalTotal: 10 } })
    expect(scoreOf({ ...old, distance: mm(25_000) }, r)).toEqual(score)
    expect(resultsOf([old, { ...old, id: 'h' }], r)).toMatchObject([
      { disciplineId: 'bds-1201', score: { rings: 20, tenths: 20, countsTenths: false }, shots: 2 },
    ])
  })

  it('is set against a new group on the new face in whole rings alone', () => {
    const fresh = { ...old, faceId: 'bds-z9-25m-kurzwaffe' }
    expect(pointsOf([old], [fresh], [old, fresh])).toEqual([
      [{ value: 10 }, { value: 10, delta: 0 }, { value: 10, delta: 0 }],
      [{ value: 10 }, {}, {}],
    ])
  })

  it('takes the smallest usual hole without a cartridge, and says so', async () => {
    const r = { faces, disciplines: await loadDisciplines(), cartridges: await loadCartridges() }
    const { cartridgeId: __, ...bare } = old
    for (const g of [bare, { ...bare, distance: mm(25_000) }])
      expect(scoreOf(g, r)).toMatchObject({ score: { total: 9 }, assumed: { hole: 0.0056 } })
  })
})

describe('the Swiss service pistol sheet, wider than the Dutch one with the same rings', () => {
  // ring 6 is 500 mm wide: the edge of the sheet decides
  it.each([
    ['ssv-feldschiessen-25m', 'ssv-ordonnanz-25m-pistole', 233, 6],
    ['ssv-feldschiessen-25m', 'ssv-ordonnanz-25m-pistole', 241, 0],
    // saved before it had a face of its own
    ['ssv-feldschiessen-25m', 'knsa-militair-pistool', 233, 6],
    ['ssv-feldschiessen-25m', 'knsa-militair-pistool', 241, 0],
    ['knsa-militair-pistool-24', 'knsa-militair-pistool', 233, 0],
  ])('%s on %s, %d mm to the side, scores %d', async (disciplineId, faceId, x, points) => {
    const g: Group = { ...group, faceId, disciplineId, cartridgeId: '9-mm-luger', shots: [{ x: mm(x), y: mm(0) }] }
    expect(total(g, { faces, disciplines: await loadDisciplines(), cartridges: await loadCartridges() })).toBe(points)
  })
})

describe('the corrected targets', () => {
  // [discipline, its face, a cartridge, mm right of the centre, points]; the face of before gave the points in the comment
  it.each([
    ['kyf-gk-l4-50m', 'dskyu-15m-pistol-32', '308-win', 60, 6], // 8
    ['dsu-dlrms', 'dsu-b4-feldwertung', '4-5-mm-diabolo', 0, 3], // 10
    ['dsu-dlrms', 'dsu-b4-feldwertung', '4-5-mm-diabolo', 40, 2], // 7
    ['dsu-dlhms', 'dsu-b4-feldwertung', '4-5-mm-diabolo', 80, 1], // 2
    ['bdmp-zg-7-supermagnum-1200m', 'bdmp-nr12', '338-lapua-mag', 800, 5], // 0
    ['bdmp-zg-7-supermagnum-1200m', 'bdmp-nr12', '338-lapua-mag', 930, 0],
  ])('%s counts on %s with %s, %d mm off, as %d', async (...[disciplineId, faceId, cartridgeId, x, points]) => {
    const disciplines = await loadDisciplines()
    expect(disciplines.find((d) => d.id === disciplineId)?.targets.map((t) => t.faceId)).toEqual([faceId])
    const g: Group = { ...group, faceId, disciplineId, cartridgeId, shots: [{ x: mm(x), y: mm(0) }] }
    expect(total(g, { faces, disciplines, cartridges: await loadCartridges() })).toBe(points)
  })
})

const at = (...x: number[]) => x.map((each) => ({ x: mm(each), y: mm(0) }))
const event = (id: string, metres: number, gauge?: number) => ({
  id,
  name: id,
  scoring: 'touch' as const,
  distance: { value: metres * 1000 },
  ...(gauge !== undefined && { gauge: { value: gauge } }),
})

describe('a group without a discipline on a face that got more events', async () => {
  const records = { faces, cartridges: await loadCartridges() }
  const { distance: _, ...near } = group

  it('scores without a distance where every event counts the same, also in the total of its session', () => {
    const g = { ...near, faceId: 'bds-z20-25m-intervall', cartridgeId: '9-mm-luger', shots: at(0, 60) }
    expect(faces.find((f) => f.id === g.faceId)?.events.length).toBeGreaterThan(1)
    expect(total(g, records)).toBe(19)
    expect(resultsOf([g, { ...g, id: 'h' }], records)).toMatchObject([{ score: { rings: 38 } }])
  })

  it('takes the nearest event that says how large the hole is', () => {
    const face = {
      id: 'f',
      rings: [
        { value: 9, diameter: { value: 40 } },
        { value: 10, diameter: { value: 20 } },
      ],
      blackDiameter: { value: 40 },
      events: [event('near', 25), event('known', 50, 5.6), event('far', 300, 9)],
    }
    // 14 mm off: a 10 only with the hole of 9 mm
    const g = { ...near, faceId: 'f', shots: at(14) }
    expect(total({ ...g, distance: mm(25_000) }, { faces: [face] })).toBe(9)
    expect(total({ ...g, distance: mm(200_000) }, { faces: [face] })).toBe(10)
    expect(scoreOf(g, { faces: [face] })).toMatchObject({ score: { total: 9 }, assumed: { hole: 0.0056 } })
    expect(total({ ...g, shots: at(0) }, { faces: [{ ...face, events: face.events.slice(1) }] })).toBe(10)
    expect(total(g, { faces: [{ ...face, events: [event('near', 25), event('other', 50)] }] })).toBe(9)
  })

  it('needs no distance where only some events say how large the hole is', () => {
    // one of its events has an air gun hole
    const g = { ...near, faceId: 'dsu-b4', shots: at(0) }
    expect(total(g, records)).toBe(10)
    expect(total({ ...g, cartridgeId: '4-5-mm-diabolo' }, records)).toBe(10)
  })

  it('takes the hole of the own federation of the face where its event is about as near', () => {
    const face = {
      id: 'f',
      federation: 'own',
      rings: [
        { value: 9, diameter: { value: 40 } },
        { value: 10, diameter: { value: 20 } },
      ],
      blackDiameter: { value: 40 },
      events: [event('own', 25, 5.6), { ...event('guest', 22.86, 9.65), federation: 'guest' }],
    }
    // 14 mm off: a 10 only with the hole of 9.65 mm
    const g = { ...near, faceId: 'f', shots: at(14) }
    expect(total({ ...g, distance: mm(23_000) }, { faces: [face] })).toBe(9)
    expect(total({ ...g, distance: mm(20_000) }, { faces: [face] })).toBe(10)
  })
})

describe('scoreOf with something missing', () => {
  it('needs a distance only where no rule of the face is usual and they count the shots otherwise', () => {
    const { distance: _, ...near } = group
    const scored = (faceId: string, x: number) =>
      scoreOf({ ...near, faceId, shots: [{ x: mm(x), y: mm(0) }] }, { faces })
    // by the centre in one of its two events, by the edge in the other
    expect(scored('assra-1', 0)).toMatchObject({ score: {} })
    const rings = faces.find((f) => f.id === 'assra-1')?.rings ?? []
    const line = (rings[1]?.diameter.value ?? 0) / 2
    expect(scored('assra-1', line + 1)).toEqual({ issue: { code: 'no-distance', params: {} } })
  })

  it('reads nothing from the session: its values are only suggestions', () => {
    const { distance: _, ...near } = {
      ...group,
      faceId: 'issf-25m-precision-50m-pistol',
      shots: [{ x: mm(28.5), y: mm(0) }],
    }
    const said = { ...session, distance: mm(25_000), disciplineId: 'd', cartridgeId: '9-mm-luger' }
    expect(resultsOf([near], { faces }, said)).toMatchObject([{ disciplineId: undefined, score: { rings: 9 } }])
  })

  it('has no score without a face, or before the faces load', () => {
    const { faceId: _, ...plain } = group
    expect(scoreOf(plain, { faces })).toBeUndefined()
    expect(scoreOf(group, {})).toBeUndefined()
  })

  it('totals the scored groups of a session', () => {
    const two = { ...session, groups: [group, { ...group, id: 'h' }, { ...group, id: 'i', faceId: 'none' }] }
    expect(resultsOf(two.groups, { faces })).toMatchObject([
      { score: { rings: 38, tenths: 41.4, countsTenths: false }, shots: 4, max: 40 },
    ])
    expect(resultsOf(two.groups, {})).toEqual([])
    // as many points per shot as each of the two alone, without the excluded shot and the group that has no score
    const one = pointsPerShot([group], { faces })
    expect(one.scoreTenths?.value).toBeCloseTo(20.7 / group.shots.filter((s) => !s.excluded).length, 9)
    const left = { ...group, shots: [...group.shots, { x: mm(0), y: mm(0), excluded: true }] }
    expect(pointsPerShot([left, ...two.groups.slice(1)], { faces })).toEqual(one)
    expect(pointsPerShot(two.groups, {})).toEqual({})
  })
})

const catalogue = { faces, disciplines: await loadDisciplines(), cartridges: await loadCartridges() }

describe('the rules of the disciplines', () => {
  // [mm from the centre, value]
  it.each([
    [0, 10],
    [1.5, 10],
    [2.42, 10],
    [2.43, 9],
    [4.5, 9],
    [4.87, 8],
    [7.3, 8],
    [8, 7],
    [10, 6],
    [13, 5],
    [17, 4],
    [19.5, 0],
  ])('NRA/USAS-50: a hole %d mm off counts %d, the 10 only where it covers the dot', (off, value) => {
    for (const disciplineId of ['nra-smallbore-metric-position-50-ft', 'cmp-smallbore-3-position-50-ft']) {
      const g = { ...group, faceId: 'nra-usas-50', disciplineId, shots: [{ x: mm(0), y: mm(off) }] }
      expect(total(g, catalogue)).toBe(value)
    }
  })

  // [discipline, its face, mm from the centre of an inner ten, and of a ten that is none]
  it.each([
    ['dgi-riffel-15m', 'dgi-15m-m84', 1.69, 1.7],
    ['dgi-luftriffel-15m', 'dgi-15m-m96g', 1.49, 1.5],
    ['dskyu-riffel-15m', 'dskyu-15m-rifle-m1982', 1.45, 1.46],
  ])('%s on %s: the inner ten ends at %d mm', (disciplineId, faceId, last, past) => {
    const g = { ...group, faceId, disciplineId, shots: [last, past].map((x) => ({ x: mm(x), y: mm(0) })) }
    const score = scoreOf(g, catalogue)
    if (!score || 'issue' in score) throw new Error('no score')
    expect(score.score.shots).toMatchObject([
      { value: 10, innerTen: true },
      { value: 10, innerTen: false },
    ])
  })
})

const totalWith = (more: Partial<Group>) => groupTotal({ ...group, ...more }, catalogue)
const totalsOf = (...groups: Group[]) => resultsOf(groups, catalogue).map((r) => r.score)

describe('whole rings or tenths', () => {
  it('are for the discipline to say, on one face; without a discipline whole rings count', () => {
    const both = { rings: 19, tenths: 20.7 }
    expect(totalWith({ disciplineId: 'issf-10m-air-rifle' })).toEqual({ ...both, countsTenths: true })
    expect(totalWith({ disciplineId: 'uits-c103p' })).toEqual({ ...both, countsTenths: false })
    expect(totalWith({ disciplineId: 'dsb-gewehr-10m' })).toEqual({ ...both, countsTenths: false })
    expect(totalWith({})).toEqual({ ...both, countsTenths: false })
    // a face without tenths, chosen against the discipline
    const other = totalWith({ disciplineId: 'issf-10m-air-rifle', faceId: 'nra-usas-50', cartridgeId: '22-long-rifle' })
    expect(other).toEqual({ rings: 19, tenths: undefined, countsTenths: false })
  })

  it('add up in a session for each discipline apart, and without one over all faces', () => {
    const tenths = { ...group, disciplineId: 'issf-10m-air-rifle' }
    const one = { rings: 19, tenths: 20.7 }
    expect(totalsOf(tenths, tenths)).toEqual([{ rings: 38, tenths: 41.4, countsTenths: true }])
    const [inTenths, inWhole] = [
      { ...one, countsTenths: true },
      { ...one, countsTenths: false },
    ]
    expect(totalsOf(tenths, group)).toEqual([inTenths, inWhole])
    expect(totalsOf(tenths, { ...group, disciplineId: 'dsb-gewehr-10m' })).toEqual([inTenths, inWhole])
    const whole = { ...group, faceId: 'nra-usas-50', cartridgeId: '22-long-rifle' }
    expect(totalsOf(group, whole)).toEqual([{ rings: 38, tenths: undefined, countsTenths: false }])
    expect(totalsOf(tenths, { ...tenths, disciplineId: 'uits-c103p', shots: [] })).toEqual([inTenths])
  })

  it('add up to the tenth, where the sum in binary lies a hair below it', () => {
    // 10.1 + 10.2 is 20.299999999999997
    const [low, high] = [2.1, 1.9].map((x) => [{ x: mm(x), y: mm(0) }])
    const tenths = { ...group, disciplineId: 'issf-10m-air-rifle' }
    const groups = [
      { ...tenths, shots: low ?? [] },
      { ...tenths, shots: high ?? [] },
    ] as const
    expect(groups.map((g) => groupTotal(g, catalogue)?.tenths)).toEqual([10.1, 10.2])
    expect(totalsOf(...groups)).toMatchObject([{ tenths: 20.3 }])
  })
})

/** The groups on each side, and the rows of their points. */
const pointsOf = (...sides: Group[][]) =>
  compare(sides.map((of) => ({ shotCount: { value: si<'count'>(1) }, ...pointsPerShot(of, catalogue) })))
    .filter((row) => row.metric === 'score' || row.metric === 'scoreTenths')
    .map((row) => row.cells)

describe('points per shot', () => {
  // two shots count: 19 whole rings, 20.7 in tenths
  const shots = group.shots.filter((s) => !s.excluded)
  const [whole, tenths] = [19 / shots.length, 20.7 / shots.length]
  const issf = { ...group, disciplineId: 'issf-10m-air-rifle' }
  const dsb = { ...group, disciplineId: 'dsb-gewehr-10m' }
  const plain = { ...group, faceId: 'nra-usas-50', cartridgeId: '22-long-rifle' }

  it('are in both ways on both sides, also where one discipline counts whole rings and the other tenths', () => {
    expect(pointsOf([dsb], [issf])).toEqual([
      [{ value: whole }, { value: whole, delta: 0 }],
      [{ value: tenths }, { value: tenths, delta: 0 }],
    ])
    expect([dsb, issf].map((g) => pointsPerShot([g], catalogue).countsTenths)).toEqual([false, true])
  })

  it('have no tenths on a target without them', () => {
    expect(pointsOf([plain], [issf])).toEqual([
      [{ value: whole }, { value: whole, delta: 0 }],
      [{}, { value: tenths }],
    ])
  })

  it('are over all scored shots of a session of both kinds, in tenths only where every target has them', () => {
    // one more shot, a 9
    const nine = [{ x: mm(3), y: mm(0) }]
    const all = (19 + 9) / (shots.length + 1)
    const third = { ...group, shots: nine }
    const both = pointsPerShot([issf, third], catalogue)
    expect(both).toMatchObject({ score: { value: all }, countsTenths: false })
    expect(both.scoreTenths?.value).toBeCloseTo((20.7 + 9.8) / (shots.length + 1), 9)
    const low = { ...plain, shots: [{ x: mm(0), y: mm(4.5) }] }
    expect(pointsPerShot([issf, low], catalogue)).toEqual({ score: { value: all }, countsTenths: false })
  })
})

/** Without a distance. */
const { distance: __, ...undistanced } = group
const scoredAt = (faceId: string, x: number, more: Partial<Group> = {}) => {
  const score = scoreOf({ ...undistanced, faceId, shots: [{ x: mm(x), y: mm(0) }], ...more }, catalogue)
  if (!score || 'issue' in score) throw new Error('no score')
  return score
}

describe('the hole read from the photo', () => {
  it('is kept only where it gives other rings and no cartridge is said', () => {
    const faceId = 'issf-25m-precision-50m-pistol'
    const hole = 0.00903
    const { faceId: ___, ...plain } = undistanced
    const shot = (x: number, more: Partial<Group> = {}): Group => ({
      ...plain,
      suggestedFaceId: faceId,
      shots: [{ x: mm(x), y: mm(0) }],
      ...more,
    })
    const read = withPhotoHole(shot(28.5), hole, catalogue)
    expect(read).toEqual({ ...shot(28.5), holeFromPhoto: hole })
    expect(scoreOf({ ...read, faceId }, catalogue)).toMatchObject({
      score: { total: 10 },
      assumed: { hole, fromPhoto: true },
    })
    // also where it is the size that would be assumed: it is known now
    const small = withPhotoHole(shot(28.5), 0.0056, catalogue)
    expect(scoreOf({ ...small, faceId }, catalogue)).toMatchObject({ assumed: { hole: 0.0056, fromPhoto: true } })
    // the same rings with every hole, a cartridge, or nothing read
    const said = shot(28.5, { cartridgeId: '9-mm-luger' })
    for (const [g, size] of [
      [shot(0), hole],
      [said, hole],
      [read, undefined],
    ] as const)
      expect(withPhotoHole(g, size, catalogue)).not.toHaveProperty('holeFromPhoto')
  })

  it('comes after a cartridge said, and after the hole that a discipline rules', () => {
    const read = { holeFromPhoto: mm(9.03), cartridgeId: '22-long-rifle' }
    expect(scoredAt('issf-25m-precision-50m-pistol', 28.5, read).score.total).toBe(9)
    const air = { ...group, shots: [{ x: mm(2.8), y: mm(0) }] }
    expect(scoreOf({ ...air, holeFromPhoto: mm(9) }, catalogue)).toEqual(scoreOf(air, catalogue))
  })
})

// the ring from 40 mm across on, of a face without gauges
const face = (id: string, metres: number) => ({
  id: 'f',
  rings: [
    { value: 1, diameter: { value: 100 } },
    { value: 2, diameter: { value: 40 } },
  ],
  events: [{ id, distance: { value: metres * 1000 }, scoring: 'touch' as const }],
})

const assumedAt = (x: number, id: string, metres: number) => {
  const score = scoreOf(
    { ...undistanced, faceId: 'f', shots: [{ x: mm(x), y: mm(0) }] },
    { ...catalogue, faces: [face(id, metres)] },
  )
  return score && !('issue' in score) ? score.assumed : score
}

describe('what a score assumes', () => {
  it('is nothing where every hole shot on the face gives the same ring; then no tenth is sure', () => {
    const middle = scoredAt('issf-50m-rifle', 2.4)
    expect(middle.score.total).toBe(10)
    expect(middle.assumed).toBeUndefined()
    expect(middle.score.decimalTotal).toBeUndefined()
    // an air rifle face is shot with one size
    expect(scoredAt('issf-10m-air-rifle', 2.4)).toMatchObject({ score: { total: 10, decimalTotal: 10 } })
  })

  it('is the smallest usual hole where another one gives other rings, and nothing once the cartridge is said', () => {
    // 28.5 mm off: a 10 with 9 mm
    const faceId = 'issf-25m-precision-50m-pistol'
    expect(scoredAt(faceId, 28.5)).toMatchObject({ score: { total: 9 }, assumed: { hole: 0.0056 } })
    const said = scoredAt(faceId, 28.5, { cartridgeId: '9-mm-luger' })
    expect(said.score.total).toBe(10)
    expect(said.assumed?.hole).toBeUndefined()
  })

  it('is that the edge counts, where some rules of the face take the centre', () => {
    const faceId = 'issf-25m-precision-50m-pistol'
    expect(scoredAt(faceId, 28.5, { cartridgeId: '9-mm-luger' }).assumed).toEqual({ byEdge: true })
    expect(scoredAt(faceId, 0, { cartridgeId: '9-mm-luger' }).assumed).toBeUndefined()
    // the distance and the cartridge settle it, whatever other rules at that distance say
    const said = scoredAt(faceId, 28.5, { cartridgeId: '9-mm-luger', distance: mm(25_000) })
    expect(said.score).toMatchObject({ total: 10, decimalTotal: 10 })
    expect(said.assumed).toBeUndefined()
  })
})

describe('a hole that nobody said', () => {
  it('gives no tenths at a distance, and says so where the discipline counts tenths', () => {
    const faceId = 'issf-25m-precision-50m-pistol'
    const [far, x] = [{ distance: mm(25_000) }, 40]
    const rings = scoredAt(faceId, x, far)
    expect(rings.assumed).toBeUndefined()
    expect(rings.score.total).toBe(9)
    expect(rings.score.decimalTotal).toBeUndefined()
    const own = { ...catalogue, disciplines: [{ id: 'own', tenths: true, targets: [{ faceId }] }] }
    const g: Group = { ...group, ...far, faceId, disciplineId: 'own', shots: [{ x: mm(x), y: mm(0) }] }
    expect(scoreOf(g, own)).toMatchObject({ score: { total: 9 }, assumed: { hole: 0.0056 } })
    expect(scoreOf({ ...g, cartridgeId: '9-mm-luger' }, own)).not.toHaveProperty('assumed')
  })

  it('names a ring that only the pellet or the ball of a musket would change, by the hole it took before', () => {
    // touched with 5.6 mm and not with 4.5
    expect([10, 25].map((metres) => assumedAt(22.5, 'air', metres))).toEqual([{ hole: 0.0056 }, undefined])
    // touched with 14.7 mm alone
    expect(['dsb-muskete-50-m', 'rifle'].map((id) => assumedAt(26.5, id, 50))).toEqual([{ hole: 0.0056 }, undefined])
  })
})

describe('cartridgeOpen', () => {
  const said = { ...session, cartridgeId: 'c' }
  const cartridge: Cartridge = { id: 'c', name: 'C', bulletDiameter: { value: 5.6 } }
  const same: Cartridge = { ...cartridge, bulletDiameter: { value: 4.5 } }
  const open = (g: Group, s: Session = said, more: object = { cartridges: [cartridge] }) =>
    cartridgeOpen({ format: 'shotbook', version: 11, sessions: [{ ...s, groups: [g] }] }, { ...s, groups: [g] }, g, {
      faces,
      ...more,
    })

  // a 9 with a pellet, a 10 with the 5.6 mm of the cartridge
  const near = { ...group, shots: [{ x: mm(2.8), y: mm(0) }] }

  it('holds while a cartridge is suggested that gives other rings', () => {
    expect(open(near)).toBe(true)
    expect(open({ ...near, cartridgeId: 'c' })).toBe(false)
    // a group from a photo leaves it open, and its score rests on the gauge of the event all the same
    expect(open({ ...near, leftOpen: ['cartridgeId'] })).toBe(true)
    // the same rings: nothing is open
    expect(open({ ...near, shots: [{ x: mm(0), y: mm(0) }] })).toBe(false)
    // none was used before: the hole of the event is the pellet of an air gun
    expect(open(near, session)).toBe(false)
  })

  it('holds without a cartridge before it where another hole of the face gives other rings', () => {
    const smallbore = { ...group, faceId: 'issf-50m-rifle', distance: mm(50_000), shots: [{ x: mm(8.2), y: mm(0) }] }
    expect(open(smallbore, session)).toBe(true)
    expect(open({ ...smallbore, cartridgeId: 'c' }, session)).toBe(false)
    expect(open({ ...smallbore, shots: [{ x: mm(0), y: mm(0) }] }, session)).toBe(false)
  })

  it('does not hold where the cartridge changes no hole', () => {
    expect(open(near, said, { cartridges: [same] })).toBe(false)
    expect(open(near, said, { cartridges: [{ id: 'c', name: 'C' }] })).toBe(false)
    // the event of a discipline says the hole
    const eventId = faces.find((f) => f.id === group.faceId)?.events[0]?.id ?? ''
    const discipline: Discipline = {
      id: 'd',
      name: 'D',
      federation: 'f',
      distance: { value: 10_000, unit: 'm' },
      targets: [{ faceId: 'issf-10m-air-rifle', eventId }],
    }
    const more = { cartridges: [cartridge], disciplines: [discipline] }
    expect(open({ ...near, disciplineId: 'd' }, said, more)).toBe(false)
  })

  it('needs a score', () => {
    const { faceId: _, ...plain } = group
    expect(open({ ...plain, suggestedFaceId: 'issf-10m-air-rifle' })).toBe(false)
    expect(open({ ...group, shots: [] })).toBe(false)
  })
})

describe('air gun faces with the pellet and no discipline', async () => {
  const records = { faces, cartridges: await loadCartridges(), disciplines: await loadDisciplines() }

  // the 4.5 mm gauge touches a ring up to 2.25 mm outside it: the rifle's 10 is 0.5 mm wide, a ring 2.5 mm; the pistol's 11.5 and 8 mm
  it.each([
    ['issf-10m-air-rifle', 2.49, 10],
    ['issf-10m-air-rifle', 2.51, 9],
    ['issf-10m-air-rifle', 4.99, 9],
    ['issf-10m-air-rifle', 5.01, 8],
    ['issf-10m-air-pistol', 7.99, 10],
    ['issf-10m-air-pistol', 8.01, 9],
    ['issf-10m-air-pistol', 15.99, 9],
    ['issf-10m-air-pistol', 16.01, 8],
  ])('%s: a shot %d mm from the centre is a %d', (faceId, off, ring) => {
    const one = { ...group, faceId, shots: [{ x: mm(off), y: mm(0) }] }
    const pellet = scoreOf({ ...one, cartridgeId: '4-5-mm-diabolo' }, records)
    expect(pellet && !('issue' in pellet) && pellet.score.total).toBe(ring)
    // the discipline on that face gives the gauge of its rules
    const ruled = scoreOf({ ...one, cartridgeId: '4-5-mm-diabolo', disciplineId: faceId }, records)
    expect(pellet && !('issue' in pellet) && pellet.score).toEqual(ruled && !('issue' in ruled) && ruled.score)
  })

  it.each([
    ['dsb-10m-pistole', 'issf-10m-air-pistol', 7.99, 10],
    ['dsb-10m-pistole', 'issf-10m-air-pistol', 8.01, 9],
    ['dgi-luftpistol-15m', 'dgi-15m-pistol-2000', 14.74, 10],
    ['dgi-luftpistol-15m', 'dgi-15m-pistol-2000', 14.76, 9],
  ])('%s alone, or with a 9 mm Luger, scores a 4.5 mm hole on %s: %d mm is a %d', (disciplineId, faceId, off, ring) => {
    const one = { ...group, faceId, shots: [{ x: mm(off), y: mm(0) }] }
    expect(total({ ...one, disciplineId }, records)).toBe(ring)
    expect(total({ ...one, disciplineId, cartridgeId: '9-mm-luger' }, records)).toBe(ring)
  })

  it('a discipline for two sizes of pellet scores with the smallest usual hole until the pellet is said', () => {
    const one = { ...group, faceId: 'dsu-b3', disciplineId: 'dsu-dlg-1' }
    expect(scoreOf(one, records)).toMatchObject({ hole: 0.0056 })
    expect(total({ ...one, cartridgeId: '5-5-mm-diabolo' }, records)).toBeGreaterThan(0)
  })

  it('a 22 Long Rifle there takes a wider hole', () => {
    const one = { ...group, shots: [{ x: mm(2.51), y: mm(0) }] }
    expect(total({ ...one, cartridgeId: '22-long-rifle' }, records)).toBe(10)
  })
})

describe('a group without shots', () => {
  const string: Group = { ...group, id: 'v', shots: [], velocities: [{ velocity: si<'velocity'>(800) }] }

  it('has no score on a face, nor has a session of such groups', () => {
    expect(scoreOf(string, { faces })).toBeUndefined()
    expect(resultsOf([string], { faces })).toEqual([])
  })
})

it('counts whole rings on a target of the user, also in a discipline of tenths and beside one', () => {
  const issf = { ...group, disciplineId: 'issf-10m-air-rifle' }
  const own = ownTargetFace({
    id: 'own',
    name: 'Club',
    rings: [
      { value: 9, diameter: 0.0055 },
      { value: 10, diameter: 0.0005 },
    ],
    blackDiameter: 0.0305,
  })
  const records = { ...catalogue, faces: [...faces, own] }
  const g = { ...issf, faceId: 'own', cartridgeId: '4-5-mm-diabolo' }
  expect(groupTotal(g, records)).toEqual({ rings: 19, tenths: undefined, countsTenths: false })
  const [a, b] = [pointsPerShot([g], records), pointsPerShot([issf], records)]
  expect([a.countsTenths, a.scoreTenths, b.countsTenths]).toEqual([false, undefined, true])
  // the discipline is not shot on that target: its score stands apart
  expect(resultsOf([g, issf], records).map((r) => [r.disciplineId, r.score?.rings])).toEqual([
    ['issf-10m-air-rifle', 19],
    [undefined, 19],
  ])
})
