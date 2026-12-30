/** Face plane, center and scale from two or more concentric ellipses (the conic pencil); pure, so it runs in the worker. */

import {
  applyMatrix,
  type Conic,
  concentricPlane,
  conicOf,
  type Ellipse,
  ellipsePoint,
  type FaceLength,
  inv3,
  largestGap,
  leastSquaresHomography,
  type Matrix,
  mapMatrix,
  meanRadius,
  mul3,
  type Point,
  type FaceRing as PrintedRing,
  ransacEllipse,
} from '@rangefoundry/shot-groups'
import { nth, seededUniforms } from '@rangefoundry/statistics'
import { blackAreas, type Grid, grayGrid, gridToImage, imageToGrid, refineEdge, ridges } from './face-image.ts'
import type { FaceLabel } from './hole-detection.ts'
import type { RgbaImage } from './image.ts'
import { convexHull } from './target-paper.ts'

/** What the face search and the outline of the camera read of a target face record; the `TargetFace` of `@rangefoundry/range-catalog` is one. */
export interface PrintedFace {
  readonly id: string
  readonly name: string
  /** `fill` where a ring is printed in another colour than the black or the paper around it. */
  readonly rings: readonly (PrintedRing & { readonly fill?: 'black' | 'white' | 'green' | undefined })[]
  readonly innerTen?: { readonly diameter: FaceLength } | undefined
  /** 0 on a face without a black, which no photo search finds. */
  readonly blackDiameter: FaceLength
  /** That of a black area that is no circle, which the search does not find. */
  readonly blackHeight?: FaceLength | undefined
  /** The black is a square of that edge; without it, round. */
  readonly blackShape?: 'square' | undefined
  readonly photoSearch?: boolean | undefined
  /** Scoring centers of a sheet with several faces, mm from the sheet center (x right, y up). */
  readonly bulls?: readonly { readonly x: FaceLength; readonly y: FaceLength }[] | undefined
  /** Size of the sheet the face is printed on. */
  readonly paper?:
    | {
        readonly width: FaceLength
        readonly height: FaceLength
        /** Its middle, default 0. */
        readonly x?: FaceLength | undefined
        readonly y?: FaceLength | undefined
      }
    | undefined
}

/** A ring line found on the photo. */
export type Ring = {
  /** Ellipse in image px. */
  ellipse: Ellipse
  /** Share of the ellipse the ridge points cover, 0..1. */
  arc: number
  points: number
}

/** The coarse grid of the black area search is about this many px on the longer side. */
const COARSE = 500
/** The crop around the black area for the ring lines is about this many px on its side. */
const FINE = 1400
/** The black area is at most about this many grid px across on the crop for the ring lines. */
const BLACK_PX = 500
/** Rings of a face reach at most this many black radii from the center (2.61 on the air pistol face). */
const REACH = 2.8
/** Rings under this share of the black radius are too small to expect on a photo. */
const MIN_REACH = 0.15
/** A ring matches a face ring within this share of its radius (3 %; the true matches on the local photos are within 1.7 %). */
const TOLERANCE = 0.03
/** Faces within this score of the best (half a ring) are ratio twins: a ring the photo misses or a false one can make another face fit as well. */
export const TIE = 0.5
/** A known scale and the scale a face needs for the black area found differ by at most this share. */
export const SCALE_TOLERANCE = 0.2
/** A face needs the black edge and at least this many matched rings. */
export const MIN_RINGS = 3
/** So many are enough for a guess where the black fills at least this share of the photo's longer side, as the outer rings are out of view, and for a face the user picked. */
const FEW_RINGS = 2
const CLOSE_UP = 0.6
/** The search stops at a fit this good (score), else it tries every black area candidate. */
const SURE = 3
/** A fit is applied without a question with this many rings matched and this score. */
const SURE_RINGS = 4
const SURE_SCORE = 2.5
/** Empty until there are counts, so a face's confidence is undefined. */
const FIRST_CHOICES: Readonly<Record<number, { right: number; wrong: number }>> = {}
/** Numerals stand on the two axes within this many mm of them (the digits of the local 25 m faces are 4 to 9 mm tall), between the ring lines. */
const NUMERAL_WIDTH = 6
/** Quarter marks of the black area stand on an axis within this share of a hole diameter and within this many hole diameters of its edge (own values). */
const QUARTER_WIDTH = 0.5
const QUARTER_REACH = 1
/** The rings rectify to circles within this share of the black radius (rms). */
const MAX_RMS = 0.015
/** A black area within this share of the black diameter of where a bull of the sheet lies is that bull's face. */
const BULL_REACH = 0.25
/** shortcut: the sheet is upright within 45 degrees, as faces in a square repeat on a quarter turn; upgrade with the paper's edges or printed numbers. */
const MAX_TURN = Math.PI / 4
/** Within 15 degrees when the photo lacks some of its bulls: one-bull sheets pinned side by side meet a few of them at a larger turn. */
const MAX_TURN_PART = Math.PI / 12
/** The other faces may correct the scale of the one face's rings by this share at most: those are within about 1 %. */
const MAX_RESCALE = 0.05
/** Each face matched lies within this share of the black diameter of where the turn and scale lay it: a sheet turned a quarter on the photo misses by more. */
const BULL_FIT = 0.025
/** From this many other bulls on they also give the sheet's perspective, which one small bull tells only roughly. */
const HOMOGRAPHY_PAIRS = 4
/** The other bulls may squeeze the plane of the one face's rings by this share at most: a sheet with 155 by 150 mm between its bulls, turned a quarter, needs 3 %. */
const MAX_SQUEEZE = 0.02
/** Turns this close, rad, start the same placement. */
const SAME_TURN = Math.PI / 90
/** A sheet needs this many bulls where its face has them, or several may meet them as well. */
const MIN_BULLS = 3
/** With this many of them it is no other face with the same rings. More than the BDMP Nr. 1 sheets have, 4 and 6: sheets of the same rings at 100 m, pinned with even gaps, lie as their bulls do, at another scale. */
const SURE_BULLS = 7
/** At most this share of the bulls the sheet has between those seen may be missing on the photo: a hole or a crease breaks one, pinned sheets lack many. */
const MAX_MISSING = 0.2
/** Two sheets with the same rings are one to the photo when their bulls' distances agree with the black within this of each other (own value): WRABF 50 m has them 55 mm apart, BDS Z18 57.15 mm, 4 %. */
const SAME_SPACING = 0.02
/** A centre at least this far from the grey of the black to that of the paper is light, one below the other is dark (own values). */
const LIGHT = 0.6
const DARK = 0.35
/** Black areas whose radii differ by at most this factor are bulls of one size, the perspective included. */
const SAME_SIZE = 1.5

function toImageEllipse(grid: Grid, e: Ellipse): Ellipse {
  const c = gridToImage(grid, { x: e.centreX, y: e.centreY })
  return {
    centreX: c.x,
    centreY: c.y,
    semiMajor: e.semiMajor * grid.blockSize,
    semiMinor: e.semiMinor * grid.blockSize,
    angle: e.angle,
  }
}
function toGridEllipse(grid: Grid, e: Ellipse): Ellipse {
  const c = imageToGrid(grid, { x: e.centreX, y: e.centreY })
  return {
    centreX: c.x,
    centreY: c.y,
    semiMajor: e.semiMajor / grid.blockSize,
    semiMinor: e.semiMinor / grid.blockSize,
    angle: e.angle,
  }
}

/** A ring's fragments lie at one normalized radius, so they group by it. */
function ringLines(image: RgbaImage, black: Ellipse): { black: Ellipse; rings: Ring[] } {
  const half = REACH * meanRadius(black)
  // the crop is cut at the photo's edge; its longer side sets the block size
  const box = {
    x0: Math.max(0, black.centreX - half),
    y0: Math.max(0, black.centreY - half),
    x1: Math.min(image.width, black.centreX + half),
    y1: Math.min(image.height, black.centreY + half),
  }
  // a black area of more than `BLACK_PX` px across is averaged down: a zoomed photo's thick lines stay lines
  const s1 = Math.max(
    1,
    Math.ceil(Math.max(box.x1 - box.x0, box.y1 - box.y0) / FINE),
    Math.round((2 * meanRadius(black)) / BLACK_PX),
  )
  const fine = grayGrid(image, s1, box)
  const blackFine = refineBlackEdge(fine, black)
  const uOf = normalizedRadius(conicOf(blackFine))
  const rb = meanRadius(blackFine)
  const { components } = ridges(fine, ringBandMask(fine, uOf), [1.2, 2], Math.max(12, Math.round(0.08 * rb)))
  const first = fitRingGroups(fine, groupFragments(components, uOf), rb)
  // Under steep perspective outer rings drift off the black edge's ellipse, so regroup on the face plane; near square-on one ring's pencil is noisier.
  const tilted = blackFine.semiMinor / blackFine.semiMajor < 0.9
  const plane = tilted
    ? ringPlane(
        blackFine,
        first.map((r) => toGridEllipse(fine, r.ellipse)),
      )
    : undefined
  const rings = plane
    ? fitRingGroups(
        fine,
        groupFragments(components, (x, y) => {
          const p = applyMatrix(plane, { x, y })
          return Math.hypot(p.x, p.y)
        }),
        rb,
      )
    : first
  return { black: toImageEllipse(fine, blackFine), rings }
}

/** The ring with the longest lever whose ratio agrees within 6 %; undefined without one. */
function ringPlane(black: Ellipse, rings: readonly Ellipse[]): Matrix | undefined {
  let best: Matrix | undefined
  let bestKey = 0
  for (const e of rings) {
    const mean = meanRadius(e) / meanRadius(black)
    const plane = concentricPlane(conicOf(black), conicOf(e))
    if (!plane || Math.abs(plane.ratio * mean - 1) > 0.06) continue
    const key = Math.abs(Math.log(mean))
    if (key > bestKey) [best, bestKey] = [plane.toPlane, key]
  }
  return best
}

type RadiusOf = (x: number, y: number) => number

/** The normalized radius of a point: 1 on the ellipse of `conic`. */
const normalizedRadius =
  (conic: Conic): RadiusOf =>
  (x, y) =>
    Math.sqrt(
      Math.max(0, conic[0] * x * x + conic[1] * x * y + conic[2] * y * y + conic[3] * x + conic[4] * y + conic[5] + 1),
    )

/** The black edge refined on the crop's grid, else the one found on the coarse grid; grid px. */
function refineBlackEdge(fine: Grid, black: Ellipse): Ellipse {
  const start = toGridEllipse(fine, black)
  const edge = refineEdge(fine, start, 0.06)
  return edge ? edge.ellipse : start
}

/** The band of normalized radii 0.12 to `REACH` that holds the rings, not the middle of the bull. */
function ringBandMask(fine: Grid, uOf: RadiusOf): Uint8Array {
  const mask = new Uint8Array(fine.width * fine.height)
  for (let y = 0; y < fine.height; y++)
    for (let x = 0; x < fine.width; x++) {
      const u = uOf(x, y)
      if (u >= 0.12 && u <= REACH) mask[y * fine.width + x] = 1
    }
  return mask
}

/** Spread within 6 %; the next fragment within 0.04 joins the group. */
function groupFragments(components: Point[][], uOf: RadiusOf): Point[][] {
  const frags = components
    .map((pts) => {
      const us = pts.map((p) => uOf(p.x, p.y))
      const mean = us.reduce((s, v) => s + v, 0) / us.length
      const sd = Math.sqrt(us.reduce((s, v) => s + (v - mean) ** 2, 0) / us.length)
      return { pts, mean, sd }
    })
    .filter((f) => f.sd <= 0.06 * f.mean)
    .toSorted((x, y) => x.mean - y.mean)
  const groups: Array<typeof frags> = []
  for (const f of frags) {
    const last = groups[groups.length - 1]
    const tail = last?.[last.length - 1]
    if (last && tail && f.mean - tail.mean <= 0.04) last.push(f)
    else groups.push([f])
  }
  return groups.map((group) => group.flatMap((f) => f.pts))
}

/** One robust ellipse per group of ridge points (`rb` the black radius, grid px), as rings in image px. */
function fitRingGroups(fine: Grid, groups: Point[][], rb: number): Ring[] {
  const rnd = seededUniforms(7)
  const rings: Ring[] = []
  for (const pts of groups) {
    if (pts.length < Math.max(30, 0.5 * rb)) continue
    const fit = ransacEllipse(
      pts,
      {
        tolerance: 1,
        minPoints: Math.max(30, Math.round(0.4 * pts.length)),
        rounds: 80,
        accept: (e) => e.semiMinor / e.semiMajor > 0.3 && meanRadius(e) < 4 * rb && meanRadius(e) > 0.1 * rb,
      },
      rnd,
    )
    if (!fit) continue
    const inl = fit.inliers.map((i) => nth(pts, i))
    const arc = 1 - largestGap(inl, fit.ellipse.centreX, fit.ellipse.centreY) / (2 * Math.PI)
    if (arc >= 0.3 && fit.rms < 0.8) rings.push({ ellipse: toImageEllipse(fine, fit.ellipse), arc, points: inl.length })
  }
  return rings
}

/** The rings that can belong to the face of `black`: concentric, alike in shape, each radius once. */
function concentric(black: Ellipse, rings: readonly Ring[]): Ring[] {
  const rho = meanRadius(black)
  const aspect = black.semiMinor / black.semiMajor
  const out: Ring[] = []
  for (const r of rings.toSorted((x, y) => y.points - x.points)) {
    const radius = meanRadius(r.ellipse)
    if (Math.abs(radius / rho - 1) < 0.025) continue
    if (Math.hypot(r.ellipse.centreX - black.centreX, r.ellipse.centreY - black.centreY) > 0.18 * rho) continue
    if (Math.abs(r.ellipse.semiMinor / r.ellipse.semiMajor - aspect) > 0.15) continue
    if (out.some((o) => Math.abs(meanRadius(o.ellipse) / radius - 1) < 0.025)) continue
    out.push(r)
  }
  return out.toSorted((x, y) => meanRadius(x.ellipse) - meanRadius(y.ellipse))
}

/** The `rings` that do not run into one of the other black areas of about the size of `black`: the bulls of a sheet, or sheets pinned side by side, lie apart, so such a ring is made up of their edges. */
const clearOf = (black: Ellipse, others: readonly Ellipse[], rings: readonly Ring[]): Ring[] => {
  const rho = meanRadius(black)
  const near = others
    .filter((o) => Math.abs(Math.log(meanRadius(o) / rho)) <= Math.log(SAME_SIZE))
    .map((o) => Math.hypot(o.centreX - black.centreX, o.centreY - black.centreY) - meanRadius(o))
    // `black` itself is among them
    .filter((gap) => gap > 0)
  return rings.filter((r) => near.every((gap) => meanRadius(r.ellipse) < gap))
}

/** A ring of a face record, radius in mm. */
type FaceRing = { radius: number; label: string }

/** The circles a face prints besides its black edge: the scoring rings and the inner ten. */
function faceRings(face: PrintedFace): FaceRing[] {
  const list: FaceRing[] = face.rings.map((r) => ({
    radius: r.diameter.value / 2,
    label: String(r.value),
  }))
  const inner = face.innerTen?.diameter.value
  if (inner !== undefined && !list.some((r) => Math.abs(r.radius - inner / 2) < 1e-6))
    list.push({ radius: inner / 2, label: 'X' })
  return list
    .filter((r) => Math.abs(r.radius - face.blackDiameter.value / 2) > 1e-6)
    .toSorted((a, b) => b.radius - a.radius)
}

/** Whether `a` and `b` have the same rings but for their size, as far as a photo shows them: only a known length tells them apart. */
export function samePattern(a: PrintedFace, b: PrintedFace): boolean {
  const ratios = (f: PrintedFace) =>
    faceRings(f)
      .map((r) => r.radius / (f.blackDiameter.value / 2))
      .filter((r) => r >= MIN_REACH)
  const [p, q] = [ratios(a), ratios(b)]
  return p.length === q.length && p.every((r, i) => Math.abs(r / nth(q, i) - 1) <= TOLERANCE)
}

const sameSize = (a: number, b: number) => Math.abs(a / b - 1) <= TOLERANCE

/** Whether every ring of `part` is one of `whole` at the same size, as of a centre sheet pasted on another target, whose outer rings then show beside it. One bull of a sheet of several looks like one too: ask `isPlaced` whether the photo shows more of them. */
export function isCentreOf(part: PrintedFace, whole: PrintedFace): boolean {
  const rings = faceRings(whole)
  return (
    !whole.bulls &&
    sameSize(part.blackDiameter.value, whole.blackDiameter.value) &&
    faceRings(part).every((r) => rings.some((w) => sameSize(r.radius, w.radius)))
  )
}

type FaceMatch<F extends PrintedFace = PrintedFace> = {
  face: F
  /** Higher is better; ties are faces whose rings the photo cannot tell apart. */
  score: number
  /** The rings found that match, with the ring they match. */
  matched: Array<{ ring: Ring; label: string; radius: number; error: number }>
}

/** The black edge fixes the scale; rings match within `TOLERANCE`, a known `scale` (image px per mm) drops other sizes, missing expected rings count a little against, `photoSearch: false` faces are skipped. */
export function matchFaces<F extends PrintedFace = PrintedFace>(
  black: Ellipse,
  rings: readonly Ring[],
  faces: readonly F[],
  { frame, scale }: { frame?: { width: number; height: number }; scale?: number | undefined } = {},
): FaceMatch<F>[] {
  const rho = meanRadius(black)
  const found = concentric(black, rings)
  const out: FaceMatch<F>[] = []
  for (const face of faces) {
    if (face.photoSearch === false || face.blackDiameter.value === 0) continue
    const s = rho / (face.blackDiameter.value / 2)
    if (scale && Math.abs(black.semiMajor / (face.blackDiameter.value / 2) / scale - 1) > SCALE_TOLERANCE) continue
    const list = faceRings(face)
    const matched = matchGreedily(pairCandidates(found, list, s), list)
    const expected = list.filter(
      (r) =>
        s * r.radius >= MIN_REACH * rho &&
        s * r.radius <= 2.9 * rho &&
        (!frame || shareInFrame(black, (s * r.radius) / rho, frame) >= 0.5),
    )
    const missing = expected.filter((r) => !matched.some((m) => m.radius === r.radius)).length
    out.push({ face, score: scoreMatch(matched, missing, found.length), matched })
  }
  return out.toSorted((a, b) => b.score - a.score)
}

/** Share of 24 points of the ellipse `e` grown `k` times about its center that lie in the frame. */
function shareInFrame(e: Ellipse, k: number, frame: { width: number; height: number }): number {
  const grown = { ...e, semiMajor: k * e.semiMajor, semiMinor: k * e.semiMinor }
  let inside = 0
  for (let i = 0; i < 24; i++) {
    const p = ellipsePoint(grown, (2 * Math.PI * i) / 24)
    if (p.x >= 0 && p.y >= 0 && p.x < frame.width && p.y < frame.height) inside++
  }
  return inside / 24
}

type RingPair = { ring: Ring; j: number; i: number; error: number }

/** Every pair of a ring found (`j`) and a face ring (`i`, scaled by `s` px per mm) within `TOLERANCE`, closest first. */
function pairCandidates(found: readonly Ring[], list: readonly FaceRing[], s: number): RingPair[] {
  return found
    .flatMap((ring, j) =>
      list.map((fr, i) => ({
        ring,
        j,
        i,
        error: Math.abs((s * fr.radius) / meanRadius(ring.ellipse) - 1),
      })),
    )
    .filter((p) => p.error <= TOLERANCE)
    .toSorted((a, b) => a.error - b.error)
}

/** The pairs taken closest first, each ring found and each face ring once. */
function matchGreedily(pairs: readonly RingPair[], list: readonly FaceRing[]): FaceMatch['matched'] {
  const [usedFace, usedFound] = [new Set<number>(), new Set<number>()]
  const matched: FaceMatch['matched'] = []
  for (const p of pairs) {
    if (usedFace.has(p.i) || usedFound.has(p.j)) continue
    usedFace.add(p.i)
    usedFound.add(p.j)
    const face = nth(list, p.i)
    matched.push({
      ring: p.ring,
      label: face.label,
      radius: face.radius,
      error: p.error,
    })
  }
  return matched
}

/** Less 0.3 per expected ring missing and 0.1 per found ring unmatched. */
function scoreMatch(matched: FaceMatch['matched'], missing: number, found: number): number {
  let score = 0
  for (const m of matched) score += (0.6 + 0.4 * m.ring.arc) * (1 - m.error / (2 * TOLERANCE))
  return score - 0.3 * missing - 0.1 * (found - matched.length)
}

/** The target face on a photo: photo px to face mm (x right, y up from its center), its radii in mm. */
export type FaceGeometry = {
  toFace: Matrix
  outer: number
  black: number
  /** Radii of the scoring rings, mm (the numerals stand between them). */
  rings?: readonly number[]
  /** The bulls on the photo of a sheet of several, mm from the face center; default that one. */
  bulls?: readonly Point[]
}

/** The face plane on the photo. */
export type FacePlane = {
  /** Face center, image px. */
  centre: Point
  /** Image px to face mm (x right, y up from the center), the perspective included. */
  toFace: Matrix
  /** Image px per mm of the face at its center. */
  pxPerMm: number
  /** Root mean square of the ellipses' radial misfit on the face plane, mm. */
  rms: number
  /** Radius of the outer ring (or of the black edge when no face is known), mm. */
  outer: number
  /** The corners of the square about the outer ring as image px, top left first (y up). */
  corners: [Point, Point, Point, Point]
  /** The outer ring and the black edge as closed polylines of image px. */
  outline: Point[]
  blackOutline: Point[]
  /** Ellipses that gave the plane. */
  ellipses: number
  /** One ellipse gave the plane: the center is the ellipse's, biased under tilt. */
  approximate: boolean
}

/** The plane of a printed face fitted to a photo, with that face; on a sheet with `bulls`, the bull it lies on where the other faces seen tell it, the plane then turned to the sheet's axes, and all bulls seen, that one first. */
export type FaceFit<F extends PrintedFace = PrintedFace> = FacePlane & {
  face: F
  bull?: number
  bullsSeen?: number[]
  /** How far the size the bulls' distances give is from that of the black, as a share. */
  bullsOff?: number
}

type Member = { ellipse: Ellipse; radius: number; arc: number }

/** A plane map (image px to unit circle) turned and mirrored so the face has x right and y up, scaled to mm. */
function oriented(toPlane: Matrix, radius: number, centre: Point): Matrix {
  const at = (p: Point) => applyMatrix(toPlane, p)
  const [c, ex, ey] = [at(centre), at({ x: centre.x + 1, y: centre.y }), at({ x: centre.x, y: centre.y + 1 })]
  const [jx, jy] = [
    { x: ex.x - c.x, y: ex.y - c.y },
    { x: ey.x - c.x, y: ey.y - c.y },
  ]
  // image y points down and the face's y up: a view that is not mirrored has a negative determinant
  const flip = jx.x * jy.y - jx.y * jy.x > 0 ? -1 : 1
  const phi = Math.atan2(jx.y * flip, jx.x)
  const [cs, sn] = [Math.cos(-phi), Math.sin(-phi)]
  const out = mul3(
    [radius, 0, 0, 0, radius, 0, 0, 0, 1],
    mul3([cs, -sn, 0, sn, cs, 0, 0, 0, 1], mul3([1, 0, 0, 0, flip, 0, 0, 0, 1], toPlane)),
  )
  const w = out[6] * centre.x + out[7] * centre.y + out[8]
  return mapMatrix(out, (v) => v / w)
}

/** The plane of `members` from a map to the unit circle of the first; undefined when it is singular. */
function planeOf(
  { toPlane, centre }: { toPlane: Matrix; centre: Point },
  members: Member[],
  { outer, black }: { outer: number; black: number },
  approximate: boolean,
): FacePlane | undefined {
  const toFace = oriented(toPlane, nth(members, 0).radius, centre)
  const inv = inv3(toFace)
  if (!inv) return undefined
  const toImg = (p: Point) => applyMatrix(inv, p)
  const centreImg = toImg({ x: 0, y: 0 })
  const [east, north] = [toImg({ x: 1, y: 0 }), toImg({ x: 0, y: 1 })]
  return {
    centre: centreImg,
    toFace,
    pxPerMm: Math.sqrt(
      Math.abs((east.x - centreImg.x) * (north.y - centreImg.y) - (east.y - centreImg.y) * (north.x - centreImg.x)),
    ),
    rms: planeMisfit(members, toFace),
    outer,
    ...planePolylines(inv, outer, black),
    ellipses: members.length,
    approximate,
  }
}

/** Root mean square of the radial misfit of 48 points of each ellipse on the face plane, mm. */
function planeMisfit(members: readonly Member[], toFace: Matrix): number {
  let [sum, count] = [0, 0]
  for (const m of members)
    for (let k = 0; k < 48; k++) {
      const q = applyMatrix(toFace, ellipsePoint(m.ellipse, (2 * Math.PI * k) / 48))
      sum += (Math.hypot(q.x, q.y) - m.radius) ** 2
      count++
    }
  return Math.sqrt(sum / count)
}

/** The square about the outer ring and the circles of radius `outer` and `black` (mm) on the photo through `toImage`. */
function planePolylines(
  toImage: Matrix,
  outer: number,
  black: number,
): Pick<FacePlane, 'corners' | 'outline' | 'blackOutline'> {
  const toImg = (p: Point) => applyMatrix(toImage, p)
  const circle = (r: number, n = 72) =>
    Array.from({ length: n }, (_, k) =>
      toImg({ x: r * Math.cos((2 * Math.PI * k) / n), y: r * Math.sin((2 * Math.PI * k) / n) }),
    )
  return {
    corners: [
      toImg({ x: -outer, y: outer }),
      toImg({ x: outer, y: outer }),
      toImg({ x: outer, y: -outer }),
      toImg({ x: -outer, y: -outer }),
    ],
    outline: circle(outer),
    blackOutline: circle(black),
  }
}

/** Radii in mm; the pair farthest apart in radius gives the pencil, whose ratio must match within 6 %; the others are checked on the plane; undefined without a usable pair. */
function planeFromEllipses(members: Member[], outer: number, black: number): FacePlane | undefined {
  let best: { a: Member; plane: NonNullable<ReturnType<typeof concentricPlane>> } | undefined
  let bestKey = 0
  for (const a of members)
    for (const b of members) {
      if (a.radius < b.radius * 1.3) continue
      const plane = concentricPlane(conicOf(a.ellipse), conicOf(b.ellipse))
      if (!plane || Math.abs(plane.ratio / (a.radius / b.radius) - 1) > 0.06) continue
      const key = Math.log(a.radius / b.radius) * Math.min(a.arc, b.arc)
      if (key > bestKey) [best, bestKey] = [{ a, plane }, key]
    }
  if (!best) return undefined
  // the pair's larger ellipse leads: its radius scales the plane
  const ordered = [best.a, ...members.filter((m) => m !== best?.a)]
  return planeOf(best.plane, ordered, { outer, black }, false)
}

/** Without perspective the center is biased under tilt (3.7 to 15.7 mm measured on tilted photos). */
function planeFromOne(e: Ellipse, radius: number, outer: number, black: number): FacePlane | undefined {
  const [c, s] = [Math.cos(e.angle), Math.sin(e.angle)]
  const toPlane: Matrix = [
    c / e.semiMajor,
    s / e.semiMajor,
    -(e.centreX * c + e.centreY * s) / e.semiMajor,
    -s / e.semiMinor,
    c / e.semiMinor,
    (e.centreX * s - e.centreY * c) / e.semiMinor,
    0,
    0,
    1,
  ]
  return planeOf(
    { toPlane, centre: { x: e.centreX, y: e.centreY } },
    [{ ellipse: e, radius, arc: 1 }],
    { outer, black },
    true,
  )
}

/** `blacks` the centers of every black area, image px; `least` the matched rings a fit needs. */
type Seen = { blacks: readonly Point[]; least: number }

/** The matched rings that a face needs about `black`, with `clear` one that is not weak. */
const leastRings = (black: Ellipse, { width, height }: RgbaImage, clear: boolean | undefined): number =>
  !clear && 2 * meanRadius(black) >= CLOSE_UP * Math.max(width, height) ? FEW_RINGS : MIN_RINGS

/** Undefined when the ellipses do not rectify to the face's circles (rms above 1.5 % of the black radius). */
function fitFace<F extends PrintedFace = PrintedFace>(
  black: Ellipse,
  match: FaceMatch<F>,
  { blacks, least }: Seen,
): FaceFit<F> | undefined {
  const face = match.face
  const blackRadius = face.blackDiameter.value / 2
  const outer = nth(face.rings, 0).diameter.value / 2
  let members: Member[] = [
    { ellipse: black, radius: blackRadius, arc: 1 },
    ...match.matched.map((m) => ({ ellipse: m.ring.ellipse, radius: m.radius, arc: m.ring.arc })),
  ]
  for (;;) {
    const plane = planeFromEllipses(members, outer, blackRadius)
    if (plane && plane.rms <= MAX_RMS * blackRadius) return placedOnSheet({ ...plane, face }, blacks)
    // the ring that rectifies worst is a false match (a numeral, a fit through a crossing): without it
    if (!plane || members.length <= least + 1) return undefined
    const worst = members
      .map((m, i) => ({ i, misfit: i ? misfitOf(m, plane.toFace) : -1 }))
      .reduce((a, b) => (b.misfit > a.misfit ? b : a), { i: 0, misfit: -1 }).i
    members = members.filter((_, i) => i !== worst)
  }
}

/** The fit on the bull of its sheet that `sheetOf` tells, its plane turned to the sheet and corrected by the other bulls seen; the fit as it is when none. */
function placedOnSheet<F extends PrintedFace>(fit: FaceFit<F>, blacks: readonly Point[]): FaceFit<F> {
  const sheet = sheetOf(fit.face, fit.toFace, blacks)
  const toSheet = sheet && inv3(sheet.toPlane)
  if (!toSheet) return fit
  const toFace = mul3(toSheet, fit.toFace)
  const inv = inv3(toFace)
  if (!inv) return fit
  const { scale } = linearAt0(sheet.toPlane)
  return {
    ...fit,
    toFace,
    centre: applyMatrix(inv, { x: 0, y: 0 }),
    pxPerMm: fit.pxPerMm * scale,
    ...planePolylines(inv, fit.outer, fit.face.blackDiameter.value / 2),
    bull: sheet.bull,
    bullsSeen: sheet.bullsSeen,
    bullsOff: Math.abs(scale - 1),
  }
}

const bullsOf = (face: PrintedFace): Point[] => face.bulls?.map((b) => ({ x: b.x.value, y: b.y.value })) ?? []

/** The centers of the bulls on the photo, mm from the one fitted; that one alone when the photo does not tell it. */
export function bullCentres({ face, bull, bullsSeen = [] }: FaceFit): Point[] {
  const bulls = bullsOf(face)
  const own = bull === undefined ? undefined : bulls[bull]
  if (!own) return [{ x: 0, y: 0 }]
  return between(bulls, bullsSeen).map((b) => ({ x: b.x - own.x, y: b.y - own.y }))
}

/** The outer ring and the black edge of every bull on the photo, image px. */
export function bullOutlines(fit: FaceFit): Point[][] {
  const inv = inv3(fit.toFace)
  if (!inv || fit.bull === undefined) return [fit.outline, fit.blackOutline]
  return bullCentres(fit).flatMap((c) => {
    const { outline, blackOutline } = planePolylines(
      mul3(inv, [1, 0, c.x, 0, 1, c.y, 0, 0, 1]),
      fit.outer,
      fit.face.blackDiameter.value / 2,
    )
    return [outline, blackOutline]
  })
}

/** The bull of the face at `toFace` (image px to face mm), the map from the sheet about that bull to the face plane, and every bull seen: the bull whose offsets to the others meet the most other black areas. Where several meet as many, as on a photo of some rows of a grid, the first of the record: a shot lies on its bull all the same. Undefined without two bulls, without another face seen, or when several meet fewer than `MIN_BULLS`, as on a sheet turned a quarter. */
function sheetOf(
  face: PrintedFace,
  toFace: Matrix,
  blacks: readonly Point[],
): { bull: number; toPlane: Matrix; bullsSeen: number[] } | undefined {
  const bulls = bullsOf(face)
  if (bulls.length < 2) return undefined
  const black = face.blackDiameter.value
  const seen = blacks.map((p) => applyMatrix(toFace, p)).filter((q) => Math.hypot(q.x, q.y) > BULL_REACH * black)
  const placed = bulls.flatMap((b, bull) => {
    const others = bulls
      .map((o, i): Offset => ({ bull: i, x: o.x - b.x, y: o.y - b.y }))
      .filter((o) => o.x || o.y)
      .toSorted((p, q) => Math.hypot(p.x, p.y) - Math.hypot(q.x, q.y))
    const found = bestPlacement(others, seen, black)
    return found ? [{ bull, toPlane: found.toPlane, bullsSeen: [bull, ...found.pairs.map(([o]) => o.bull)] }] : []
  })
  const most = Math.max(...placed.map((p) => p.bullsSeen.length))
  const top = placed.filter((p) => p.bullsSeen.length === most)
  return top.length > 1 && most < MIN_BULLS ? undefined : top[0]
}

/** The bulls in the box about the ones `seen`: one whose black area a hole or a crease breaks is on the photo too. */
function between(bulls: readonly Point[], seen: readonly number[]): Point[] {
  const at = seen.map((i) => nth(bulls, i))
  const inside = (axis: 'x' | 'y') => {
    const values = at.map((p) => p[axis])
    return (p: Point) => p[axis] >= Math.min(...values) && p[axis] <= Math.max(...values)
  }
  const [inX, inY] = [inside('x'), inside('y')]
  return bulls.filter((p) => inX(p) && inY(p))
}

/** Another bull of the sheet, mm from the one fitted. */
type Offset = Point & { bull: number }
type Pair = readonly [Offset, Point]
type Placement = { toPlane: Matrix; pairs: readonly Pair[]; misfit: number }

/** The turns to try, each once: a black area at the distance of an offset proposes the one that lays the offset on it. */
function turnsOf(offsets: readonly Offset[], seen: readonly Point[], black: number): number[] {
  const turns: number[] = []
  for (const q of seen)
    for (const o of offsets) {
      const d = Math.atan2(q.y, q.x) - Math.atan2(o.y, o.x)
      const turn = Math.atan2(Math.sin(d), Math.cos(d))
      if (Math.abs(turn) > MAX_TURN || Math.abs(Math.hypot(q.x, q.y) - Math.hypot(o.x, o.y)) > BULL_REACH * black)
        continue
      if (!turns.some((t) => Math.abs(t - turn) < SAME_TURN)) turns.push(turn)
    }
  return turns
}

/** The placement that lays the most `offsets` on black areas `seen`, the least misfit first on a tie. */
const bestPlacement = (offsets: readonly Offset[], seen: readonly Point[], black: number): Placement | undefined =>
  turnsOf(offsets, seen, black)
    .flatMap((turn) => placement(offsets, seen, turn, black) ?? [])
    .toSorted((a, b) => b.pairs.length - a.pairs.length || a.misfit - b.misfit)[0]

/** The offsets laid on the black areas from the nearest outward, starting at `turn`, the map fitted again with each one met; undefined when a black area met does not lie where the sheet has a bull, or past `MAX_TURN_PART` without all of its bulls. */
function placement(
  offsets: readonly Offset[],
  seen: readonly Point[],
  turn: number,
  black: number,
): Placement | undefined {
  const pairs: Pair[] = []
  let toPlane: Matrix | undefined = similarity(turn, 1)
  for (const o of offsets) {
    const t = applyMatrix(toPlane, o)
    const v = seen.reduce<Point | undefined>((n, w) => (!n || distance(w, t) < distance(n, t) ? w : n), undefined)
    if (!v || distance(v, t) >= BULL_REACH * black) continue
    pairs.push([o, v])
    toPlane = sheetMap(pairs, black / 2)
    if (!toPlane) return undefined
  }
  const map = toPlane
  if (pairs.length < offsets.length && Math.abs(linearAt0(map).turn) > MAX_TURN_PART) return undefined
  const misfit = Math.max(...pairs.map(([o, v]) => distance(applyMatrix(map, o), v)))
  return pairs.length && misfit <= BULL_FIT * black ? { toPlane: map, pairs, misfit } : undefined
}

/** The map of the sheet to the face plane by the `pairs`: a turn and scale, from `HOMOGRAPHY_PAIRS` on a homography, held by the black circle of the bull fitted; undefined past `MAX_TURN`, `MAX_RESCALE` or `MAX_SQUEEZE`, as a black area taken for a face. */
function sheetMap(pairs: readonly Pair[], radius: number): Matrix | undefined {
  const { turn, scale } = pairsTurn(pairs)
  const flat = similarity(turn, scale)
  let map: Matrix | undefined = flat
  if (pairs.length >= HOMOGRAPHY_PAIRS) {
    const edge = [
      { x: radius, y: 0 },
      { x: 0, y: radius },
      { x: -radius, y: 0 },
      { x: 0, y: -radius },
    ]
    map = leastSquaresHomography(
      [...pairs.map(([o]) => o), ...edge],
      [...pairs.map(([, v]) => v), ...edge.map((p) => applyMatrix(flat, p))],
    )
  }
  if (!map) return undefined
  const at0 = linearAt0(map)
  const fits =
    Math.abs(at0.turn) <= MAX_TURN && Math.abs(at0.scale - 1) <= MAX_RESCALE && at0.squeeze - 1 <= MAX_SQUEEZE
  return fits ? map : undefined
}

/** The turn (rad), scale and squeeze (longest over shortest) of a map about 0, 0. */
function linearAt0(m: Matrix): { turn: number; scale: number; squeeze: number } {
  const o = applyMatrix(m, { x: 0, y: 0 })
  const column = (p: Point) => {
    const q = applyMatrix(m, p)
    return { x: (q.x - o.x) * 1000, y: (q.y - o.y) * 1000 }
  }
  const [u, v] = [column({ x: 1e-3, y: 0 }), column({ x: 0, y: 1e-3 })]
  // the singular values of a 2 x 2 matrix are the sum and difference of these two lengths
  const [a, b] = [Math.hypot(u.x + v.y, u.y - v.x) / 2, Math.hypot(u.x - v.y, u.y + v.x) / 2]
  return {
    turn: Math.atan2(u.y - v.x, u.x + v.y),
    scale: Math.sqrt(Math.abs(u.x * v.y - u.y * v.x)),
    squeeze: a > b ? (a + b) / (a - b) : Number.POSITIVE_INFINITY,
  }
}

const similarity = (turn: number, scale: number): Matrix => {
  const [c, s] = [scale * Math.cos(turn), scale * Math.sin(turn)]
  return [c, -s, 0, s, c, 0, 0, 0, 1]
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

/** The turn and scale that lay the first points of the pairs on their second, least squares (2-D Procrustes). */
function pairsTurn(pairs: readonly (readonly [Point, Point])[]): { turn: number; scale: number } {
  let [cross, dot, norm] = [0, 0, 0]
  for (const [u, v] of pairs)
    [cross, dot, norm] = [cross + u.x * v.y - u.y * v.x, dot + u.x * v.x + u.y * v.y, norm + u.x * u.x + u.y * u.y]
  return { turn: Math.atan2(cross, dot), scale: Math.hypot(cross, dot) / norm }
}

/** Root mean square of how far the ellipse's points on the face plane are from the circle of its radius, mm. */
function misfitOf(m: Member, toFace: Matrix): number {
  let sum = 0
  for (let k = 0; k < 48; k++) {
    const p = ellipsePoint(m.ellipse, (2 * Math.PI * k) / 48)
    const q = applyMatrix(toFace, p)
    sum += (Math.hypot(q.x, q.y) - m.radius) ** 2
  }
  return Math.sqrt(sum / 48)
}

/** What a search of a photo for a printed face found: the black area, the rings and the candidate faces. */
export type FaceSearch<F extends PrintedFace = PrintedFace> = {
  /** The black area found, image px. */
  black?: Ellipse
  /** Only a part of its edge shows, so what is fitted to it is a guess. */
  hidden?: boolean | undefined
  /** The black edge and the ring lines found, image px: what the user sees when no face fits. */
  ellipses: Ellipse[]
  /** The rings found (without the black edge), for a fit of a face the user picks. */
  rings: Ring[]
  /** Centers of every black area found, image px: the other faces of a sheet. */
  blacks: Point[]
  /** The faces by score, best first. */
  ranked: Array<{
    id: string
    name: string
    score: number
    matched: number
    /** The share of first choices with this many rings matched that were right (`confidenceOf`). */
    confidence: number | undefined
  }>
  /** The fits of the best face and of the faces that fit as well (ratio twins), best first. */
  fits: FaceFit<F>[]
  /** Whatever their score, since a larger face loses points for outer rings off the photo; empty with a known scale. */
  alike: FaceFit<F>[]
  /** Applied without a question; fewer rings match equally spaced faces by coincidence often enough to ask. */
  sure: boolean
}

/** The share of right first choices with `matched` rings, undefined without counts. */
export function confidenceOf(
  matched: number,
  counts: Readonly<Record<number, { right: number; wrong: number }>> = FIRST_CHOICES,
): number | undefined {
  const c = counts[matched]
  return c && c.right + c.wrong > 0 ? c.right / (c.right + c.wrong) : undefined
}

/** The fits of the faces that match every ring the best face matches, smallest first; none with a known scale. */
function alikeOf<F extends PrintedFace = PrintedFace>(
  black: Ellipse,
  ranked: FaceMatch<F>[],
  { scale, ...seen }: { scale: number | undefined } & Seen,
): FaceFit<F>[] {
  const [top] = ranked
  if (scale || !top) return []
  return ranked
    .filter((m) => top.matched.every((t) => m.matched.some((x) => x.ring === t.ring)))
    .map((m) => fitFace(black, m, seen))
    .filter((f): f is FaceFit<F> => !!f)
    .toSorted((a, b) => a.outer - b.outer)
}

/** The median grey of `image` between the radii `from` and `to` (mm) about the center of the face at `toImage`; undefined off the photo. */
function greyBetween(image: RgbaImage, toImage: Matrix, from: number, to: number): number | undefined {
  const greys: number[] = []
  for (let i = 0; i < 240; i++) {
    const r = from + ((to - from) * ((i % 5) + 0.5)) / 5
    const a = (2 * Math.PI * i) / 240
    const p = applyMatrix(toImage, { x: r * Math.cos(a), y: r * Math.sin(a) })
    const [x, y] = [Math.round(p.x), Math.round(p.y)]
    if (x < 0 || y < 0 || x >= image.width || y >= image.height) continue
    const at = 4 * (y * image.width + x)
    greys.push(0.299 * nth(image.data, at) + 0.587 * nth(image.data, at + 1) + 0.114 * nth(image.data, at + 2))
  }
  return greys.toSorted((a, b) => a - b)[greys.length >> 1]
}

/** How the light centre that `face` prints in its black agrees with the photo, on the black area of `fit`: 1 when the photo shows it and dark around it, -1 when the centre is dark there, 0 when the photo does not tell or the face has none. */
export function lightCentre(image: RgbaImage, fit: FaceFit, face: PrintedFace = fit.face): number {
  const black = face.blackDiameter.value
  const light = Math.max(
    0,
    ...face.rings.map((r) => (r.fill === 'white' ? r.diameter.value : 0)).filter((d) => d < black),
  )
  const toImage = inv3(fit.toFace)
  if (light < MIN_REACH * black || !toImage) return 0
  const radius = fit.face.blackDiameter.value / 2
  const edge = (radius * light) / black
  // up to the next ring only: the light centre of another face with these rings may reach further
  const next = (radius / black) * Math.min(black, ...face.rings.map((r) => r.diameter.value).filter((d) => d > light))
  // the shots tear the middle first
  const centre = greyBetween(image, toImage, 0.5 * edge, 0.92 * edge)
  const dark = greyBetween(image, toImage, edge + 0.1 * (next - edge), next - 0.1 * (next - edge))
  const paper = greyBetween(image, toImage, 1.04 * radius, 1.2 * radius)
  if (centre === undefined || dark === undefined || paper === undefined || paper - dark < 30) return 0
  const share = (centre - dark) / (paper - dark)
  if (share >= LIGHT) return 1
  return share <= DARK ? -1 : 0
}

/** `ranked` without the faces whose light centre is dark on the photo, unless none is left. One of them that is only the centre of another face leaves its score to that one, which misses its outer rings on a centre sheet. A light centre on the photo rules no face out: sheets with the rings of another are printed with one. */
function possible<F extends PrintedFace>(
  image: RgbaImage,
  black: Ellipse,
  ranked: readonly FaceMatch<F>[],
  seen: Seen,
): FaceMatch<F>[] {
  const isDark = (m: FaceMatch<F>) => {
    const fit = m.matched.length >= seen.least ? fitFace(black, m, seen) : undefined
    return fit !== undefined && lightCentre(image, fit) < 0
  }
  const dark = ranked.filter(isDark)
  const rest = ranked.filter((m) => !dark.includes(m))
  if (dark.length === 0 || rest.length === 0) return [...ranked]
  const scoreOf = (m: FaceMatch<F>) =>
    Math.max(m.score, ...dark.filter((d) => isCentreOf(d.face, m.face)).map((d) => d.score))
  return rest.map((m) => ({ ...m, score: scoreOf(m) })).toSorted((a, b) => b.score - a.score)
}

/** The fits of the faces whose score ties with that of the `top` one, and of a sheet beyond doubt that explains all of its rings but one, as a small ring is often measured a little off. */
const fitsOf = <F extends PrintedFace>(
  image: RgbaImage,
  black: Ellipse,
  ranked: readonly FaceMatch<F>[],
  { top, ...seen }: { top: FaceMatch<F> } & Seen,
): FaceFit<F>[] =>
  ranked
    .filter((m) => m.matched.length >= seen.least)
    .flatMap((m) => {
      const tied = m.score >= top.score - TIE
      const near = !!m.face.bulls && m.matched.length >= top.matched.length - 1
      const fit = tied || near ? fitFace(black, m, seen) : undefined
      return fit && (tied || isSheet(fit)) ? [fit] : []
    })
    .toSorted((a, b) => lightCentre(image, b) - lightCentre(image, a))
    // a sheet whose other faces lie where its bulls do comes before a twin without bulls
    .toSorted((a, b) => Number(isPlaced(b)) - Number(isPlaced(a)))

/** Whether `fit` rests on too little to be more than a guess: a black area partly `hidden`, or alone, or with fewer than `MIN_RINGS` rings. */
export const isWeak = ({ hidden }: Pick<FaceSearch, 'hidden'>, fit: FacePlane): boolean =>
  // the black edge is one of the ellipses
  hidden === true || fit.ellipses <= MIN_RINGS

/** The fits of one black area: of the sheet its bulls tell, else of the faces that tie; undefined without one. */
function fittedOf<F extends PrintedFace>(
  image: RgbaImage,
  black: Ellipse,
  matches: readonly FaceMatch<F>[],
  { scale, ...seen }: { scale: number | undefined } & Seen,
): Pick<FaceSearch<F>, 'fits' | 'alike' | 'sure'> | undefined {
  const ranked = possible(image, black, matches, seen)
  const top = nth(ranked, 0)
  const tied = fitsOf(image, black, ranked, { top, ...seen })
  const sheets = sheetsOf(tied)
  if (sheets.length) return { fits: sheets, alike: sheets, sure: sheets.length === 1 }
  if (!tied.length) return undefined
  return {
    fits: tied,
    alike: alikeOf(black, ranked, { scale, ...seen }),
    sure: tied.length === 1 && isSure(top),
  }
}

/** The black areas of a photo and the ring lines around them. */
type Areas = { areas: (Ellipse & { hidden: boolean })[]; linesAt: (area: Ellipse) => ReturnType<typeof ringLines> }

/** By photo: one search asks for them up to four times, with other faces or another scale. */
const areasByPhoto = new WeakMap<RgbaImage, Areas>()

function areasOf(image: RgbaImage): Areas {
  const known = areasByPhoto.get(image)
  if (known) return known
  const s0 = Math.max(1, Math.ceil(Math.max(image.width, image.height) / COARSE))
  const coarse = grayGrid(image, s0)
  const lines = new Map<Ellipse, ReturnType<typeof ringLines>>()
  const found: Areas = {
    areas: blackAreas(coarse).map((a) => ({ ...toImageEllipse(coarse, a.ellipse), hidden: a.hidden })),
    linesAt: (area) => {
      const at = lines.get(area) ?? ringLines(image, area)
      lines.set(area, at)
      return at
    },
  }
  areasByPhoto.set(image, found)
  return found
}

/** The black areas of `image`, with `clear` those whose edge shows. */
function areasSeen(image: RgbaImage, clear: boolean | undefined): Areas {
  const { areas, linesAt } = areasOf(image)
  return { areas: clear ? areas.filter((a) => !a.hidden) : areas, linesAt }
}

/** The face search of `findFace` (`face-search.ts`) at one scale, or none. */
export function searchFaces<F extends PrintedFace = PrintedFace>(
  image: RgbaImage,
  faces: readonly F[],
  scale: number | undefined,
  clear?: boolean,
): FaceSearch<F> {
  const { areas, linesAt } = areasSeen(image, clear)
  const blacks = areas.map((e) => ({ x: e.centreX, y: e.centreY }))
  let result: FaceSearch<F> = {
    ellipses: [],
    rings: [],
    blacks,
    ranked: [],
    fits: [],
    alike: [],
    sure: false,
  }
  let bestScore = Number.NEGATIVE_INFINITY
  // the face is one of the two best black areas
  for (const cand of areas.slice(0, 2)) {
    const { black, rings: lines } = linesAt(cand)
    const rings = clearOf(black, areas, lines)
    const ranked = matchFaces(black, rings, faces, { frame: image, scale })
    const search = unfitted({ black, hidden: cand.hidden }, rings, blacks, ranked)
    if (!result.black) result = search
    const least = leastRings(black, image, clear)
    const top = ranked[0]
    if (!top || top.matched.length < least) {
      // a ringed target that no face matches: another black area (its bull) is no better
      if (search.ellipses.length > MIN_RINGS) break
      continue
    }
    const fitted = top.score > bestScore && fittedOf(image, black, ranked, { scale, blacks, least })
    if (!fitted) continue
    const sure = fitted.sure && fitted.fits.every((f) => !isWeak(search, f))
    ;[result, bestScore] = [{ ...search, ...fitted, sure }, top.score]
    if (top.score >= SURE) break
  }
  return result
}

/** Whether the bulls tell where the sheet lies, and the photo shows black areas where the sheet has the others: at most `MAX_MISSING` of those between the ones seen lack one. Outside them the sheet may be cut or covered. */
export function isPlaced({ face, bull, bullsSeen = [] }: FaceFit): boolean {
  if (bull === undefined) return false
  return bullsSeen.length >= (1 - MAX_MISSING) * between(bullsOf(face), bullsSeen).length
}

/** Whether the photo shows the face's sheet beyond doubt, by where its bulls lie. shortcut: one-bull sheets with the same rings, pinned in a block at just the spacing of its bulls, pass too; no paper size of the catalogue allows that, upgrade with the paper edges between them. */
export function isSheet(fit: FaceFit): boolean {
  return (fit.bullsSeen?.length ?? 0) >= SURE_BULLS && isPlaced(fit)
}

/** The sheets among `fits`, those with the most bulls on the photo and of these the ones whose bulls lie as far apart as their black tells: they rule out the faces of one bull with the same rings. */
function sheetsOf<F extends PrintedFace>(fits: readonly FaceFit<F>[]): FaceFit<F>[] {
  const seen = (f: FaceFit) => f.bullsSeen?.length ?? 0
  const sheets = fits.filter(isSheet)
  const most = Math.max(...sheets.map(seen))
  const full = sheets.filter((f) => seen(f) === most)
  const off = (f: FaceFit) => f.bullsOff ?? 0
  const least = Math.min(...full.map(off))
  return full.filter((f) => off(f) < least + SAME_SPACING)
}

/** The search of one black area before any face is fitted: the faces ranked, no fit. */
function unfitted<F extends PrintedFace = PrintedFace>(
  { black, hidden }: { black: Ellipse; hidden: boolean },
  rings: Ring[],
  blacks: Point[],
  ranked: readonly FaceMatch<F>[],
): FaceSearch<F> {
  return {
    black,
    hidden,
    ellipses: [black, ...concentric(black, rings).map((r) => r.ellipse)],
    rings,
    blacks,
    ranked: ranked.map((m) => ({
      id: m.face.id,
      name: m.face.name,
      score: m.score,
      matched: m.matched.length,
      confidence: confidenceOf(m.matched.length),
    })),
    fits: [],
    alike: [],
    sure: false,
  }
}

/** Whether the best match is applied without a question when its face is the only one of the `fits`. */
const isSure = (top: FaceMatch): boolean => top.matched.length >= SURE_RINGS && top.score >= SURE_SCORE

/** With `FEW_RINGS` matched rings the pencil gives the plane, else the edge of a round black alone (approximate). None for a face without a black. */
export function fitPicked<F extends PrintedFace = PrintedFace>(search: FaceSearch<F>, face: F): FaceFit<F> | undefined {
  if (!search.black || face.blackDiameter.value === 0) return undefined
  const match = nth(matchFaces(search.black, search.rings, [face]), 0)
  const seen = { blacks: search.blacks, least: FEW_RINGS }
  const full = match.matched.length >= FEW_RINGS ? fitFace(search.black, match, seen) : undefined
  if (full) return full
  // a square black is found as an ellipse of another size
  if (face.blackShape === 'square') return undefined
  const blackRadius = face.blackDiameter.value / 2
  const plane = planeFromOne(search.black, blackRadius, nth(face.rings, 0).diameter.value / 2, blackRadius)
  return plane && placedOnSheet({ ...plane, face }, search.blacks)
}

/** Whether only its round black area can place the face on any photo: it has too few round rings beside that edge. */
export const hasOnlyBlack = (face: PrintedFace): boolean =>
  !face.blackHeight &&
  faceRings({ ...face, rings: face.rings.filter((r) => (r.shape ?? 'circle') === 'circle') }).length < MIN_RINGS

/** The plane of the black edge alone when the user types its diameter (mm). */
export function fitDiameter(search: FaceSearch, diameter: number): FacePlane | undefined {
  if (!search.black || !(diameter > 0)) return undefined
  return planeFromOne(search.black, diameter / 2, diameter / 2, diameter / 2)
}

/** The same search on the photo: `k` work px per photo px, the work crop starting at (x0, y0) of the photo. */
export function onPhoto<F extends PrintedFace = PrintedFace>(
  search: FaceSearch<F>,
  k: number,
  x0: number,
  y0: number,
): FaceSearch<F> {
  const p = (q: Point): Point => ({ x: q.x / k + x0, y: q.y / k + y0 })
  const e = (el: Ellipse): Ellipse => {
    const c = p({ x: el.centreX, y: el.centreY })
    return {
      centreX: c.x,
      centreY: c.y,
      semiMajor: el.semiMajor / k,
      semiMinor: el.semiMinor / k,
      angle: el.angle,
    }
  }
  // photo to work: x' = k (x - x0)
  const toWork: Matrix = [k, 0, -k * x0, 0, k, -k * y0, 0, 0, 1]
  const fit = (f: FaceFit<F>): FaceFit<F> => ({
    ...f,
    centre: p(f.centre),
    toFace: mul3(f.toFace, toWork),
    pxPerMm: f.pxPerMm / k,
    corners: [p(f.corners[0]), p(f.corners[1]), p(f.corners[2]), p(f.corners[3])],
    outline: f.outline.map(p),
    blackOutline: f.blackOutline.map(p),
  })
  return {
    ...(search.black && { black: e(search.black) }),
    hidden: search.hidden,
    ellipses: search.ellipses.map(e),
    rings: search.rings.map((r) => ({ ...r, ellipse: e(r.ellipse) })),
    blacks: search.blacks.map(p),
    ranked: search.ranked,
    sure: search.sure,
    fits: search.fits.map(fit),
    alike: search.alike.map(fit),
  }
}

/** The outer ring grown by half the hole diameter `hole` (mm), since a hole touching it still scores; on a sheet of several bulls the hull of them all, and every point is read about its nearest bull. */
export function faceLabel(g: FaceGeometry, hole: number): FaceLabel {
  const inv = inv3(g.toFace) ?? [1, 0, 0, 0, 1, 0, 0, 0, 1]
  const R = g.outer + hole / 2
  const bulls = g.bulls ?? [{ x: 0, y: 0 }]
  const outlines = bulls.flatMap((c) => planePolylines(mul3(inv, [1, 0, c.x, 0, 1, c.y, 0, 0, 1]), R, g.black).outline)
  const outline = bulls.length > 1 ? convexHull(outlines) : outlines
  const radii = (g.rings ?? []).toSorted((a, b) => a - b)
  const mm = (p: Point) => {
    const q = applyMatrix(g.toFace, p)
    const c = bulls.reduce((a, b) => (distance(b, q) < distance(a, q) ? b : a))
    return { x: q.x - c.x, y: q.y - c.y }
  }
  /** The point in face mm with the axes turned by `roll` (rad). */
  const turned = (p: Point, roll: number) => {
    const f = mm(p)
    const [c, s] = [Math.cos(roll), Math.sin(roll)]
    return { x: c * f.x + s * f.y, y: c * f.y - s * f.x }
  }
  return {
    outline,
    black: (p) => {
      const q = mm(p)
      return Math.hypot(q.x, q.y) <= g.black
    },
    ...(radii.length > 1 && {
      numeral: (p, roll = 0) => {
        const q = turned(p, roll)
        const r = Math.hypot(q.x, q.y)
        const next = radii.findIndex((v) => v > r)
        const [lo, hi] = [radii[next - 1], radii[next]]
        if (next < 1 || lo === undefined || hi === undefined) return false
        const gap = hi - lo
        return (
          Math.min(Math.abs(q.x), Math.abs(q.y)) <= Math.min(NUMERAL_WIDTH, 0.3 * gap) &&
          Math.min(r - lo, hi - r) >= 0.2 * gap
        )
      },
    }),
    quarter: (p, roll = 0) => {
      const q = turned(p, roll)
      return (
        Math.abs(Math.hypot(q.x, q.y) - g.black) <= QUARTER_REACH * hole &&
        Math.min(Math.abs(q.x), Math.abs(q.y)) <= QUARTER_WIDTH * hole
      )
    },
    polar: (p) => {
      const q = mm(p)
      return { radius: Math.hypot(q.x, q.y), angle: Math.atan2(q.y, q.x) }
    },
  }
}
