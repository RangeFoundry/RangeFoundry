import { findById, loadTargetFaces } from '@rangefoundry/range-catalog'
import { describe, expect, it } from 'vitest'
import {
  type Area,
  areaOf,
  bullShapes,
  centresOf,
  markShapes,
  type PrintedFace,
  sheetOf,
  viewOf,
} from '../src/target/index.ts'

const faces = await loadTargetFaces()
const faceOf = (id: string): PrintedFace => {
  const face = findById(faces, id)
  if (!face) throw new Error(`no face ${id}`)
  return face
}

/** Whether `area` holds all that is drawn of `face`. */
function holds({ w, h, cx, cy }: Area, face: PrintedFace): boolean {
  const shapes = bullShapes(face)
  return centresOf(face).every((c) =>
    shapes.every((s) => {
      const [dx, dy] = [Math.abs(c.x - cx), Math.abs(c.y + (s.y ?? 0) - cy)]
      return dx + s.w / 2 <= w / 2 + 1e-6 && dy + s.h / 2 <= h / 2 + 1e-6
    }),
  )
}

/** Long range faces with a ring wider than the target is high: by the rules the target's edge cuts it. */
const cutByRule = [
  'bdmp-long-range',
  'bdmp-long-range-palma',
  'dcra-f-class-long-range',
  'dcra-tr-long-range',
  'icfra-tr-long-range',
  'knsa-militair-pistool',
  'nra-uk-hbsa-historic-500-600yd',
  'nra-uk-tr-long-range',
  'nraa-f-class-long-range',
  'nranz-long-range',
  'ssv-ordonnanz-25m-pistole',
]

describe('every face of the catalogue', () => {
  it.each(faces)('shows $id whole, in the shape of its paper', (face) => {
    const sheet = areaOf(face, undefined, false)
    expect(sheet).toEqual(sheetOf(face))
    const { paper } = face
    expect([sheet.w, sheet.h]).toEqual(paper ? [paper.width.value, paper.height.value] : [sheet.w, sheet.h])
    expect(holds(sheet, face)).toBe(!cutByRule.includes(face.id))
    // to place shots the view may leave out blank paper, never print
    expect(holds(areaOf(face, undefined, true), face)).toBe(!cutByRule.includes(face.id))
  })

  it('shows a face without rings by its marks, whole and one bull at a time', () => {
    const face = faceOf('bds-z6-50m-symbol')
    const { w, h, cx, cy } = areaOf(face, undefined, true)
    for (const m of markShapes(face)) {
      expect(Math.abs((m.x ?? 0) - cx) + m.w / 2, m.key).toBeLessThanOrEqual(w / 2)
      expect(Math.abs((m.y ?? 0) - cy) + m.h / 2, m.key).toBeLessThanOrEqual(h / 2)
    }
    expect(areaOf(face, { index: 0, centre: { x: 0, y: 0 } }, true).w).toBeGreaterThan(79)
  })

  it('shows the aiming marks beside the rings', () => {
    const sheet = sheetOf(faceOf('dsb-nr13-50m-running-target'))
    const [mark] = markShapes(faceOf('dsb-nr13-50m-running-target'))
    expect(mark).toEqual({ key: 'm0', w: 94, h: 94, x: 453, y: 0, fill: 'black' })
    expect([sheet.cx - sheet.w / 2 < -183, sheet.cx + sheet.w / 2 > 500]).toEqual([true, true])
  })

  it.each(['bdmp-pp1', 'bdmp-npa', 'bdmp-long-range-palma', 'dcra-tr-long-range'])(
    'shows the whole sheet of %s to place shots, as all of it scores',
    (id) => {
      const face = faceOf(id)
      const { w, h } = areaOf(face, undefined, true)
      expect([w, h]).toEqual([face.paper?.width.value, face.paper?.height.value])
    },
  )

  it.each(faces.filter((f) => f.blackDiameter.value > 0))('leaves the edge of the black of $id dark', (face) => {
    const edge = face.blackDiameter.value * 0.999
    // the zone painted last is the one seen
    expect(bullShapes(face).findLast((s) => s.fill && s.w >= edge)?.fill).toMatch(/black|green/)
  })

  it('draws the lines in a white centre dark, those in the black white', () => {
    const lines = bullShapes(faceOf('kyf-grosskaliber')).filter((s) => s.line)
    // the black is rings 5 to 7
    const white = lines.slice(0, 10).flatMap((l, i) => (l.line === 'white' ? [i + 1] : []))
    expect(white).toEqual([6, 7, 8])
  })

  it('draws every line dark where the black is a square above the rings', () => {
    const lines = bullShapes(faceOf('wbsf-100')).flatMap((s) => s.line ?? [])
    expect(lines).toEqual(['black', 'black', 'black', 'black', 'black'])
  })

  it('draws the 1500 face as in its rules: stadium rings on a black rectangle that reaches lower', () => {
    const [black, ...rings] = bullShapes(faceOf('bdmp-1500-reduced'))
    expect(black).toEqual({ key: 'black', w: 285, h: 420, corner: 0, y: -58, fill: 'black' })
    // four rings and the inner ten, each with round ends
    expect(rings.map((r) => r.corner)).toEqual([100, 75, 50, 25, 13.5])
  })
})

describe('the part in view', () => {
  it('shows one bull with the paper up to halfway to the next one', () => {
    const face = faceOf('bds-z18-pg')
    const [first = { x: 0, y: 0 }] = centresOf(face)
    const { w, h, cx, cy } = areaOf(face, { index: 0, centre: { x: first.x / 1000, y: first.y / 1000 } }, true)
    for (const [got, want] of [
      [w, 57.15],
      [h, 57.15],
      [cx, first.x],
      [cy, first.y],
    ] as const)
      expect(got).toBeCloseTo(want, 9)
  })

  it('fits the points, in m, in the shape of the area', () => {
    const points = [
      { x: -0.05, y: 0 },
      { x: 0.05, y: 0.01 },
    ]
    const view = viewOf({ w: 200, h: 100, cx: 0, cy: 0 }, points, true)
    expect([view.w, view.h, view.cx, view.cy, view.r].map(Math.round)).toEqual([140, 70, 0, 5, 70])
    expect(viewOf({ w: 200, h: 100, cx: 3, cy: 4 }, points, false)).toEqual({ w: 200, h: 100, cx: 3, cy: 4, r: 100 })
  })

  it('without a face shows 100 mm, or the points and the centre', () => {
    expect(viewOf(undefined, [], true).w).toBe(100)
    expect(viewOf(undefined, [{ x: 0.1, y: 0 }], false).w).toBeCloseTo(260, 9)
    // the farthest shot is in it, also when the others lie on the other side
    const uneven = [
      { x: -0.012, y: 0 },
      { x: 0.08, y: 0 },
    ]
    expect(viewOf(undefined, uneven, false).w / 2).toBeGreaterThan(80)
  })
})
