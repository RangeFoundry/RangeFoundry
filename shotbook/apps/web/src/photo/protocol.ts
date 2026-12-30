/** What the photo screen asks its worker, and what it answers; every point is in px of the working photo, y down. */

import type { Area, FoundMarks, PhotoScale } from '@rangefoundry/photo-marks'
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Point } from '@rangefoundry/shot-groups'
import { english, type Message } from '@rangefoundry/shotbook-texts'
import type { QualityIssue, ReferenceCartridge, RoundPatch } from '@rangefoundry/target-recognition'

/** An error with a text for the user, which the page shows in the user's language. */
export class PhotoError extends Error {
  readonly text: Message

  constructor(text: Message, options?: ErrorOptions) {
    super(english.message(text), options)
    this.text = text
  }
}

/** The photo upright, at most `FACE_LONG` px on its longer side: what is searched and shown. */
export interface OpenedPhoto {
  width: number
  height: number
  picture: Blob
}

/** How to set the scale: search for it, the faces the user has said were shot first, fit the face the user picked, or two points `length` m apart. */
export type ScaleChoice =
  | { by: 'search'; stated: readonly TargetFace[] }
  | { by: 'face'; face: TargetFace }
  | { by: 'points'; a: Point; b: Point; length: number }

export interface DetectRequest {
  scale: ScaleChoice
  faces: readonly TargetFace[]
  cartridges: readonly ReferenceCartridge[]
  /** The user chose the stated face with the photo in view: it stands, as a guess, also when another fits better. */
  insist: boolean
  /** Ids of the faces on which the holes may be wider than those of a bullet: of muskets and shotguns. */
  wide: readonly string[]
  /** Ids of the faces the user is likely to shoot, the likeliest first: they only order a guess. */
  prefer: readonly string[]
  /** Ids of all faces, those the most federations shoot first: which of two a sheet with only the inner rings is taken for. */
  common: readonly string[]
  /** The bullet's diameter, m: it names the holes, which the search measures on the photo where it can. */
  holeDiameter?: number | undefined
}

export interface Detection extends FoundMarks {
  /** Undefined when the picked face fits nothing on the photo. */
  scale?: PhotoScale | undefined
  /** The bullet diameter the holes look like, m, when it is another one than asked for or none was: against a stated one the marks have its size. */
  holeSize?: number | undefined
  /** The holes speak for `holeSize` clearly enough to say so. */
  sizeClear?: boolean | undefined
  /** Areas of touching holes the detector cannot count. */
  regions: { outline: Point[]; holes: number }[]
  /** What the photo makes hard for the search, the worst first; only from a search for the scale. */
  quality?: readonly QualityIssue[] | undefined
  /** Why the hole model did not run. */
  modelProblem?: Message | undefined
  /** The search did not wait for the hole model: `ModelState` tells what became of it. */
  modelLate?: boolean | undefined
}

/** `area`: the part of the target to keep, m; else all that the photo shows. */
export type StraightenRequest = Pick<PhotoScale, 'toTarget' | 'pxPerM'> & { area?: Area | undefined }

/** `patches`: the round patches on the open photo, for the points of aim to suggest. */
export type Request = { open: File } | { detect: DetectRequest } | { straighten: StraightenRequest } | { patches: true }
export type { RoundPatch }
/** `error` is a text for the user, or that of an error nobody foresaw. */
export type Answer = { id: number } & ({ result: unknown } | { error: Message | string })
/** The models now: on their way, with the MB so far while they download, `ready` once a search can run and only the model for the centre of a target is missing; or not, with why the last load failed. */
export interface ModelState {
  loading: boolean
  ready?: boolean | undefined
  downloaded?: number | undefined
  problem?: Message | undefined
}
