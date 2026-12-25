import { describe, expect, it } from 'vitest'
import { type Figure, recordFigures } from '../src/cartridge/figures.ts'
import { drawnTables } from '../src/cartridge/profile.ts'
import type { SectionPoint } from '../src/core/types.ts'
import { defined } from './defined.ts'
import { sheet, sheets } from './sheets.ts'

/** The outlines found wrong in the check of 25 December 2026 against the C.I.P. sheets, with its points (radius, height) in mm. */

const cartridgeOf = (figure: Figure | undefined) => figure?.drawn.find((d) => d.side === 'cartridge')?.p
const outline = (id: string) => defined(cartridgeOf(recordFigures(sheet(id))[0]))
const rounded = (points: SectionPoint[]) => points.map(([r, z]) => [Number(r.toFixed(3)), Number(z.toFixed(3))])

/** Asserts that the outline of a sheet passes through the points, one after the other. */
function passes(id: string, wanted: SectionPoint[]) {
  const points = rounded(outline(id).points)
  const [r0, z0] = defined(wanted[0])
  const from = points.findIndex(([r, z]) => r === r0 && z === z0)
  expect(points.slice(from, from + wanted.length), id).toEqual(wanted)
}

describe('the outline', () => {
  it('follows the ten points of the curved shoulder of 5 mm/35 SMc', () => {
    passes('cip-5-mm-35-smc-2009-05-05', [
      [5.8, 27.51],
      [5.575, 27.99],
      [5.31, 28.52],
      [5.01, 29.03],
      [4.615, 29.54],
      [4.3, 30.05],
      [3.865, 30.56],
      [3.33, 31.06],
      [2.985, 31.57],
      [2.96, 31.72],
      [2.975, 31.72],
      [2.97, 39.52],
    ])
  })

  it.each<[string, SectionPoint]>([
    ['cip-6-5-x-58-r-2002-05-15', [3.785, 47.5]],
    ['cip-8-x-58-r-2002-05-15', [4.39, 45.5]],
    ['cip-9-3-x-72-r-2002-05-15', [4.91, 50]],
    ['cip-8-x-72-r-2002-05-15', [4.375, 60]],
    ['cip-50-90-sharps-2-1-2-2017-05-17', [6.745, 44.98]],
    ['cip-32-40-win-2002-05-15', [4.39, 43.38]],
    ['cip-6-5-x-70-r-2002-05-15', [3.76, 60]],
    ['cip-408-win-2002-05-15', [5.46, 43.18]],
    ['cip-375-win-2010-05-26', [5.08, 45.72]],
  ])('bends into the neck of a case without a shoulder: %s', (id, neck) => {
    const value = (symbol: string) =>
      defined(sheet(id).values.find((v) => v.side === 'cartridge' && v.symbol === symbol)?.value)
    passes(id, [neck, [value('H2') / 2, value('L3')]])
    expect(outline(id).notes.map((n) => n.code)).not.toContain('shoulderPartial')
  })

  it('ends the groove at R + e where the sheet gives no E', () => {
    passes('cip-4-bore-rifle-2002-05-15', [
      [13.9, 1.5],
      [13.9, 2],
      [14, 2],
    ])
    passes('cip-5-7-mm-ucc-voere-1996-06-06', [
      [3.775, 2.6],
      [3.775, 6],
      [4.5, 6],
      [4.5, 26.1],
    ])
  })

  it('has a half round of R / 2 as the rim of every rimfire cartridge', () => {
    const rimfire = sheets.filter((r) => r.table === 'V').flatMap((r) => cartridgeOf(recordFigures(r)[0]) ?? [])
    expect(rimfire).toHaveLength(23)
    for (const { points, annotation } of rimfire) {
      const value = (symbol: string) => defined(annotation.dimensions.find((d) => d.symbol === symbol)).value
      const [r1, R] = [value('R1') / 2, value('R')]
      const rim = points.slice(1).filter(([, z]) => z < R)
      // 17 WSM: the body reaches 0.025 mm into the half round, which ends there
      for (const [r, z] of rim) expect(Math.abs(Math.hypot(r - (r1 - R / 2), z - R / 2) - R / 2)).toBeLessThan(0.03)
      expect(rim.length).toBeGreaterThan(30)
    }
    const magnum = rounded(outline('cip-22-win-mag-r-f-2008-09-23').points)
    // R1 7.47, R 1.27
    for (const point of [
      [3.1, 0],
      [3.735, 0.635],
      [3.1, 1.27],
    ])
      expect(magnum).toContainEqual(point)
  })

  it('chamfers a rim at 45 degrees where the sheet gives f without an angle, and says so', () => {
    for (const [id, top] of [
      ['cip-454-casull-2015-05-19', [6.55, 0.4]],
      ['cip-400-legend-2023-11-08', [5.36, 0.38]],
    ] as const) {
      passes(id, [[Number((top[0] - top[1]).toFixed(3)), 0], [...top]])
      expect(outline(id).notes.map((n) => n.code)).toContain('chamferAngle')
    }
    // f and r0 without an angle: a round rim
    expect(outline('cip-8-x-51-r-lebel-2015-05-19').notes).toEqual([])
  })

  it('draws 7,62 Nagant, whose bullet sits inside the case', () => {
    passes('cip-7-62-nagant-2000-06-07', [
      [4.53, 1.25],
      [4.255, 20],
      [4.21, 38.8],
    ])
    expect(outline('cip-7-62-nagant-2000-06-07').notes).toEqual([])
  })
})

it('holds G2 of 6,5 Grendel on the chamber side', () => {
  const { values } = sheet('cip-6-5-grendel-2015-05-19')
  expect(values.filter((v) => v.symbol === 'G2').map((v) => [v.side, v.value])).toEqual([['chamber', 6.72]])
})

describe('the shoulder radii', () => {
  /** The records whose cartridge has both radii, with their outline. */
  const both = sheets
    .filter((r) => drawnTables.has(r.table ?? ''))
    .flatMap((r) => {
      const value = (symbol: string) => r.values.find((v) => v.side === 'cartridge' && v.symbol === symbol)?.value
      const p = cartridgeOf(recordFigures(r)[0])
      return p && value('r1') !== undefined && value('r2') !== undefined ? [{ id: r.id, p, value }] : []
    })

  it('are both drawn as arcs on every record that has them', () => {
    expect(both).toHaveLength(283)
    const wrong: string[] = []
    for (const { id, p, value } of both) {
      const { radii } = p.annotation
      const [first, second] = ['r1', 'r2'].map((s) => radii.find((r) => r.symbol === s)?.corner)
      if (!first || !second) {
        wrong.push(`${id}: ${radii.map((r) => r.symbol)}`)
        continue
      }
      // the points of the two arcs are all between the body and the mouth
      const body = p.points.findLastIndex(([, z]) => z <= (value('L0') ?? value('E') ?? value('R') ?? 0))
      const arcs = p.points.slice(body + 1, -1)
      const sharp = [first, second].some((c) => arcs.some(([r, z]) => Math.hypot(r - c[0], z - c[1]) < 1e-6))
      if (arcs.length !== 34 || sharp) wrong.push(`${id}: ${arcs.length} points, ${sharp ? 'a sharp corner' : 'round'}`)
    }
    expect(wrong).toEqual([])
  })

  it('leave the Weatherby shoulders without a cone, so no edge line crosses them', () => {
    const weatherby = both.filter(({ id }) => id.includes('weath-mag'))
    expect(weatherby).toHaveLength(13)
    for (const { id, p, value } of weatherby) {
      expect(p.annotation.edges, id).not.toContain(value('L1'))
      expect(p.annotation.edges, id).not.toContain(value('L2'))
    }
    // a cone with rounded ends keeps its edges
    const winchester = defined(both.find(({ id }) => id.startsWith('cip-308-win-')))
    expect(winchester.p.annotation.edges).toEqual(expect.arrayContaining([39.62, 43.48]))
  })
})
