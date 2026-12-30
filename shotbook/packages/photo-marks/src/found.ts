/** What a search of a photo found, for the marks: every point is in px of the photo, y down, but for the place of the straightened picture. */
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Matrix, Point } from '@rangefoundry/shot-groups'
import { convexHull, insidePolygon, type TargetSource } from '@rangefoundry/target-recognition'

export interface PhotoScale {
  source: TargetSource | 'picked' | 'measured'
  /** Px to target m: x right, y up. */
  toTarget: Matrix
  pxPerM: number
  /** The face fitted on the photo: positions count from its centre, on a sheet of several from the sheet centre, unless the photo does not tell which bull it is (`bullUnknown`). Without one they count from the aim point the user sets. */
  face?: { id: string; name: string; approximate: boolean; bullUnknown?: boolean } | undefined
  /** The user picked the face, but another one fits the photo clearly better. */
  misfit?: boolean | undefined
  /** The face is in doubt, whatever was said on another target: the photo shows little of it, or its holes are too wide for a bullet. */
  weak?: boolean | undefined
  /** Its holes are too wide for a bullet, and no musket or shotgun is known to be shot on it. */
  tooWide?: boolean | undefined
  /** Other faces the photo may show, which the user can say it is. */
  alternatives?: readonly TargetFace[] | undefined
  /** The reference object that gave the scale. */
  object?: string | undefined
  /** That object is a ruler, whose name says nothing. */
  ruler?: boolean | undefined
  /** How long that object is, or the distance the user typed, m. */
  known?: number | undefined
  /** The outer ring and black area of every bull seen. */
  outlines: Point[][]
}

export interface FoundMark extends Point {
  /** Diameter, px. */
  d: number
  /** 0 to 1. */
  confidence: number
  sure: boolean
  /** Left out, as it lies off the rings, but as clear as a shot that missed them. */
  clearMiss?: true
}

export interface FoundMarks {
  marks: FoundMark[]
  /** Where the hole model most likely missed a hole, the likeliest first. */
  missed: FoundMark[]
  /** What was left out of the marks and of `missed`, as it lies past the edge of the paper or off the rings. */
  beside: Pick<FoundMarks, 'marks' | 'missed'>
}

/** The photo as if taken square on, and where it lies on the target, m: x right, y up. */
export interface StraightPicture {
  /** A JPEG. */
  picture: ArrayBuffer
  left: number
  top: number
  width: number
  height: number
}

const spanOf = (vs: readonly number[]) => ({ from: Math.min(...vs), to: Math.max(...vs) })

/** Whether a hole touches no ring: neither inside an outline of the `scale` nor on one. Without any nothing tells, and it is taken for one that does. */
export function isOffRings({ x, y, d }: Point & { d: number }, { outlines }: Pick<PhotoScale, 'outlines'>): boolean {
  const isOn = (a: Point, b: Point) => {
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const along = Math.min(Math.max(((x - a.x) * dx + (y - a.y) * dy) / (dx ** 2 + dy ** 2 || 1), 0), 1)
    return Math.hypot(a.x + along * dx - x, a.y + along * dy - y) <= d / 2
  }
  const touches = (outline: Point[]) =>
    insidePolygon({ x, y }, outline) || outline.some((p, i) => isOn(outline.at(i - 1) ?? p, p))
  return outlines.length > 0 && !outlines.some(touches)
}

type Round = Point & { d: number }

/** Each of `marks` with all that it hangs together with, over steps of less than `reach` hole diameters, the mean of the two holes. */
function chainsOf<M extends Round>(marks: readonly M[], reach: number): M[][] {
  const left = new Set(marks)
  const chains: M[][] = []
  for (const first of left) {
    left.delete(first)
    const chain = [first]
    // it grows as it is gone through
    for (const m of chain) {
      const near = [...left].filter((o) => Math.hypot(o.x - m.x, o.y - m.y) < (reach * (m.d + o.d)) / 2)
      for (const o of near) left.delete(o)
      chain.push(...near)
    }
    chains.push(chain)
  }
  return chains
}

/** From mark to mark in one torn hole, in hole diameters. */
const touching = 1.25
/** So far apart two marks can be joined by a shot between them that has none. */
const bridged = 2

/** The torn holes: three places or more in one. */
export const tornHoles = <M extends Round>(marks: readonly M[]): M[][] =>
  chainsOf(marks, touching).filter((hole) => new Set(hole.map((m) => `${m.x} ${m.y}`)).size > 2)

/** The torn hole of a photo that has just one. */
export interface TornHole<M extends Round> {
  marks: M[]
  /** Between these the shots without a mark lie: its marks, those a shot may join to it, and the weak places in it. */
  places: Round[]
  /** Around the torn paper: a shot lies at most half a hole outside the `places`, and tears as much around it. */
  outline: Point[]
}

/** The one torn hole that `marks` have, also where a shot between may join two to it; undefined where they have none, or several. `weak`: where the search was not sure of a hole, the likeliest first; at most `most` of those in the torn hole count. `least`: the diameter of the bullet, px. */
export function tornHole<M extends Round>(
  marks: readonly M[],
  weak: readonly Round[] = [],
  most: number = weak.length,
  least = 0,
): TornHole<M> | undefined {
  const holes = tornHoles(marks)
  const [around, ...others] = chainsOf(marks, bridged).filter((chain) =>
    holes.some(([first]) => first && chain.includes(first)),
  )
  if (!around || others.length > 0) return undefined
  const hole = holes.flat()
  const places = [...around, ...weakIn(hole, weak).slice(0, most)]
  const outline = places.flatMap(({ x, y, d }) =>
    Array.from({ length: 24 }, (_, i) => {
      const angle = (i * Math.PI) / 12
      return { x: x + Math.max(d, least) * Math.cos(angle), y: y + Math.max(d, least) * Math.sin(angle) }
    }),
  )
  return { marks: hole, places, outline: convexHull(outline) }
}

/** Those of `weak` that lie in the `hole`. */
export const weakIn = <W extends Round>(hole: readonly Round[], weak: readonly W[]): W[] =>
  weak.filter((w) => hole.some((m) => Math.hypot(w.x - m.x, w.y - m.y) < touching * m.d))

/** The points that a view of the photo starts on: the `marks`, but never closer than a third of the largest face; undefined without a face or a mark. */
export function startOn(marks: readonly (Point & { d: number })[], { outlines }: PhotoScale): Point[] | undefined {
  if (marks.length === 0 || outlines.length === 0) return undefined
  const around = marks.flatMap(({ x, y, d }) => [
    { x: x - d, y: y - d },
    { x: x + d, y: y + d },
  ])
  const widthOf = (points: readonly Point[]) => {
    const { from, to } = spanOf(points.map((p) => p.x))
    return to - from
  }
  const least = Math.max(...outlines.map(widthOf)) / 6
  const [xs, ys] = [spanOf(around.map((p) => p.x)), spanOf(around.map((p) => p.y))]
  const [x, y] = [(xs.from + xs.to) / 2, (ys.from + ys.to) / 2]
  return [...around, { x: x - least, y }, { x: x + least, y }]
}
