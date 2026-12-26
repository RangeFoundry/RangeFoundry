/** What a search of a photo found, for the marks: every point is in px of the photo, y down, but for the place of the straightened picture. */
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Matrix, Point } from '@rangefoundry/shot-groups'
import type { TargetSource } from '@rangefoundry/target-recognition'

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
}

export interface FoundMarks {
  marks: FoundMark[]
  /** Where the hole model most likely missed a hole, the likeliest first. */
  missed: FoundMark[]
  /** What was left out of the marks and of `missed`, as it lies past the edge of the paper or, not clear, off the rings. */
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
