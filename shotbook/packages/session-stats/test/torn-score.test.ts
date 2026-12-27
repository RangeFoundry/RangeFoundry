import { type Cartridge, loadTargetFaces } from '@rangefoundry/range-catalog'
import type { Group, Point } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { describe, expect, it } from 'vitest'
import {
  compare,
  groupStats,
  groupSummary,
  type ScoringRecords,
  scoreOf,
  sessionStats,
  sessionSummary,
  tornScore,
} from '../src/index.ts'

const at = (x: number, y: number): Point => ({ x: si(x / 1000), y: si(y / 1000) })
const faces = await loadTargetFaces()
const bullet = 9.03
const cartridges: Cartridge[] = [{ id: 'c', name: 'C', bulletDiameter: { value: bullet } }]
const margin = bullet / 2000

/** A group on the face, which counts tenths or whole rings. */
const on = (faceId: string, tenths = false, eventId?: string): [Group, ScoringRecords] => [
  { id: 'g', name: 'G', faceId, disciplineId: 'd', cartridgeId: 'c', distance: si(25), aim: at(0, 0), shots: [] },
  { faces, cartridges, disciplines: [{ id: 'd', tenths, targets: [{ faceId, ...(eventId && { eventId }) }] }] },
]
/** Four marks that touch, about `x` mm right of the middle. */
const torn = (x: number) => [at(x, 0), at(x + 8, 3), at(x - 4, 7), at(x + 3, -8)]
const pistol = 'issf-25m-precision-50m-pistol'
/** How far out on the rings the holes lie. */
const shares = [0, 0.12, 0.5]

/** A torn hole on the first bull of the face, at a `share` of the way to the edge of its rings. */
function across({ rings, bulls }: (typeof faces)[number], share: number) {
  const outer = Math.max(...rings.map((ring) => ring.diameter.value)) / 2
  const [bull] = bulls ?? []
  return torn(share * outer).map((p) => at(p.x * 1000 + (bull?.x.value ?? 0), p.y * 1000 + (bull?.y.value ?? 0)))
}

/** Twelve places at the edge of where a shot can lie beside the mark at `p`. */
const around = (p: Point) =>
  Array.from({ length: 12 }, (_, i) => {
    const angle = (i * Math.PI) / 6
    return at((p.x + margin * 0.9999 * Math.cos(angle)) * 1000, (p.y + margin * 0.9999 * Math.sin(angle)) * 1000)
  })

describe('tornScore', () => {
  it('is certain well inside a ring, and names both values on a line', () => {
    const [group, r] = on(pistol)
    expect(tornScore(group, torn(0), margin, r)).toMatchObject({ low: 10, high: 10, steps: 0 })
    expect(tornScore(group, torn(30), margin, r)).toMatchObject({ low: 9, high: 10, steps: 1 })
  })

  it('names places for both values that lie in the hole, on whatever side of the middle it is', () => {
    const [group, r] = on(pistol)
    const right = torn(22)
    const left = right.map((p) => at(p.x * -1000, p.y * 1000))
    const above = right.map((p) => at(p.y * 1000, p.x * 1000))
    for (const places of [right, left, above]) {
      const said = tornScore(group, places, margin, r)
      expect(said).toMatchObject({ low: 9, high: 10 })
      for (const spot of said ? [said.lowAt, said.highAt] : [])
        expect(Math.min(...places.map((p) => Math.hypot(p.x - spot.x, p.y - spot.y)))).toBeLessThan(margin * 1.001)
    }
  })

  it('is a range in tenths, and unknown off the rings', () => {
    const [group, r] = on(pistol, true)
    const range = tornScore(group, torn(0), margin, r)
    expect(range).toMatchObject({ inTenths: true, high: 10.9, steps: Number.POSITIVE_INFINITY })
    expect(range?.low).toBeLessThan(10.9)
    expect(tornScore(group, torn(400), margin, r)).toBeUndefined()
  })

  it('says nothing that a shot at the edge of the hole does not score, on every face and with each rule for holes', () => {
    const cases = faces.flatMap((face) =>
      [...new Map(face.events.map((e) => [e.scoring, e])).values()].flatMap((e) =>
        shares.map((share) => ({ face, e, share })),
      ),
    )
    const said = cases.filter(({ face, e, share }) => {
      const [group, r] = on(face.id, false, e.id)
      const places = across(face, share)
      const score = tornScore(group, places, margin, r)
      if (!score) return false
      const scored = scoreOf({ ...group, shots: places.flatMap(around) }, r)
      const values = scored && 'score' in scored ? scored.score.shots.map((s) => s.value) : []
      expect(values).toHaveLength(48)
      expect(Math.min(...values), face.id).toBeGreaterThanOrEqual(score.low)
      expect(Math.max(...values), face.id).toBeLessThanOrEqual(score.high)
      return true
    })
    expect(new Set(said.map(({ e }) => e.scoring ?? 'touch'))).toEqual(new Set(['touch', 'centre', 'outward']))
  })
})

/** A group on the pistol face with `shots`. */
const group = (shots: Point[]): Group => ({ ...on(pistol)[0], shots })

/** A bull `x` mm to the right. */
const bull = (x: number, sighter = false) => ({ x: { value: x }, y: { value: 0 }, sighter })

describe('shots on the place of another', () => {
  const measured = [at(1.23456, 2.34567), at(-3.45678, 4.56789), at(5.67891, -6.78912), at(-7.89123, -2.91234)]
  const [first = at(0, 0)] = measured

  it('have an estimated place where a photo gave it, not where it was typed', () => {
    expect(groupStats(group([...measured, first, first])).estimated).toBe(2)
    expect(groupStats(group(measured)).estimated).toBeUndefined()
    expect(groupStats(group([at(1, 2), at(1, 2), at(3, 4)])).estimated).toBeUndefined()
    // two sighting shots on one place, and one at the same place of two bulls
    const onSheet = [first, at(first.x * 1000 + 100, first.y * 1000)]
    const sighters = [at(-99.87654, 1.23456), at(-99.87654, 1.23456)]
    const bulls = [bull(0), bull(100), bull(-100, true)]
    expect(groupStats(group([...onSheet, ...sighters]), 0.95, { bulls })).toMatchObject({
      shotCount: 2,
      sighterCount: 2,
    })
    expect(groupStats(group([...onSheet, ...sighters]), 0.95, { bulls }).estimated).toBeUndefined()
  })

  it('keep their sign in a session whose one group has no distance', () => {
    const { distance: _, ...stacked } = group([...measured, first])
    const session = sessionStats({ id: 's', date: '2026-12-26', groups: [stacked] })
    const [, own] =
      compare([groupSummary(groupStats(group(measured))), sessionSummary(session)]).find((r) => r.metric === 'cep')
        ?.cells ?? []
    expect(own).toMatchObject({ estimated: true })
  })

  it('are shown in a comparison, but their CEP is not tested', () => {
    const wide = measured.map((p) => at(p.x * 9000 + 0.0123, p.y * 9000 + 0.0123))
    const a = groupSummary(groupStats(group([...measured, ...measured.map((p) => at(p.x * 900, p.y * 900))])))
    const cepOf = (shots: Point[]) =>
      compare([a, groupSummary(groupStats(group(shots)))]).find((r) => r.metric === 'cep')?.cells[1]
    const others = wide.map((p) => at(p.x * 900, p.y * 900))
    expect(cepOf([...wide, ...others])).toMatchObject({ meaningful: true })
    const stacked = cepOf([...wide, ...others, ...wide.slice(0, 1)])
    expect(stacked).toMatchObject({ estimated: true })
    expect(stacked).not.toHaveProperty('meaningful')
    expect(stacked).not.toHaveProperty('tooFew')
  })
})
