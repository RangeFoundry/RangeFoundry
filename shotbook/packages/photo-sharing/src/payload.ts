/** What is sent when the user shares a photo: the photo without metadata, and its marks as apps/intake takes them. */
import { cleanJpeg, isMarks, maxMarks, maxPhoto } from '@rangefoundry/photo-upload'

/** A hole on the photo, px: its centre and diameter. */
interface Hole {
  x: number
  y: number
  d: number
}

/** How many marks of the search the user changed. */
interface Corrections {
  added: number
  moved: number
  deleted: number
}

interface MarkSent {
  x_px: number
  y_px: number
  diameter_px?: number
  confidence?: number
  leftOut?: boolean
}

export interface Marks {
  version: 1
  appVersion: string
  image: { width: number; height: number }
  shots: MarkSent[]
  proposals: MarkSent[]
  unsure: MarkSent[]
  regions: { outline: MarkSent[]; holes: number }[]
  corrections: Corrections
  caliberMm?: number | undefined
  target?: string | undefined
}

/** What the user says about a photo before it is sent. */
export interface Answers {
  allMarked: boolean
  /** They took it and own the rights: the server takes no photo without. */
  ownPhoto: boolean
  /** It may be shown on the public photo page. */
  publicOk: boolean
  submittedBy?: string | undefined
  /** Who they give the rights to, as the consent text named them when they said yes. */
  rightsTo: string
  /** The version and language of the consent text they read. */
  consentVersion: number
  consentLanguage: string
}

/** A photo the user may choose to share, as it was when its shots were added. */
export interface Offer {
  picture: Blob
  marks: Marks
}

/** The most points of a region's outline that are sent. */
const outlinePoints = 50

const rounded = (n: number, digits = 1) => Number(n.toFixed(digits))

/** The marks of a photo, all in its px. `hole` is the diameter of the holes, m; `faceId` the target face. */
export function marksOf(from: {
  appVersion: string
  photo: { width: number; height: number }
  /** The holes as the user left them. */
  shots: readonly Hole[]
  /** The marks nobody confirmed. */
  unsure: readonly Hole[]
  corrections: Corrections
  /** What the search found. */
  found:
    | {
        /** `leftOut`: past the edge of the paper or off the rings, so no mark unless the user asked for it. */
        marks: readonly (Hole & { confidence: number; leftOut?: boolean })[]
        regions: readonly { outline: readonly { x: number; y: number }[]; holes: number }[]
      }
    | undefined
  hole: number | undefined
  faceId: string | undefined
}): Marks {
  const { appVersion, photo, shots, unsure, corrections, found, hole, faceId } = from
  const { width, height } = photo
  // a mark found at the edge can lie a little outside
  const at = ({ x, y }: { x: number; y: number }) => ({
    x_px: rounded(Math.min(Math.max(x, 0), width)),
    y_px: rounded(Math.min(Math.max(y, 0), height)),
  })
  const hold = (m: Hole) => ({ ...at(m), diameter_px: rounded(m.d) })
  return {
    version: 1,
    appVersion,
    image: { width, height },
    shots: shots.map(hold),
    proposals: (found?.marks ?? []).map((m) => ({
      ...at(m),
      diameter_px: rounded(m.d),
      confidence: rounded(m.confidence, 3),
      ...(m.leftOut && { leftOut: true }),
    })),
    unsure: unsure.map(hold),
    regions: (found?.regions ?? []).map(({ outline, holes }) => {
      const step = Math.ceil(outline.length / outlinePoints)
      return { outline: outline.filter((_, i) => i % step === 0).map(at), holes }
    }),
    corrections,
    caliberMm: hole === undefined ? undefined : rounded(hole * 1000, 3),
    target: faceId,
  }
}

/** `picture` with only what shows it: no EXIF, so no place, camera or time; undefined when it is no whole JPEG. */
export async function cleanPhoto(picture: Blob): Promise<Blob | undefined> {
  const parts = cleanJpeg(new Uint8Array(await picture.arrayBuffer()))?.parts
  return parts && new Blob(parts, { type: 'image/jpeg' })
}

/** The body of an upload; undefined when the server would refuse it, such as for more marks than it takes. */
export function uploadBody(photo: Blob, marks: Marks, answers: Answers): Blob | undefined {
  const all = { ...marks, ...answers }
  const json = JSON.stringify(all)
  if (!isMarks(all) || new Blob([json]).size > maxMarks || photo.size > maxPhoto) return undefined
  // no type: the server allows no Content-Type header from another address
  return new Blob([json, '\n', photo])
}
