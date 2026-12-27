import type { Group, Shot } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it, vi } from 'vitest'
import {
  correctionsOf,
  counted,
  isCorrected,
  isGuess,
  isOffRings,
  isStep,
  type MarkEdit,
  markReducer,
  noMarks,
  type PhotoScale,
  placer,
  shotsOf,
  shownOf,
  tornHole,
  withPhotoShots,
} from '../src/index.ts'

const run = (...edits: MarkEdit[]) => edits.reduce(markReducer, noMarks)
const found: Extract<MarkEdit, { do: 'found' }> = {
  do: 'found',
  marks: [
    { x: 10, y: 10, d: 8, confidence: 0.5, sure: true },
    { x: 50, y: 50, d: 8, confidence: 0.5, sure: false },
  ],
}

/** 1 px per mm, the target's origin at px 100, 100. */
const scale: PhotoScale = {
  source: 'measured',
  toTarget: [0.001, 0, -0.1, 0, -0.001, 0.1, 0, 0, 1],
  pxPerM: 1000,
  outlines: [],
}
const group: Group = {
  id: 'g',
  name: 'Group',
  aim: { x: si(0.005), y: si(-0.002) },
  shots: [{ x: si(0), y: si(0) }],
}

const placeAt = (x: number): MarkEdit => ({ do: 'place', at: { x, y: 90 }, d: 8 })

it('has nothing left to redo once something else changed, and tells when each step was made', () => {
  const now = vi.spyOn(Date, 'now').mockReturnValueOnce(1).mockReturnValueOnce(2)
  const placed = run(placeAt(70), placeAt(90))
  now.mockRestore()
  expect(placed.past.map((s) => s.at)).toEqual([1, 2])
  const undone = markReducer(placed, { do: 'undo' })
  expect(undone.future.map((s) => s.at)).toEqual([2])
  const movedOn = markReducer(undone, { do: 'moved-on' })
  expect([movedOn.future, movedOn.past, movedOn.marks]).toEqual([[], undone.past, undone.marks])
  expect([isStep(placeAt(1)), isStep({ do: 'keep', ids: [] }), isStep(found), isStep({ do: 'moved-on' })]).toEqual([
    true,
    true,
    false,
    false,
  ])
})

it('keeps marks a picked face no longer finds, to check, and none that it finds or that the user deleted', () => {
  const first = run(found)
  const other: Extract<MarkEdit, { do: 'found' }> = {
    do: 'found',
    marks: [{ x: 12, y: 10, d: 8, confidence: 0.5, sure: true }],
  }
  const places = (edit: MarkEdit, state = first) => markReducer(state, edit).marks.map((m) => [m.x, m.look])
  expect(places(other)).toEqual([[12, 'sure']])
  expect(places({ ...other, stay: true })).toEqual([
    [12, 'sure'],
    [50, 'unsure'],
  ])
  expect(places({ do: 'found', marks: [], stay: true })).toEqual([
    [10, 'unsure'],
    [50, 'unsure'],
  ])
  const deleted = markReducer(first, { do: 'delete', ids: [first.marks[1]?.id ?? ''] })
  expect(places({ ...other, stay: true }, deleted)).toEqual([[12, 'sure']])
})

it('keeps the numbers of the marks in a new search, also with one added by hand', () => {
  const state = run(found, { do: 'place', at: { x: 90, y: 90 }, d: 8 }, found)
  expect(state.marks.map((m) => m.x)).toEqual([10, 50, 90])
})

it('sets a second hole on a mark, and keeps both in a new search', () => {
  const at = { x: 10, y: 10 }
  const state = run(found, { do: 'place', at, d: 8, on: 'm1' })
  expect(markReducer(state, found).marks.map((m) => [m.x, m.look])).toEqual([
    [10, 'hand'],
    [50, 'unsure'],
    [10, 'hand'],
  ])
  expect(markReducer(state, { do: 'undo' }).marks).toEqual(run(found).marks)
})

it('measures the shots of a group again: a search adds and drops none, what is said of them stays, and so does their point of aim', () => {
  const shot: Shot = { x: si(0.001), y: si(0), excluded: true, coldBore: true }
  const shots = { marks: [{ id: 'm1', x: 60, y: 50, d: 8, look: 'hand' as const, shot }], aim: { x: 50, y: 60 } }
  const state = run({ do: 'reset', shots }, found)
  expect([state.marks, isCorrected(state)]).toEqual([shots.marks, false])
  const byFace: PhotoScale = {
    source: 'detected',
    toTarget: [0.0002, 0, -0.01, 0, -0.0002, 0.01, 0, 0, 1],
    pxPerM: 5000,
    face: { id: 'f', name: 'F', approximate: false },
    outlines: [],
  }
  const aimed = { id: 'g', name: 'g', aim: { x: si<'length'>(0), y: si<'length'>(-0.001) }, shots: [shot] }
  const saved = shotsOf(state, byFace, aimed)
  expect(saved?.shots).toEqual([{ ...shot, x: expect.closeTo(0.002, 9), y: expect.closeTo(0, 9) }])
  expect(saved?.aim).toEqual({ x: expect.closeTo(0, 9), y: expect.closeTo(-0.002, 9) })
  expect(withPhotoShots(aimed, { shots: [], ...saved }).aim).toEqual(saved?.aim)
  const moved = markReducer(state, { do: 'place', at: { x: 1, y: 1 }, d: 8 })
  expect(isCorrected(moved)).toBe(true)
})

it('counts only what the user did to the marks as a correction, not a new search', () => {
  const twice = run(found, found)
  const id = twice.marks[0]?.id ?? ''
  expect(isCorrected(twice)).toBe(false)
  const edits: MarkEdit[] = [
    { do: 'place', at: { x: 1, y: 1 }, d: 8 },
    { do: 'move', id, to: { x: 1, y: 1 } },
    { do: 'delete', ids: [id] },
    { do: 'keep', ids: [id] },
  ]
  for (const edit of edits) {
    const state = markReducer(twice, edit)
    expect([edit.do, isCorrected(state), isCorrected(markReducer(state, { do: 'undo' }))]).toEqual([
      edit.do,
      true,
      false,
    ])
  }
})

it('tells how many marks the user added, moved and deleted: a kept one is none, nor is an own one deleted again', () => {
  const third = { x: 90, y: 50, d: 8, confidence: 0.8, sure: true }
  const marking = run(
    { ...found, marks: [...found.marks, third] },
    { do: 'keep', ids: ['m2'] },
    { do: 'move', id: 'm1', to: { x: 15, y: 10 } },
    { do: 'delete', ids: ['m3'] },
    { do: 'place', at: { x: 150, y: 80 }, d: 8 },
    { do: 'place', at: { x: 160, y: 80 }, d: 8 },
  )
  const own = marking.marks.at(-1)?.id ?? ''
  expect(correctionsOf(markReducer(marking, { do: 'delete', ids: [own] }))).toEqual({ added: 1, moved: 1, deleted: 1 })
})

it('takes a search for no step: Undo and Redo go on with what the user did, on the holes found last', () => {
  const xs = ({ marks }: ReturnType<typeof run>) => marks.map((m) => m.x)
  const placed = run(found, { do: 'place', at: { x: 90, y: 90 }, d: 8 }, { do: 'delete', ids: ['m1'] })
  const again: MarkEdit = { do: 'found', marks: [11, 30].map((x) => ({ x, y: x, d: 8, confidence: 0.5, sure: true })) }
  const edits = [again, { do: 'undo' }, { do: 'undo' }, { do: 'undo' }] as const
  const states = edits.map((_, n) => edits.slice(0, n + 1).reduce(markReducer, placed))
  // the deleted hole is there again with its own Undo, and the last Undo has nothing to take back
  expect(states.map(xs)).toEqual([
    [90, 30],
    [11, 90, 30],
    [11, 30],
    [11, 30],
  ])
  // a search between Undo and Redo keeps what Redo brings
  const redone = [again, { do: 'redo' }, { do: 'redo' }] as const
  expect(xs(redone.reduce(markReducer, states[2] ?? placed))).toEqual([90, 30])
  const ids = redone.reduce(markReducer, states[2] ?? placed).marks.map((m) => m.id)
  expect(new Set(ids).size).toBe(ids.length)
})

/** A press of an arrow that takes mark `id` to `x`. */
const press = (id: string, x: number): MarkEdit => ({ do: 'move', id, to: { x, y: 0 }, byKey: true })

describe('Undo of the point of aim and of arrow presses', () => {
  it('undoes a move of the point of aim, not the mark placed before it', () => {
    const [first, second, third] = [
      { x: 10, y: 5 },
      { x: 20, y: 5 },
      { x: 30, y: 5 },
    ] as const
    const placed = run(found, { do: 'place', at: { x: 90, y: 90 }, d: 8 }, { do: 'aim', to: first })
    const moved = markReducer(placed, { do: 'aim', to: second })
    const back = markReducer(moved, { do: 'undo' })
    expect([back.aim, back.marks]).toEqual([first, placed.marks])
    expect(markReducer(back, { do: 'redo' }).aim).toEqual(second)
    // set with a scale by hand, which Undo does not take back, it stays; the moves of the old aim are no steps any more
    const scaled = markReducer(moved, { ...found, aim: third })
    const undone = markReducer(scaled, { do: 'undo' })
    expect([scaled, undone].map((m) => [m.aim, m.marks.map(({ x }) => x), m.past.length])).toEqual([
      [third, [10, 50, 90], 1],
      [third, [10, 50], 0],
    ])
    expect(markReducer(moved, found).aim).toEqual(second)
  })

  it('joins a run of arrow presses on one mark into one step', () => {
    const start = run(found)
    const done = [press('m1', 1), press('m1', 2), press('m1', 3), press('m2', 4)].reduce(markReducer, start)
    const once = markReducer(done, { do: 'undo' })
    expect(once.marks.map((m) => m.x)).toEqual([3, 50])
    expect(markReducer(once, { do: 'undo' }).marks).toEqual(start.marks)
    // after an Undo a press is a step of its own
    expect(markReducer(markReducer(once, press('m1', 9)), { do: 'undo' }).marks).toEqual(once.marks)
  })
})

describe('markReducer', () => {
  it('counts sure marks, and unsure ones only once kept or moved', () => {
    const start = run(found)
    expect(start.past).toHaveLength(0)
    expect(counted(start.marks)).toHaveLength(1)
    const unsure = start.marks[1]?.id ?? ''
    expect(counted(markReducer(start, { do: 'keep', ids: [unsure] }).marks)).toHaveLength(2)
    expect(counted(markReducer(start, { do: 'move', id: unsure, to: { x: 51, y: 50 } }).marks)).toHaveLength(2)
  })

  it('undoes place, move and delete one by one', () => {
    const start = run(found)
    const id = start.marks[0]?.id ?? ''
    const edits: MarkEdit[] = [
      { do: 'place', at: { x: 80, y: 80 }, d: 8 },
      { do: 'move', id, to: { x: 12, y: 10 } },
      { do: 'delete', ids: [id] },
    ]
    const done = edits.reduce(markReducer, start)
    expect(done.marks.map((m) => m.x)).toEqual([50, 80])
    const back = [1, 2, 3].reduce((s) => markReducer(s, { do: 'undo' }), done)
    expect(back.marks).toEqual(start.marks)
    expect(markReducer(back, { do: 'undo' }).marks).toEqual(start.marks)
  })

  it('deletes several marks as one step, which Undo and Redo go through until the next edit', () => {
    const start = run(found, { do: 'place', at: { x: 80, y: 80 }, d: 8 })
    const [a, b] = start.marks.map((m) => m.id)
    const gone = markReducer(start, { do: 'delete', ids: [a ?? '', b ?? ''] })
    expect(gone.marks.map((m) => m.x)).toEqual([80])
    const back = markReducer(gone, { do: 'undo' })
    expect([back.marks, back.deleted]).toEqual([start.marks, []])
    const again = markReducer(back, { do: 'redo' })
    expect([again.marks, again.deleted, again.past]).toEqual([gone.marks, gone.deleted, gone.past])
    expect(markReducer(again, { do: 'redo' })).toBe(again)
    const edited = markReducer(back, { do: 'keep', ids: [a ?? ''] })
    expect(markReducer(edited, { do: 'redo' })).toBe(edited)
  })
})

it('keeps the own marks in a new search, without a second mark on the same hole, and never reuses an id', () => {
  const state = run(
    found,
    { do: 'place', at: { x: 90, y: 90 }, d: 8 },
    {
      do: 'found',
      marks: [
        { x: 91, y: 90, d: 8, confidence: 0.5, sure: true },
        { x: 20, y: 20, d: 8, confidence: 0.5, sure: true },
      ],
    },
  )
  expect(state.marks.map((m) => [m.x, m.look])).toEqual([
    [90, 'hand'],
    [20, 'sure'],
  ])
  const placed = markReducer(state, { do: 'place', at: { x: 1, y: 1 }, d: 8 })
  expect(new Set(placed.marks.map((m) => m.id)).size).toBe(3)
})

const placesAfter = (...edits: MarkEdit[]) => run(...edits).marks.map((m) => m.x)

describe('a search with the number of shots', () => {
  const missed = [20, 30, 40].map((x) => ({ x, y: 90, d: 8, confidence: 0.1, sure: false }))

  it('adds the likeliest missed holes as unsure up to that number, and none without it', () => {
    const state = run({ ...found, missed, shots: 4 })
    expect(state.marks.map((m) => [m.x, m.look])).toEqual([
      [10, 'sure'],
      [50, 'unsure'],
      [20, 'unsure'],
      [30, 'unsure'],
    ])
    expect(placesAfter({ ...found, missed })).toEqual([10, 50])
    expect(placesAfter({ ...found, missed, shots: 1 })).toEqual([10, 50])
  })

  it("counts the user's own marks, and brings no deleted one back", () => {
    const again = { ...found, missed, shots: 4 }
    expect(placesAfter(found, { do: 'place', at: { x: 20, y: 90 }, d: 8 }, again)).toEqual([10, 50, 20, 30])
    expect(placesAfter(again, { do: 'delete', ids: ['m3'] }, again)).toEqual([10, 50, 30, 40])
  })

  it('fills up at once when the number comes after it, and changes no other mark', () => {
    const fill = (shots?: number): MarkEdit => ({ do: 'fill', shots, missed })
    const beside = { marks: [{ x: 90, y: 90, d: 8, confidence: 0.1, sure: false }], missed: [] }
    const shown = [{ ...found, missed, beside }, { do: 'show-beside' }] satisfies MarkEdit[]
    expect(placesAfter(...shown, fill(5))).toEqual([10, 50, 90, 20, 30])
    expect(placesAfter(...shown, fill(5), fill(4))).toEqual([10, 50, 90, 20])
    const kept = run(...shown, fill(5)).marks.slice(3, 4)
    expect(placesAfter(...shown, fill(5), { do: 'keep', ids: kept.map((m) => m.id) }, fill())).toEqual([10, 50, 90, 20])
    expect(placesAfter(found, fill(4), { do: 'delete', ids: ['m3'] }, fill(4))).toEqual([10, 50, 30, 40])
    expect(placesAfter(found, placeAt(70), fill(4), { do: 'undo' })).toEqual([10, 50, 20, 30])
  })
})

it('tells which missed holes it showed, kept, moved, deleted or left unsure', () => {
  const missed = [20, 30, 40, 70].map((x) => ({ x, y: 90, d: 8, confidence: 0.1, sure: false }))
  const state = run(
    { ...found, missed, shots: 5 },
    { do: 'keep', ids: ['m3'] },
    { do: 'move', id: 'm4', to: { x: 33, y: 90 } },
    { do: 'delete', ids: ['m5'] },
  )
  expect(shownOf(state, missed).map((m) => m.x)).toEqual([20, 30, 40])
  // they are proposals of the search, so none counts as added
  expect(correctionsOf(state)).toEqual({ added: 0, moved: 1, deleted: 1 })
  expect(shownOf(run({ ...found, missed }), missed)).toEqual([])
})

const left = (state: ReturnType<typeof run>) => state.beside.map((m) => m.x)

describe('the marks beside the paper', () => {
  const all = [10, 30, 50, 70].map((x) => ({ x, y: 200, d: 8, confidence: 0.1, sure: false }))
  const beside = { marks: all.slice(0, 2), missed: all.slice(2) }

  it('are left out until asked for, then unsure, and an undo leaves them out again', () => {
    const state = run({ ...found, beside })
    expect([state.marks.map((m) => m.x), left(state)]).toEqual([
      [10, 50],
      [10, 30],
    ])
    const taken = markReducer(state, { do: 'show-beside' })
    expect(taken.marks.map((m) => m.look)).toEqual(['sure', 'unsure', 'unsure', 'unsure'])
    expect(new Set(taken.marks.map((m) => m.id)).size).toBe(4)
    expect([left(taken), isCorrected(taken), counted(taken.marks).length]).toEqual([[], false, 1])
    const undone = markReducer(taken, { do: 'undo' })
    expect(left(undone)).toEqual([10, 30])
    expect(left(markReducer(undone, { do: 'redo' }))).toEqual([])
  })

  it('are joined by likely missed holes there only when the number of shots asks for more than all others', () => {
    const missed = [{ x: 90, y: 90, d: 8, confidence: 0.1, sure: false }]
    const leftOf = (shots: number) => left(run({ ...found, missed, beside, shots }))
    expect([4, 5, 6, 9].map(leftOf)).toEqual([
      [10, 30],
      [10, 30],
      [10, 30, 50],
      [10, 30, 50, 70],
    ])
  })

  it('tell which missed holes there were counted, also once taken in', () => {
    const state = run({ ...found, beside, shots: 5 })
    const taken = markReducer(state, { do: 'show-beside' })
    for (const s of [state, taken]) expect(shownOf(s, beside.missed).map((m) => m.x)).toEqual([50])
  })

  it('are no more once the user kept or deleted them', () => {
    const shown = run({ ...found, beside }, { do: 'show-beside' })
    const [first = '', second = ''] = shown.marks.slice(2).map((m) => m.id)
    const again = [
      { do: 'keep', ids: [first] },
      { do: 'delete', ids: [second] },
      { ...found, beside },
    ] as const
    expect(left(again.reduce<typeof shown>(markReducer, shown))).toEqual([])
  })
})

describe('the marks left out', () => {
  const beside = { marks: [10, 30].map((x) => ({ x, y: 200, d: 8, confidence: 0.1, sure: false })), missed: [] }

  it('hold back a weak place on the rings only when they are clear, with the number given before the search or after', () => {
    const missed = [{ x: 90, y: 90, d: 8, confidence: 0.3, sure: false }]
    const on = (clear: boolean) => {
      const marks = [{ x: 10, y: 200, d: 8, confidence: 0.8, sure: false, ...(clear && { clearMiss: true as const }) }]
      const search = { ...found, missed, beside: { marks, missed: [] } }
      const states = [run({ ...search, shots: 3 }), run(search, { do: 'fill', shots: 3, missed })]
      return states.map((s) => [s.marks.length, left(s).length])
    }
    expect(on(true)).toEqual([
      [2, 1],
      [2, 1],
    ])
    expect(on(false)).toEqual([
      [3, 1],
      [3, 1],
    ])
  })

  it('are not shown on a hole the user marked up to one hole beside it, by a tap or a drag', () => {
    const state = run({ ...found, beside })
    const at = { x: 17, y: 200 }
    const [id = ''] = state.marks.map((m) => m.id)
    for (const edit of [
      { do: 'place', at, d: 8 },
      { do: 'move', id, to: at },
    ] as const) {
      const shown = markReducer(markReducer(state, edit), { do: 'show-beside' })
      expect(shown.marks.filter((m) => m.y === 200).map((m) => m.x)).toEqual(expect.arrayContaining([17, 30]))
      expect(shown.marks.some((m) => m.x === 10 && m.y === 200)).toBe(false)
    }
  })
})

describe('a deleted mark', () => {
  const first = run(found)
  const id = first.marks[0]?.id ?? ''
  const without = markReducer(first, { do: 'delete', ids: [id] })

  it('stays deleted after a new search', () => {
    // a new scale finds the same spot with another size, a little beside it
    const again: MarkEdit = {
      do: 'found',
      marks: [
        { x: 11, y: 10, d: 6, confidence: 0.5, sure: true },
        { x: 30, y: 30, d: 6, confidence: 0.5, sure: true },
      ],
    }
    expect(markReducer(without, again).marks.map((m) => m.x)).toEqual([30])
    expect([again, again].reduce(markReducer, without).marks.map((m) => m.x)).toEqual([30])
  })

  it('is found again once the delete is undone', () => {
    const undone = markReducer(without, { do: 'undo' })
    expect(markReducer(undone, found).marks.map((m) => m.x)).toEqual([10, 50])
  })
})

/** A search that finds holes 10 px wide at these x. */
const holesAt = (...xs: number[]): MarkEdit => ({
  do: 'found',
  marks: xs.map((x) => ({ x, y: 50, d: 10, confidence: 0.5, sure: true })),
})

describe('the hole under a mark', () => {
  it('is found by a new search once the mark the user placed there is deleted', () => {
    const placed = run({ do: 'place', at: { x: 11, y: 10 }, d: 8 })
    const without = markReducer(placed, { do: 'delete', ids: [placed.marks[0]?.id ?? ''] })
    expect(markReducer(without, found).marks.map((m) => m.x)).toEqual([10, 50])
  })

  it('is not found again where the user moved a found mark away, also after they delete it', () => {
    const start = run(found)
    const id = start.marks[0]?.id ?? ''
    const moved = markReducer(start, { do: 'move', id, to: { x: 80, y: 80 } })
    const again = [found, found].reduce(markReducer, moved)
    expect(again.marks.map((m) => m.x)).toEqual([80, 50])
    const deleted = markReducer(again, { do: 'delete', ids: [id] })
    expect(markReducer(deleted, found).marks.map((m) => m.x)).toEqual([50])
    // the place it was moved to is free again
    const there: MarkEdit = { do: 'found', marks: [{ x: 80, y: 80, d: 8, confidence: 0.5, sure: true }] }
    expect(markReducer(deleted, there).marks.map((m) => m.x)).toEqual([80])
  })

  it('is kept beside the one a mark from the middle of two overlapping holes was moved onto', () => {
    const middle = run(holesAt(54))
    const id = middle.marks[0]?.id ?? ''
    const moved = markReducer(middle, { do: 'move', id, to: { x: 50, y: 50 } })
    // the same single mark again is no second hole
    expect(markReducer(moved, holesAt(54)).marks.map((m) => m.x)).toEqual([50])
    const both = markReducer(moved, holesAt(50, 58))
    expect(both.marks.map((m) => m.x)).toEqual([50, 58])
    // nor does the deleted one hide the other
    const deleted = markReducer(both, { do: 'delete', ids: [id] })
    expect(markReducer(deleted, holesAt(50, 58)).marks.map((m) => m.x)).toEqual([58])
  })

  it('is no second one where a false mark was moved to a hole less than a diameter away', () => {
    const start = run(holesAt(57))
    const id = start.marks[0]?.id ?? ''
    const moved = markReducer(start, { do: 'move', id, to: { x: 50, y: 50 } })
    // found together, or one after the other, a little beside the old place
    for (const searches of [
      [holesAt(50, 57)],
      [holesAt(50), holesAt(56)],
      [holesAt(50), holesAt(50), holesAt(50, 58)],
    ]) {
      const after = searches.reduce(markReducer, moved)
      expect(after.marks.map((m) => m.x)).toEqual([50])
      const deleted = markReducer(after, { do: 'delete', ids: [id] })
      expect(markReducer(deleted, holesAt(50, 57)).marks).toEqual([])
    }
  })

  it('stays away from the old place of a mark moved to another hole, also when the search finds that hole', () => {
    const start = run(found)
    const moved = markReducer(start, { do: 'move', id: start.marks[0]?.id ?? '', to: { x: 80, y: 80 } })
    const both: MarkEdit = { do: 'found', marks: [10, 80].map((x) => ({ x, y: x, d: 8, confidence: 0.5, sure: true })) }
    expect(markReducer(moved, both).marks.map((m) => m.x)).toEqual([80])
  })
})

describe('placer', () => {
  it('counts from the centre of a face on the photo', () => {
    const place = placer({ ...scale, face: { id: 'f', name: 'Face', approximate: false } }, group, undefined)
    const p = place?.({ x: 110, y: 90 })
    expect(p?.x).toBeCloseTo(0.01, 9)
    expect(p?.y).toBeCloseTo(0.01, 9)
  })

  it("without a face lays the photo's aim on the group's, and needs that aim", () => {
    expect(placer(scale, group, undefined)).toBeUndefined()
    const p = placer(scale, group, { x: 40, y: 60 })?.({ x: 50, y: 60 })
    expect(p?.x).toBeCloseTo(0.015, 9)
    expect(p?.y).toBeCloseTo(-0.002, 9)
  })
})

it('takes a face from its black area alone for a guess', () => {
  expect(isGuess(scale)).toBe(false)
  expect(isGuess({ ...scale, source: 'picked', face: { id: 'f', name: 'Face', approximate: true } })).toBe(true)
})

it('forgets everything of the photo before', () => {
  expect(run(found, { do: 'delete', ids: ['m1'] }, { do: 'place', at: { x: 1, y: 1 }, d: 5 }, { do: 'reset' })).toEqual(
    noMarks,
  )
})

describe('the shots of a photo', () => {
  const added = {
    shots: [
      { x: si<'length'>(1), y: si<'length'>(1) },
      { x: si<'length'>(2), y: si<'length'>(2) },
    ],
    faceId: 'f',
  }

  it('take the place of those of the group, and the face they count from is only suggested: the user has not confirmed it', () => {
    const next = withPhotoShots(group, added)
    expect(next.shots).toEqual(added.shots)
    expect(next).not.toHaveProperty('faceId')
  })

  it('give the group the face the user said yes to, but not over one it keeps', () => {
    const yes = { ...added, faceConfirmed: true }
    const empty = { ...group, shots: [], leftOpen: ['faceId' as const] }
    expect(withPhotoShots(empty, yes)).toEqual({ ...group, faceId: 'f', shots: added.shots })
    // only what the user cleared is left open
    expect(withPhotoShots(empty, { ...yes, faceId: undefined }).leftOpen).toEqual(['faceId'])
    expect(withPhotoShots({ ...group, suggestedFaceId: 'old' }, yes)).toMatchObject({ faceId: 'f' })
    expect(withPhotoShots({ ...group, faceId: 'mine' }, { ...yes, faceId: undefined }).faceId).toBe('mine')
  })

  it('take the face of the replaced shots with them', () => {
    const before = { ...group, suggestedFaceId: 'old' }
    expect(withPhotoShots(before, added).suggestedFaceId).toBe('f')
    expect(withPhotoShots(before, { ...added, faceId: undefined })).not.toHaveProperty('suggestedFaceId')
    // not over one the user said
    expect(withPhotoShots({ ...group, faceId: 'mine' }, added)).not.toHaveProperty('suggestedFaceId')
  })
})

it('takes the answer on several marks as one step: the holes are kept, the others are not found again', () => {
  const unsure = [10, 50, 90].map((x) => ({ x, y: 50, d: 8, confidence: 0.4, sure: false }))
  const start = run({ do: 'found', marks: unsure })
  const [a = '', b = '', c = ''] = start.marks.map((m) => m.id)
  const said = markReducer(start, { do: 'keep', ids: [a], gone: [b] })
  expect(said.marks.map((m) => [m.id, m.look === 'unsure'])).toEqual([
    [a, false],
    [c, true],
  ])
  expect(markReducer(said, { do: 'found', marks: unsure }).marks.map((m) => m.x)).toEqual([10, 90])
  expect(markReducer(said, { do: 'undo' }).marks).toEqual(start.marks)
})

it('takes a hole for one off the rings only where it touches none', () => {
  const ring = Array.from({ length: 72 }, (_, i) => {
    const angle = (i * Math.PI) / 36
    return { x: 100 + 50 * Math.cos(angle), y: 100 + 50 * Math.sin(angle) }
  })
  const isOff = (x: number, outlines = [ring]) => isOffRings({ x, y: 100, d: 10 }, { outlines })
  expect([100, 140, 154, 156, 200].map((x) => isOff(x))).toEqual([false, false, false, true, true])
  expect(isOff(200, [])).toBe(false)
  // seen from the side: the way to its middle is not the shortest one to it
  const oblique = ring.map(({ x, y }) => ({ x: 2 * x, y: y + 100 }))
  const isOffOblique = (y: number) => isOffRings({ x: 275, y, d: 10 }, { outlines: [oblique] })
  expect([238, 240].map(isOffOblique)).toEqual([false, true])
})

/** A found place of a hole 8 wide. */
const mark = (x: number, y: number, sure = true) => ({ x, y, d: 8, confidence: 0.5, sure })

describe('a torn hole', () => {
  const hole = [mark(50, 50), mark(58, 52), mark(51, 59)]

  it('is three places or more that touch, and only one of them says where a shot may be', () => {
    expect(tornHole(hole)?.marks).toHaveLength(3)
    expect(tornHole([mark(50, 50), mark(58, 52), mark(58, 52)])).toBeUndefined()
    const beside = (far: number) => [...hole, ...hole.map((m) => ({ ...m, x: m.x + far }))]
    expect(tornHole(beside(90))).toBeUndefined()
    // a shot between them may have torn both
    expect(tornHole(beside(20))?.places).toHaveLength(6)
    // a mark that a shot between may join to it counts for where that lies
    expect(tornHole([...hole, mark(66, 62), mark(90, 90)])?.places).toHaveLength(4)
    // holes of two sizes, whichever comes first
    const [a, b, c] = [mark(0, 0), { ...mark(10.5, 0), d: 9 }, mark(20, 0)]
    for (const marks of [
      [a, b, c],
      [b, a, c],
      [c, a, b],
    ])
      expect(tornHole(marks)?.marks).toHaveLength(3)
    // the likeliest places lie elsewhere: they take none away from the one in the hole
    const weak = [mark(90, 20), mark(20, 90), mark(54, 54), mark(56, 56)]
    expect(tornHole(hole, weak, 1)?.places).toEqual([...hole, mark(54, 54)])
  })

  it('has its weak places not asked one by one, but still those beside it', () => {
    const missed = [mark(54, 54, false), mark(90, 20, false)]
    const first = run({ ...found, marks: hole, missed, shots: 6 })
    expect(first.marks.filter((m) => m.look === 'unsure').map((m) => m.x)).toEqual([90])
    const later = markReducer(run({ ...found, marks: hole }), { do: 'fill', shots: 6, missed })
    expect(later.marks.filter((m) => m.look === 'unsure').map((m) => m.x)).toEqual([90])
  })

  it('takes several shots at once, which one Undo takes back and a new search leaves there', () => {
    const [at = mark(0, 0)] = hole
    const before = run({ ...found, marks: hole })
    const stacked = markReducer(before, { do: 'stack', at: [at, at, at] })
    expect(stacked.marks.filter((m) => m.x === 50 && m.y === 50)).toHaveLength(4)
    expect(new Set(stacked.marks.map((m) => m.id)).size).toBe(6)
    expect(stacked.marks.filter((m) => m.placeless)).toHaveLength(3)
    // where the user moves one to it has a place
    const moved = markReducer(stacked, { do: 'move', id: stacked.marks.at(-1)?.id ?? '', to: { x: 70, y: 70 } })
    expect(moved.marks.filter((m) => m.placeless)).toHaveLength(2)
    expect(markReducer(stacked, { do: 'undo' }).marks).toEqual(before.marks)
    expect(markReducer(stacked, { ...found, marks: hole }).marks).toHaveLength(6)
  })
})
