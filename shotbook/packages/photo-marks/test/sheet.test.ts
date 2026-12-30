import { newGroup } from '@rangefoundry/session-model'
import { applyMatrix, bullOf, invertMatrix, scoreGroup } from '@rangefoundry/shot-groups'
import { describe, expect, it } from 'vitest'
import {
  addPoint,
  areaOf,
  type HoleMark,
  ladderOf,
  markReducer,
  movePoint,
  noAims,
  noMarks,
  onBullPoints,
  type PhotoScale,
  removePoint,
  type SheetAims,
  type SheetGroup,
  sheetGroups,
  shotsOf,
  withShotsPer,
} from '../src/index.ts'

/** 1 px is 1 mm; the photo is turned and lies off the origin, so that a wrong sign or zero shows. */
const scale: PhotoScale = {
  source: 'object',
  toTarget: [0, 0.001, -0.2, 0.001, 0, -0.1, 0, 0, 1],
  pxPerM: 1000,
  outlines: [],
}
const bullet = 0.008
const mark = (id: string, x: number, y: number, look: HoleMark['look'] = 'sure'): HoleMark => ({ id, x, y, d: 8, look })
const aimsAt = (...points: [number, number][]): SheetAims =>
  points.reduce((aims, [x, y]) => addPoint(aims, { x, y }), noAims)
const ids = (marks: readonly HoleMark[]) => marks.map((m) => m.id)
const groups = (marks: HoleMark[], aims: SheetAims) => sheetGroups(marks, aims, scale, bullet)
const first = (all: SheetGroup[]): SheetGroup => {
  const [group] = all
  if (!group) throw new Error('No group.')
  return group
}

describe('the point a hole belongs to', () => {
  const aims = aimsAt([100, 100], [200, 100])

  it('is the nearest, and unclear while another is less than 1.5 times as far', () => {
    const [one, two] = groups([mark('a', 115, 100), mark('b', 185, 100), mark('c', 141, 100, 'hand')], aims)
    expect([one, two].map((g) => g && [ids(g.marks), ids(g.unclear)])).toEqual([
      [['a', 'c'], ['c']],
      [['b'], []],
    ])
    expect(first(groups([mark('c', 139, 100, 'hand')], aims)).unclear).toEqual([])
  })

  it('stays the one the user gave it when points move, also for a shot added right on it, until that point goes', () => {
    const marks = [{ ...mark('a', 115, 100, 'hand'), point: 'p2' }, mark('b', 115, 100, 'hand')]
    const moved = movePoint(aims, 'p1', { x: 115, y: 101 })
    expect(groups(marks, moved).map((g) => ids(g.marks))).toEqual([[], ['a', 'b']])
    expect(groups(marks, removePoint(moved, 'p2')).map((g) => ids(g.marks))).toEqual([['a', 'b']])
  })
})

describe('a mark on a point, or far from all', () => {
  const aims = aimsAt([100, 100])
  const marks = [mark('on', 101, 100), mark('far', 100, 140), mark('a', 110, 100), mark('weak', 90, 100, 'unsure')]

  it('is to check, and counts only where a shot is missing', () => {
    const parts = [undefined, 1, 2, 5].map((n) => {
      const g = first(groups(marks, withShotsPer(aims, n)))
      return [ids(g.marks), ids(g.toCheck), ids(g.spare), g.missing]
    })
    expect(parts).toEqual([
      [['a'], ['weak', 'on', 'far'], [], 0],
      [['a'], [], ['weak', 'on', 'far'], 0],
      [['a'], ['weak'], ['on', 'far'], 0],
      [['a'], ['weak', 'on', 'far'], [], 1],
    ])
  })

  it('is a shot once the user keeps it or gives it to a point, until Undo takes that back', () => {
    expect(ids(first(groups([mark('on', 101, 100, 'hand')], aims)).marks)).toEqual(['on'])
    const given = markReducer({ ...noMarks, marks }, { do: 'give', id: 'far', point: 'p1' })
    expect(ids(first(groups([...given.marks], aims)).marks)).toEqual(['far', 'a'])
    expect(markReducer(given, { do: 'undo' }).marks).toEqual(marks)
  })
})

it('keeps the point the user gave a hole when the photo is searched again with another scale', () => {
  const found = { x: 141, y: 100, d: 8, confidence: 1, sure: true }
  const before = markReducer(noMarks, { do: 'found', marks: [found] })
  const given = markReducer(before, { do: 'give', id: before.marks[0]?.id ?? '', point: 'p2' })
  const after = markReducer(given, { do: 'found', marks: [{ ...found, x: 142 }], stay: true })
  expect(after.marks).toMatchObject([{ x: 141, point: 'p2' }])
})

it('puts missing shots on the mark in the middle of the one torn hole', () => {
  const marks = [mark('a', 110, 100), mark('b', 118, 100), mark('c', 126, 100)]
  const aims = withShotsPer(withShotsPer(aimsAt([100, 100]), 3), 5, 'p1')
  const group = first(groups(marks, aims))
  expect([group.shots, group.missing, group.torn?.id]).toEqual([5, 2, 'b'])
  expect(first(groups(marks.slice(0, 2), aims)).torn).toBeUndefined()
})

const near = (x: number, y: number) => [mark(`a${x}`, x + 12, y), mark(`b${x}`, x, y + 20), mark(`c${x}`, x - 9, y - 7)]

it('places the shots of each group as one group of these marks alone has them', () => {
  const marks = [...near(100, 100), ...near(300, 180)]
  const all = groups(marks, aimsAt([100, 100], [300, 180]))
  const group = newGroup('g', 'Group 1')
  const [one, two] = all.map((g) => shotsOf({ ...noMarks, marks: g.marks, aim: g.point }, scale, group)?.shots)
  const alone = shotsOf({ ...noMarks, marks: near(100, 100), aim: { x: 100, y: 100 } }, scale, group)?.shots
  expect(one).toEqual(alone)
  // the photo is turned: right on it is up on the target
  expect(one?.[0]?.x).toBeCloseTo(0)
  expect(one?.[0]?.y).toBeCloseTo(0.012)
  two?.forEach((s, i) => {
    expect(s.x).toBeCloseTo(one?.[i]?.x ?? Number.NaN)
    expect(s.y).toBeCloseTo(one?.[i]?.y ?? Number.NaN)
  })
})

it('keeps the shots and the point on the picture of a group, with 30 mm around', () => {
  const area = areaOf([{ x: 0.02, y: -0.01 }], { x: 0, y: 0 })
  expect([area.left, area.right, area.bottom, area.top].map((v) => Math.round(v * 1000))).toEqual([-30, 50, -40, 30])
})

const ring = (value: number, mm: number) => ({ value, diameter: { value: mm } })
const bull = (x: number, y: number) => ({ x: { value: x }, y: { value: y } })
/** A mark at a place on the face, mm from its centre. */
const at = (id: string, x: number, y: number) => {
  const p = applyMatrix(invertMatrix(scale.toTarget), { x: x / 1000, y: y / 1000 })
  return mark(id, p.x, p.y)
}

const onFaceOf = (id: string): PhotoScale => ({ ...scale, face: { id, name: 'F', approximate: false } })

describe('a group for each bull of a face', () => {
  // not in the order of their rows
  const bulls = [bull(0, 0), bull(-100, -100), bull(100, 100), bull(-100, 100), bull(100, -100)]
  const face = { rings: [ring(8, 60), ring(9, 40), ring(10, 20)], events: [], bulls }
  // one in the very middle of a bull, one 40 mm off, and one about as near to two
  const marks = [at('ten', 100, 100), at('far', 100, 60), at('near', 8, 3), at('between', 51, 50), at('left', -90, 95)]
  const onFace = onFaceOf('f')
  const split = (all: HoleMark[]) => sheetGroups(all, onBullPoints({ ...noAims, bulls }, all, onFace), onFace, bullet)

  it('goes from left to right and top to bottom over those with shots, each shot on the bull that scores it', () => {
    const all = split(marks)
    expect(all.map((g) => [ids(g.marks), g.toCheck, g.unclear])).toEqual([
      [['left'], [], []],
      [['ten', 'far', 'between'], [], []],
      [['near'], [], []],
    ])
    expect(all.map((g) => bullOf(face, g.point.onFace ?? { x: 0, y: 0 })?.index)).toEqual([3, 2, 0])
  })

  it('scores as one group of all shots does', () => {
    const group = newGroup('g', 'Group 1')
    const scoreOf = (own: readonly HoleMark[]) =>
      scoreGroup(face, shotsOf({ ...noMarks, marks: own }, onFace, group)?.shots ?? [], bullet).total
    const parts = split(marks).map((g) => scoreOf(g.marks))
    expect(parts.reduce((a, b) => a + b, 0)).toBe(scoreOf(marks))
    expect(scoreOf(marks)).toBeGreaterThan(0)
  })

  it('keeps a hole at the bull the user gave it', () => {
    const all = split(marks.map((m) => (m.id === 'ten' ? { ...m, look: 'hand', point: 'f b0' } : m)))
    expect(all.map((g) => ids(g.marks))).toEqual([['left'], ['far', 'between'], ['ten', 'near']])
  })

  it('takes a hole back from the bull the user gave it when the face changes, whose bulls lie elsewhere', () => {
    const given = marks.map((m): HoleMark => (m.id === 'ten' ? { ...m, look: 'hand', point: 'f b0' } : m))
    const other = onFaceOf('other')
    const aims = onBullPoints({ ...noAims, bulls }, given, other)
    const all = sheetGroups(given, aims, other, bullet)
    expect(all.map((g) => ids(g.marks))).toEqual([['left'], ['ten', 'far', 'between'], ['near']])
  })
})

/** The values at the `points`; a capital is one for sighting shots. */
const valuesOf = (points: string, ladder: Parameters<typeof ladderOf>[1]) => [
  ...ladderOf(
    points.split(' ').map((id) => ({ id, sighter: id !== id.toLowerCase() })),
    ladder,
  ).values(),
]

describe('the values of a ladder', () => {
  const typed = new Map<string, number | undefined>()

  it('go on from the first by the step, but for those the user typed or emptied', () => {
    expect(valuesOf('a b c d', { first: 1, step: 0.1, typed })).toEqual([1, 1.1, 1.2, 1.3])
    expect(valuesOf('a b c', { first: 1, step: -0.5, typed })).toEqual([1, 0.5, undefined])
    const own = new Map([
      ['b', 5],
      ['c', undefined],
    ])
    expect(valuesOf('a b c d', { first: 2, step: 0.1, typed: own })).toEqual([2, 5, undefined, 2.3])
  })

  it('stay with their point when one before it goes', () => {
    const own = new Map([
      ['b', 39],
      ['c', 47],
    ])
    expect(valuesOf('a b c', { typed: own })).toEqual([undefined, 39, 47])
    expect(valuesOf('a c', { typed: own })).toEqual([undefined, 47])
  })

  it('pass over a point for sighting shots, which has only what was typed for it', () => {
    expect(valuesOf('A b C d e', { first: 1, step: 0.1, typed })).toEqual([undefined, 1, undefined, 1.1, 1.2])
    expect(valuesOf('A b C', { first: 1, step: 0.1, typed: new Map([['A', 7]]) })).toEqual([7, 1, undefined])
  })

  it('are empty without a first value, and only that without a step', () => {
    expect(valuesOf('a b', { step: 0.1, typed })).toEqual([undefined, undefined])
    expect(valuesOf('a b', { first: 1, typed })).toEqual([1, undefined])
  })
})
