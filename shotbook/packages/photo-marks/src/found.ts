/** What a search of a photo found, for the marks: every point is in px of the photo, y down, but for the place of the straightened picture. */
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Matrix, Point } from '@rangefoundry/shot-groups'
import { insidePolygon, type TargetSource } from '@rangefoundry/target-recognition'

export interface PhotoScale {
  source: TargetSource | 'picked' | 'measured'
  /** Px to target m: x right, y up. */
  toTarget: Matrix
  pxPerM: number
  /** The face fitted on the photo: positions count from its centre, on a sheet of several from the sheet centre, unless the photo does not tell which bull it is (`bullUnknown`). Without one they count from the aim point the user sets. */
  face?: { id: string; name: string; approximate: boolean; bullUnknown?: boolean } | undefined
  /** The user picked the face, but another one fits the photo clearly better. */
  misfit?: boolean | undefined
  /** Other faces the photo may show, which the user can say it is. */
  alternatives?: readonly TargetFace[] | undefined
  /** The reference object that gave the scale. */
  object?: string | undefined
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

/** Whether three of the marks or more lie in one hole: each of them touches one in the middle. */
export const isTorn = (marks: readonly (Point & { d: number })[]): boolean =>
  marks.some((m) => marks.filter((o) => Math.hypot(o.x - m.x, o.y - m.y) < 1.25 * m.d).length > 2)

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
