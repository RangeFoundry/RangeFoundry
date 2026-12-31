/** The app's path from a photo to shots: the target and its scale, then the holes on it in target coordinates. */
import {
  applyMatrix,
  type Ellipse,
  type FaceLength,
  inv3,
  type Matrix,
  mul3,
  type Point,
} from '@rangefoundry/shot-groups'
import { withCentreLook } from './centre-look.ts'
import { MAYBE_BELOW, UNSURE } from './confidence-tier.ts'
import { findFace } from './face-search.ts'
import { type FaceLabel, type FlaggedRegion, type HoleProposal, HoleSizeError, searchArea } from './hole-detection.ts'
import { clearlyWorks, type HoleSize, holeSizeOf, holeSizeOn, isAnother, isNear, named } from './hole-size.ts'
import type { RgbaImage } from './image.ts'
import { holeDetector, type InferencePort, type ProposalRequest, type Proposals } from './inference-port.ts'
import { learnedDetector, type RunModel, UntrainedScaleError } from './learned-detector.ts'
import { type Off, onTarget } from './mark-place.ts'
import { missedHoles } from './missed-holes.ts'
import type { ModelManifest } from './model-manifest.ts'
import { onPrintedCentre } from './printed-centre.ts'
import { rectangle } from './raster-ops.ts'
import { findReferenceObject } from './reference-objects.ts'
import type { ReferenceCartridge, ReferenceObjectFit } from './reference-types.ts'
import { withSecondLook } from './second-look.ts'
import {
  bullCentres,
  type FaceFit,
  type FaceSearch,
  faceLabel,
  fitPicked,
  hasOnlyBlack,
  isCentreOf,
  isPlaced,
  isSheet,
  isWeak,
  lightCentre,
  type PrintedFace,
  SCALE_TOLERANCE,
  samePattern,
  TIE,
} from './target-face.ts'
import { paperEdge, paperOutline, paperRectangle } from './target-paper.ts'
import {
  type BestTarget,
  bestTarget,
  checkedObject,
  fallbackHole,
  searchFaceAndObject,
  sizeByHoles,
} from './target-source.ts'

/** The faces and cartridges to look for; `holeDiameter` (m, the bullet's) tells faces of the same ring ratios apart and sizes holes on a sheet without a face; default `fallbackHole`. `prefer` holds face ids, the likeliest first: they order a guess among faces of the same ring pattern and never make one certain. `common` holds face ids, the most widely shot first: of a face and a larger one of which it is the centre, a photo of a centre sheet tells no difference. The alternatives come in the order of both, as far as a light centre on the photo leaves it open. */
export type DetectTargetOptions<F extends PrintedFace> = {
  faces: readonly F[]
  cartridges?: readonly ReferenceCartridge[] | undefined
  holeDiameter?: number | undefined
  prefer?: readonly string[] | undefined
  common?: readonly string[] | undefined
}

// Every px this module takes or gives counts from the photo's top left edge, as a tap does: the first px is centred on 0.5.
// The detectors count from the centres of the px (the first on 0).

/** Detector px to edge px. */
const TO_EDGE: Matrix = [1, 0, 0.5, 0, 1, 0.5, 0, 0, 1]
const TO_CENTRE: Matrix = [1, 0, -0.5, 0, 1, -0.5, 0, 0, 1]
const edge = (p: Point): Point => ({ x: p.x + 0.5, y: p.y + 0.5 })

function edgeFit<F extends PrintedFace>(fit: FaceFit<F>): FaceFit<F> {
  const [a, b, c, d] = fit.corners
  return {
    ...fit,
    centre: edge(fit.centre),
    toFace: mul3(fit.toFace, TO_CENTRE),
    corners: [edge(a), edge(b), edge(c), edge(d)],
    outline: fit.outline.map(edge),
    blackOutline: fit.blackOutline.map(edge),
  }
}

/** The scale of a photo, found or set by hand: all `detectHoles` needs to place the holes. */
export type TargetScale<F extends PrintedFace = PrintedFace> = {
  /** Image px to target m: x right, y up. */
  toTarget: Matrix
  /** Image px per m of the target at its centre. */
  pxPerM: number
  /** The fitted face, else the face whose sheet the paper is taken for. */
  face?: F | undefined
  fit?: FaceFit<F> | undefined
  /** The fit of the face rests on too little to be more than a guess: fewer than three rings, or a black area of which only a part of the edge shows. */
  weak?: true | undefined
  /** Only a part of the edge of the black area shows. */
  hidden?: true | undefined
  /** The scale to look for the holes by, where that of a weak face could be far off: `detectHoles` still gives them on the face. */
  holesBy?: TargetScale<F> | undefined
  /** Other faces the photo may show: their rings fit about as well at another size, or explain more of the rings seen. */
  alternatives?: F[] | undefined
  /** The black area the search found, as `photoQuality` takes it; absent when it found none. */
  black?: Ellipse | undefined
}

/**
 * The target on a photo. `toTarget` counts from the centre of the face (of its sheet, where the fit tells the bull), else of the paper.
 * `source` says what set the scale: one sure face fit (`detected`) or the best of several (`guessed`), a reference object
 * (`object`, `object-guessed`), the paper as the face's sheet or A4 (`paper`), or the holes on a paper without an edge (`holes`).
 */
export type DetectedTarget<F extends PrintedFace = PrintedFace> = TargetScale<F> & {
  source: BestTarget<F>['source']
  referenceObject?: ReferenceObjectFit | undefined
  /** The paper's outline in image px, and whether the photo shows its edge. */
  paper: Point[]
  paperEdge: boolean
}

/** A proposed shot: target m, `confidence` 0..1; `sure` at or above the sure tier where the mark lies on the target (`onTarget`). `clearMiss`: left out, but as clear as a shot that missed the rings. */
export type Mark = { x: number; y: number; diameter: number; confidence: number; sure: boolean; clearMiss?: true }

/** An area of touching holes the detector cannot count: its corners in target m and about how many holes it holds. */
export type UnresolvedRegion = { outline: Point[]; holes: number }

/**
 * The marks most confident first, the unresolved regions and which detector answered. `size`: the bullet (m) the holes
 * look like when it is another one than stated, or none was, then the size of the holes themselves where no common bullet leaves such, `sizeClear` when they do so clearly enough to tell the user. `target`:
 * the scale of the one of the target's `alternatives` that the size of the holes speaks for; the marks then count from
 * it. `missed`: where the model most likely missed a hole, the likeliest first and none sure, for a caller that knows how
 * many shots were fired; about 6 in 10 are holes. `beside`: what is left out of both, as it lies past the edge of the
 * paper, or off the rings and away from the group, as handwriting or a miss does; none is sure.
 */
export type DetectedHoles<F extends PrintedFace = PrintedFace> = {
  marks: Mark[]
  missed: Mark[]
  beside: { marks: Mark[]; missed: Mark[] }
  unresolved: UnresolvedRegion[]
  detector: 'learned' | 'classical'
  size?: number | undefined
  sizeClear?: boolean | undefined
  target?: TargetScale<F> | undefined
}

/** The hole model and what runs it, `holeNet` or a runtime of the caller, who loads both: the package runs no I/O. `atCentre` is a second model, asked at the centre of a fitted face of one bull where this one sees no hole, and on the whole photo without a fitted face, on a sheet of several bulls, and where this one is sure of no hole or cannot see holes of the size. */
export type HoleModel = { manifest: ModelManifest; run: RunModel; atCentre?: HoleModel | undefined }

/** `holeDiameter` m, the bullet's, only when it is known: the model measures the holes on the photo, and the bullet names them. With `exact` it is the size of the holes on this very photo, and nothing is measured. With `model` the learned detector runs, else (or when the holes are too small for it) the classical one. */
export type DetectHolesOptions = {
  holeDiameter?: number | undefined
  exact?: boolean | undefined
  model?: HoleModel | undefined
  onProgress?: ((done: number) => void) | undefined
}

/** Image px to m, y up, about `centre` at `pxPerMm`. */
const flat = (centre: Point, pxPerMm: number): Matrix => {
  const s = 1 / (1000 * pxPerMm)
  return [s, 0, -s * centre.x, 0, -s, s * centre.y, 0, 0, 1]
}

/** Moves target m by `at`, mm. */
const shift = (at: { x?: FaceLength | undefined; y?: FaceLength | undefined } | undefined): Matrix => [
  1,
  0,
  (at?.x?.value ?? 0) / 1000,
  0,
  1,
  (at?.y?.value ?? 0) / 1000,
  0,
  0,
  1,
]

/** Image px to target m from the centre of the face; from the sheet centre where the fit tells its bull. */
function toTargetOf({ face, bull, toFace }: FaceFit): Matrix {
  const at = bull === undefined ? undefined : face.bulls?.[bull]
  return mul3(shift(at), mul3([1e-3, 0, 0, 0, 1e-3, 0, 0, 0, 1], toFace))
}

/** The target on `image`; with `clear` no face that is weak. */
async function targetOn<F extends PrintedFace>(
  image: RgbaImage,
  { faces, cartridges, holeDiameter, prefer, common }: DetectTargetOptions<F>,
  clear: boolean,
): Promise<DetectedTarget<F>> {
  const holeSize = holeDiameter ?? fallbackHole
  const paper = paperOutline(image)
  const shows = paperEdge(paper, image.width, image.height)
  const { found, foundObject } = searchFaceAndObject(image, paper, {
    faces,
    cartridges,
    holeMm: holeSize * 1000,
    clear,
  })
  let best = bestTarget(found, paper, foundObject, { calibrated: false, faces, paperEdge: shows })
  if (best?.source === 'paper' && !shows) {
    const propose = async (pxPerMm: number) =>
      (await holeDetector.propose({ image, pxPerM: 1000 * pxPerMm, expectedHoleDiameter: holeSize, auto: true }))
        .proposals
    const scale = { pxPerMm: best.long / best.longMm, bulletMm: holeSize * 1000 }
    // holes too small to search for leave the paper's scale
    best = (await sizeByHoles(found, paper, scale, propose).catch(noneIfTooSmall)) ?? best
  }
  // unreachable: an uncalibrated sheet always gets the paper at least
  if (!best) throw new Error('No target: the paper search returned nothing')
  const target = {
    ...targetOf(best, found, paper),
    ...judged(image, best, found, { faces, object: foundObject }),
    black: found.black,
    paper,
    paperEdge: shows,
  }
  const likelier =
    'fit' in best && preferred(image, best.fit, found, { alternatives: target.alternatives ?? [], prefer, common })
  if (!likelier) return likeliestFirst(image, target, { prefer, common })
  const guess = {
    ...target,
    ...targetOf({ source: 'guessed', fit: likelier.fit }, found, paper),
    alternatives: likelier.alternatives,
  }
  return likeliestFirst(image, guess, { prefer, common })
}

/** `scale`, one of a weak face with the scale to look for the holes by: what the photo shows without that face. */
export async function withHoleScale<F extends PrintedFace, S extends TargetScale<F>>(
  image: RgbaImage,
  scale: S,
  options: DetectTargetOptions<F>,
): Promise<S> {
  if (!scale.weak || scale.holesBy || (!scale.hidden && scale.fit && isOnlyBlack(scale.fit))) return scale
  return { ...scale, holesBy: await targetOn(image, options, true) }
}

/**
 * Finds the target on `image` (RGBA; best at most `FACE_LONG` px on its longer side): the face search, else the reference
 * object, else the paper; without a paper edge the classical detector's holes size the sheet. Rejects with the detector's
 * `RangeError` for an invalid image.
 */
export const detectTarget = async <F extends PrintedFace>(
  image: RgbaImage,
  options: DetectTargetOptions<F>,
): Promise<DetectedTarget<F>> => withHoleScale(image, await targetOn(image, options, false), options)

type Likely = Pick<DetectTargetOptions<PrintedFace>, 'prefer' | 'common'>

/** `target` with its alternatives: those with the light centre the photo shows first and those whose light centre is dark there last, then in the order of `prefer` and in that of `common`: the size of the holes takes the first face of a size. */
function likeliestFirst<F extends PrintedFace>(
  image: RgbaImage,
  target: DetectedTarget<F>,
  { prefer = [], common = [] }: Likely,
): DetectedTarget<F> {
  const { fit, alternatives } = target
  if (!fit || !alternatives) return target
  const ids = [...prefer, ...common]
  const place = ({ id }: F) => (ids.includes(id) ? ids.indexOf(id) : ids.length)
  const light = new Map(alternatives.map((f) => [f.id, lightCentre(image, fit, f)]))
  const lightOf = ({ id }: F) => light.get(id) ?? 0
  return {
    ...target,
    alternatives: alternatives.toSorted((a, b) => lightOf(b) - lightOf(a) || place(a) - place(b)),
  }
}

/** The first of `prefer` among the `twins` of the face of `fit` and those of the `candidates` of which it is only the centre, else the first of `common` among it and the latter: a centre sheet has no rings beyond those of the smaller face. */
function likeliest<F extends PrintedFace>(
  fit: FaceFit<F>,
  twins: readonly F[],
  candidates: readonly F[],
  { prefer = [], common = [] }: Likely,
): F | undefined {
  const wholes = candidates.filter((f) => isWhole(f, fit))
  const first = (ids: readonly string[], of: readonly F[]) => ids.flatMap((id) => of.filter((f) => f.id === id))[0]
  return first(prefer, [...twins, ...wholes]) ?? first(wholes.length ? common : [], [fit.face, ...wholes])
}

/** The fit of the `likeliest` of the guess `fit` and its `alternatives`, with the other faces; undefined when that is `fit` itself, or none. A face kept out of the automatic search stays an alternative. */
function preferred<F extends PrintedFace>(
  image: RgbaImage,
  fit: FaceFit<F>,
  { fits, alike }: FaceSearch<F>,
  { alternatives, ...ids }: { alternatives: readonly F[] } & Likely,
): { fit: FaceFit<F>; alternatives: F[] } | undefined {
  // one fit out of several alike was picked by the size of the holes, which outweighs a preference
  const sized = fits.length === 1 && alike.length > 1
  const near = (f: F) => Math.abs(fit.face.blackDiameter.value / f.blackDiameter.value - 1) <= SCALE_TOLERANCE
  const candidates = [fit.face, ...alternatives]
  // no preference outweighs the light centre the photo shows, or lacks
  const shown = candidates.filter((f) => lightCentre(image, fit, f) >= lightCentre(image, fit))
  const twins = shown.filter((f) => f.photoSearch !== false && samePattern(f, fit.face) && (!sized || near(f)))
  const face = likeliest(fit, twins, shown, ids)
  if (!face || face.id === fit.face.id) return undefined
  const found = fitPicked(findFace(image, [face]), face)
  if (!found || found.approximate) return undefined
  return { fit: found, alternatives: candidates.filter((f) => f.id !== face.id) }
}

/** Whether `face` is a searched face of which that of `centre` has only the inner rings, and the photo shows no more bulls of its sheet. */
const isWhole = (face: PrintedFace, centre: FaceFit): boolean =>
  face.photoSearch !== false && face.id !== centre.face.id && !isPlaced(centre) && isCentreOf(centre.face, face)

/**
 * The faces of `search` that would set another scale than `fit`: more than 5 percent apart in size.
 * Of two sheets of several bulls also a nearer one, as its bulls lie elsewhere.
 */
function twinsOf<F extends PrintedFace>(fit: FaceFit<F>, { fits, alike }: FaceSearch<F>): F[] | undefined {
  const others = [...fits, ...alike].filter(
    (f) =>
      f.face.id !== fit.face.id &&
      (Math.abs(f.pxPerMm / fit.pxPerMm - 1) > 0.05 || (!!f.face.bulls && !!fit.face.bulls)),
  )
  const faces = new Map(others.map((f) => [f.face.id, f.face]))
  return faces.size ? [...faces.values()] : undefined
}

/**
 * The faces the photo may show instead of `fit`'s: those of its `search` and of all `faces`, also the ones kept out of the
 * automatic search, that would set another scale or explain more rings. With `sameSize`, where there are any, also those that
 * fit as well at the same size, and the searched ones with only the inner rings of the face, or of which the face has only those: they score other rings.
 */
function alternativesOf<F extends PrintedFace>(
  image: RgbaImage,
  fit: FaceFit<F>,
  search: FaceSearch<F>,
  { faces, known, sameSize }: { faces: readonly F[]; known?: number | undefined; sameSize?: boolean },
): F[] | undefined {
  // a sure coin or card rules the other sizes out, unless the fit itself disagrees with it
  const scale = known && Math.abs(fit.pxPerMm / known - 1) <= SCALE_TOLERANCE ? known : undefined
  const all = findFace(
    image,
    faces.map((f) => ({ ...f, photoSearch: true })),
    scale,
  )
  // of the same size, one that explains more of the rings seen may score differently
  const matched = (id: string) => all.ranked.find((r) => r.id === id)?.matched ?? 0
  const richer = all.fits.map((f) => f.face).filter((f) => matched(f.id) > matched(fit.face.id))
  const ids = new Set([...(twinsOf(fit, search) ?? []), ...(twinsOf(fit, all) ?? []), ...richer].map((f) => f.id))
  const wholes = sameSize ? faces.filter((f) => isWhole(f, fit) && lightCentre(image, fit, f) >= 0) : []
  if (ids.size === 0 && wholes.length === 0) return undefined
  if (!sameSize) return faces.filter((f) => ids.has(f.id))
  const tied = all.fits.map((f) => f.face.id)
  const isCentre = (f: F) => f.photoSearch !== false && isCentreOf(f, fit.face)
  return faces.filter(
    (f) => f.id !== fit.face.id && (ids.has(f.id) || tied.includes(f.id) || isCentre(f) || wholes.includes(f)),
  )
}

/** The source of `best`: a face fit is certain only when no face of the whole catalogue could be what the photo shows. */
function judged<F extends PrintedFace>(
  image: RgbaImage,
  best: BestTarget<F>,
  search: FaceSearch<F>,
  { faces, object }: { faces: readonly F[]; object: ReferenceObjectFit | undefined },
) {
  const known = object?.sure ? object.pxPerMm : undefined
  const alternatives =
    'fit' in best ? alternativesOf(image, best.fit, search, { faces, known, sameSize: true }) : undefined
  if (!alternatives) return { source: best.source }
  return { source: best.source === 'detected' ? ('guessed' as const) : best.source, alternatives }
}

const weakBy = (search: FaceSearch, fit: FaceFit): Pick<TargetScale, 'weak' | 'hidden'> => ({
  weak: isWeak(search, fit) || undefined,
  hidden: search.hidden || undefined,
})

function noneIfTooSmall(error: unknown): undefined {
  if (!(error instanceof HoleSizeError)) throw error
}

function targetOf<F extends PrintedFace>(best: BestTarget<F>, search: FaceSearch<F>, paper: readonly Point[]) {
  if ('fit' in best) {
    const fit = edgeFit(best.fit)
    return { toTarget: toTargetOf(fit), pxPerM: 1000 * fit.pxPerMm, face: fit.face, fit, ...weakBy(search, fit) }
  }
  if ('object' in best) {
    const { pxPerMm } = best.object
    return {
      toTarget: flat(paperRectangle(paper).centre, pxPerMm),
      pxPerM: 1000 * pxPerMm,
      referenceObject: best.object,
    }
  }
  const pxPerMm = best.long / best.longMm
  const face = 'sheet' in best ? best.sheet : undefined
  return {
    toTarget: mul3(shift(face?.paper), flat(best.centre, pxPerMm)),
    pxPerM: 1000 * pxPerMm,
    face,
  }
}

/** Whether another face of `search` than that of `found` fits clearly better: `weakly` when it is weak itself. By its rings alone: where black areas lie, which may be sheets pinned side by side, speaks for the user's pick, never against it. */
function outdoneIn(search: FaceSearch, found: FaceFit): 'clearly' | 'weakly' | undefined {
  const scoreOf = (id?: string) => search.ranked.find((r) => r.id === id)?.score ?? 0
  const lead = scoreOf(search.ranked[0]?.id) - scoreOf(found.face.id)
  if (!search.fits.length || isSheet(found) || lead <= TIE) return undefined
  return search.fits.every((f) => isWeak(search, f)) ? 'weakly' : 'clearly'
}

/** The scale of `face` with its `alternatives`, and whether one of the `others` outdoes it. */
function fitOf<F extends PrintedFace>(
  image: RgbaImage,
  face: F,
  others: readonly F[] | undefined,
): { scale: TargetScale<F> & { fit: FaceFit<F> }; outdone: 'clearly' | 'weakly' | undefined } | undefined {
  // a pick overrules `photoSearch: false`, which only keeps a face out of the automatic search
  const picked = { ...face, photoSearch: true }
  const search = others && findFace(image, [picked, ...others.filter((f) => f.id !== face.id)])
  const own = findFace(image, [picked])
  const found = fitPicked(own, picked)
  if (!found) return undefined
  // judged by the picked face's own fit: it can stand where no face of the search does, and yet another one be shown
  const alternatives = search && others && alternativesOf(image, found, search, { faces: others })
  const fit = edgeFit({ ...found, face })
  const scale = {
    toTarget: toTargetOf(fit),
    pxPerM: 1000 * fit.pxPerMm,
    face,
    fit,
    black: own.black,
    ...weakBy(own, found),
    ...(alternatives && { alternatives }),
  }
  return { scale, outdone: search && outdoneIn(search, found) }
}

/**
 * The scale of a face the user picked, from its rings or its black area alone (`fit.approximate`); undefined when the photo
 * shows no black area, or a square one without its rings, and, with `others`, when one of them fits the photo clearly
 * better than `face`. Those that fit about as well at another size, also faces kept out of the automatic search, are its
 * `alternatives`: the caller then treats the scale as guessed.
 */
export function pickedScale<F extends PrintedFace>(
  image: RgbaImage,
  face: F,
  others?: readonly F[],
): TargetScale<F> | undefined {
  const found = fitOf(image, face, others)
  return found?.outdone ? undefined : found?.scale
}

/** The one of `stated` that fits the photo best; a single one stands as it is. */
function bestOf<F extends PrintedFace>(image: RgbaImage, stated: readonly F[]): F | undefined {
  if (stated.length < 2) return stated[0]
  const search = findFace(
    image,
    stated.map((f) => ({ ...f, photoSearch: true })),
  )
  return stated.find((f) => f.id === search.fits[0]?.face.id)
}

/** The `alternatives` to `face` that a sure coin or card allows, all without one; undefined when it does not allow `face` itself. Looked for where there are alternatives or the scale is `weak`. */
function ofKnownSize<F extends PrintedFace>(
  image: RgbaImage,
  { pxPerM, fit, weak }: TargetScale<F>,
  {
    face,
    alternatives = [],
    cartridges,
  }: { face: F; alternatives: F[] | undefined } & Pick<DetectTargetOptions<F>, 'cartridges'>,
): F[] | undefined {
  const found =
    alternatives.length || weak ? findReferenceObject(image, { cartridges, paper: paperOutline(image) }) : undefined
  // against `face` alone: one of many alternatives has the size of any ruler
  const object = checkedObject(found, fit ? [fit] : [])
  if (!object?.sure) return alternatives
  // px per mm if the black area were that of `f`
  const sizeAs = (f: F) => ((pxPerM / 1000) * face.blackDiameter.value) / f.blackDiameter.value
  const agrees = (f: F) => Math.abs(sizeAs(f) / object.pxPerMm - 1) <= SCALE_TOLERANCE
  return agrees(face) ? alternatives.filter(agrees) : undefined
}

/** Whether `fit` is that of a face that never shows more than its black area. */
const isOnlyBlack = ({ face, approximate }: FaceFit): boolean =>
  approximate && face.photoSearch === false && hasOnlyBlack(face)

/** Whether a `weak` fit of a stated face may stand: any dark disc looks like the black area of a face, but not of one higher than wide. */
function mayStand({ face, approximate }: FaceFit, insist: boolean | undefined, isOutdone: boolean): boolean {
  // the photo never shows more of it
  if (face.photoSearch === false && hasOnlyBlack(face)) return true
  return !isOutdone && (!approximate || (insist === true && !face.blackHeight))
}

/** The fit of a face the user has stated, where it may stand, and whether it is in doubt. */
function statedFit<F extends PrintedFace>(
  image: RgbaImage,
  face: F,
  { faces, insist }: { faces: readonly F[] | undefined; insist: boolean | undefined },
): { scale: TargetScale<F>; doubtful: boolean } | undefined {
  const found = fitOf(image, face, faces)
  if (!found || (found.outdone && !insist)) return undefined
  const { scale, outdone } = found
  if (scale.weak && !mayStand(scale.fit, insist, outdone === 'clearly')) return undefined
  return { scale, doubtful: scale.weak === true || outdone !== undefined }
}

/**
 * The scale of the faces the user has said were shot (`stated`: the group's face, or those of its discipline). The photo
 * cannot tell a face from one of the same ring pattern at another size, so the user's word stands: such faces are only
 * named in `alternatives`. The scale is `guessed` when another ring pattern, or a second stated face, fits about as well.
 * Undefined when no stated face fits, another one fits clearly better, or a sure coin or card gives another size.
 * A face with `photoSearch: false`, a round black and too few rings to be placed by is also taken by its black area alone, as a guess.
 * Any face is a guess that stands on two rings, or on a black area of which only a part of the edge shows.
 * With `insist`, as when the user chose the face on seeing the photo, one that fits as well raises no doubt, and one that fits
 * clearly better only makes it a guess; the black area alone is then enough for a guess where the photo shows no other face.
 */
export function statedScale<F extends PrintedFace>(
  image: RgbaImage,
  stated: readonly F[],
  { faces, cartridges, insist }: Pick<DetectTargetOptions<F>, 'faces' | 'cartridges'> & { insist?: boolean },
): (TargetScale<F> & { source: 'detected' | 'guessed' }) | undefined {
  const face = bestOf(image, stated)
  const found = face && statedFit(image, face, { faces, insist })
  if (!found) return undefined
  const { alternatives, ...own } = found.scale
  const left = ofKnownSize(image, own, { face, alternatives, cartridges })
  if (!left) return undefined
  const doubt =
    found.doubtful || left.some((f) => !insist && (!samePattern(f, face) || stated.some((s) => s.id === f.id)))
  return { ...own, source: doubt ? 'guessed' : 'detected', ...(left.length && { alternatives: left }) }
}

/** The scale of two image points `length` m apart on the target, counted from `centre` (image px); throws a `RangeError` for points or a length that give no scale. */
export function measuredScale(a: Point, b: Point, length: number, centre: Point): TargetScale<never> {
  const pxPerM = Math.hypot(b.x - a.x, b.y - a.y) / length
  if (!(length > 0 && pxPerM > 0 && Number.isFinite(pxPerM))) throw new RangeError('The two points give no scale')
  return { toTarget: flat(centre, pxPerM / 1000), pxPerM }
}

/** The printed face as the hole run sees it, so ring lines, numerals and the black edge are no holes. */
function labelOf(fit: FaceFit, holeMm: number): FaceLabel {
  const geometry = {
    toFace: mul3(fit.toFace, TO_EDGE),
    outer: fit.outer,
    black: fit.face.blackDiameter.value / 2,
    rings: fit.face.rings.map((r) => r.diameter.value / 2),
    bulls: bullCentres(fit),
  }
  return faceLabel(geometry, holeMm)
}

/** Eight directions, one long. */
const AROUND: readonly Point[] = Array.from({ length: 8 }, (_, k) => ({
  x: Math.cos((Math.PI * k) / 4),
  y: Math.sin((Math.PI * k) / 4),
}))

function noneIfUntrained(error: unknown): undefined {
  if (!(error instanceof UntrainedScaleError)) throw error
}

const wholePhoto = ({ image: { width, height } }: ProposalRequest) => ({ x: 0, y: 0, width, height })

/** Marks closer than this, in hole diameters, are two on one hole: two holes seldom lie so near. */
const DOUBLE = 0.3

/** The proposals without the weaker one of two on the same hole. */
function single(proposals: readonly HoleProposal[], holePx: number): HoleProposal[] {
  const kept: HoleProposal[] = []
  for (const p of proposals.toSorted((a, b) => b.confidence - a.confidence))
    if (kept.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= DOUBLE * holePx)) kept.push(p)
  return kept
}

/**
 * The model's holes: the paper's at full hole size (with a fitted face, about that), plus what only the whole photo gives
 * beyond the paper's outline or cut by it. The whole photo is reduced on a large one, loses small holes and adds false marks.
 * Undefined when the holes are smaller than the model is trained for. `onWhole` gives what the model finds on the whole photo.
 */
async function learnedHoles(
  port: InferencePort,
  request: ProposalRequest,
  onWhole: () => Promise<Proposals | undefined>,
): Promise<Proposals | undefined> {
  const onPaper = await port.propose(request).catch(noneIfUntrained)
  // the whole photo holds the paper's crop, so its holes are no larger there
  const beyond = onPaper && (await onWhole())
  if (!beyond) return onPaper
  const holePx = request.expectedHoleDiameter * request.pxPerM
  const { within } = searchArea(request)
  // outside the outline, or within a hole diameter of its edge
  const atEdge = (p: Point) =>
    [p, ...AROUND.map((a) => ({ x: p.x + holePx * a.x, y: p.y + holePx * a.y }))].some((q) => !within(q))
  const isNew = (p: HoleProposal) =>
    atEdge(p) && onPaper.proposals.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= holePx)
  const { proposals, weak = [] } = onPaper
  return {
    ...onPaper,
    proposals: single([...proposals, ...beyond.proposals.filter(isNew)], holePx),
    weak: [...weak, ...(beyond.weak ?? []).filter(isNew)],
  }
}

/** The centre of every bull on the photo, detector px. */
function centresOf(fit: FaceFit | undefined): Point[] {
  const toImage = fit && inv3(mul3(fit.toFace, TO_EDGE))
  return toImage ? bullCentres(fit).map((c) => applyMatrix(toImage, c)) : []
}

/** Whether the fitted face is a sheet of several bulls. */
const hasBulls = ({ fit }: TargetScale): boolean => (fit?.face.bulls?.length ?? 0) > 1

/** The model's holes at the size it measures on the photo. A stated bullet's size comes first with a fitted face, where that clearly works, and also where the model sees too little to measure, or the size is `exact`: then a common one the photo supports better may take its place. Undefined when the model cannot see holes of that size. */
async function sizedHoles<F extends PrintedFace>(
  { manifest, run, atCentre }: HoleModel,
  target: TargetScale<F>,
  requestFor: (holeDiameter: number) => ProposalRequest,
  { holeDiameter: stated, exact }: DetectHolesOptions,
): Promise<{ found: Proposals; size: HoleSize<F> } | undefined> {
  const port = learnedDetector(manifest, run)
  // a size is compared on the whole photo, which the search at the best one needs again
  const whole = new Map<number, Promise<Proposals | undefined>>()
  const onWhole = (diameter: number) => {
    const request = requestFor(diameter)
    const onIt = whole.get(diameter) ?? port.propose({ ...request, region: wholePhoto(request) }).catch(noneIfUntrained)
    whole.set(diameter, onIt)
    return onIt
  }
  const holesAt = (diameter: number) => learnedHoles(port, requestFor(diameter), () => onWhole(diameter))
  const lookedAgain = async (found: Proposals, { diameter, clear }: HoleSize<F>) => {
    const looked = await withSecondLook(port, requestFor(diameter), found)
    // on a sheet of several bulls it searches the whole photo
    if (!atCentre || hasBulls(target)) return looked
    const second = learnedDetector(atCentre.manifest, atCentre.run)
    const lookAt = (size: number, known: Proposals) =>
      withCentreLook(second, requestFor(size), known, centresOf(target.fit))
    const seen = await lookAt(diameter, looked)
    // one or two holes measure badly, so the look is taken at the usual size too
    const usual = stated ?? fallbackHole
    return clear || isNear(diameter, usual) ? seen : lookAt(usual, seen)
  }
  const searchedAt = async (size: HoleSize<F>, known?: Proposals) => {
    const found = known ?? (await holesAt(size.diameter))
    return found && { found: await lookedAgain(found, size), size }
  }
  // the scale of a fitted face is good, and small holes among much print are hard to measure
  const first = stated !== undefined && (exact || target.fit) ? await holesAt(stated) : undefined
  const { width, height } = requestFor(fallbackHole).image
  const measured = () => holeSizeOn(Math.max(width, height), target, onWhole, stated)
  const seen = exact || clearlyWorks(first) ? undefined : await measured()
  if (seen) return searchedAt(seen)
  if (stated === undefined) return searchedAt({ bullet: fallbackHole, diameter: fallbackHole, clear: false })
  const found = first ?? (await holesAt(stated))
  const size = await holeSizeOf(stated, found, target, onWhole)
  return searchedAt(size, size.diameter === stated ? found : undefined)
}

const isSure = (p: HoleProposal) => p.confidence >= MAYBE_BELOW

/** Holes and their size, with those that are to check whatever their confidence. */
type FoundHoles<F extends PrintedFace> = { found: Proposals; size: HoleSize<F>; toCheck?: ReadonlySet<HoleProposal> }

/** The holes of `first` with those only `second` has, `all` or the sure ones; the rest of these are places of likely missed holes. */
function joined<F extends PrintedFace>(
  first: FoundHoles<F>,
  second: FoundHoles<F>,
  { all, pxPerM }: { all: boolean; pxPerM: number },
): FoundHoles<F> {
  const { proposals: known, weak = [] } = first.found
  const holePx = first.size.diameter * pxPerM
  const isNew = (p: HoleProposal) => known.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= holePx)
  const news = second.found.proposals.filter(isNew)
  const added = news.filter((p) => all || isSure(p))
  const { found, size } = known.length > 0 || added.length === 0 ? first : second
  const proposals = [...known, ...added].toSorted((a, b) => b.confidence - a.confidence)
  const rest = [...news.filter((p) => !added.includes(p)), ...(second.found.weak ?? []).filter(isNew)]
  return { found: { ...found, proposals, weak: [...weak, ...rest] }, size, toCheck: new Set(added) }
}

/**
 * `sizedHoles`, with those only the second model finds on the whole photo, all to check: where the first is sure of no hole or
 * cannot see holes of the size at all, and on a sheet of several bulls, of whose many centres it misses some. Without a
 * fitted face the photo may show such a sheet too: then those the second is sure of.
 */
async function foundBy<F extends PrintedFace>(
  model: HoleModel,
  target: TargetScale<F>,
  requestFor: (holeDiameter: number) => ProposalRequest,
  options: DetectHolesOptions,
): Promise<FoundHoles<F> | undefined> {
  const first = await sizedHoles(model, target, requestFor, options)
  const all = !first?.found.proposals.some(isSure) || hasBulls(target)
  if (!model.atCentre || (target.fit && !all)) return first
  // what the first gave stands when this run fails
  const second = await sizedHoles(model.atCentre, target, requestFor, options).catch(() => undefined)
  if (!second) return first
  if (!first) return { ...second, toCheck: new Set(second.found.proposals) }
  return joined(first, second, { all, pxPerM: target.pxPerM })
}

/** A mark, or with `found` false a likely missed hole; `toCheck` where it is not sure in the end. */
type Candidate = HoleProposal & {
  sure: boolean
  found: boolean
  toCheck?: boolean | undefined
  off?: Off | undefined
  clearMiss?: true
}

/**
 * Proposes the holes on `image`, the one `target` was found or set on, in target m. With the model, a stated `holeDiameter` gives
 * way to a common bullet diameter that the holes on the photo look like, also on one of the target's `alternatives`. Rejects with the detector's
 * `RangeError` or `Error` for invalid input, a `ModelContractError` when the model breaks its manifest, and with the
 * runtime's error.
 */
export async function detectHoles<F extends PrintedFace>(
  image: RgbaImage,
  target: TargetScale<F>,
  { holeDiameter, exact, model, onProgress }: DetectHolesOptions,
): Promise<DetectedHoles<F>> {
  const by = holeScale(target)
  const requestFor = (expectedHoleDiameter: number): ProposalRequest => ({
    image,
    pxPerM: by.pxPerM,
    expectedHoleDiameter,
    auto: true,
    ...(by.fit && { face: labelOf(by.fit, expectedHoleDiameter * 1000) }),
    ...(onProgress && { onProgress }),
  })
  const searched = holeDiameter ?? fallbackHole
  const learned = model && (await foundBy(model, by, requestFor, { holeDiameter, exact }))
  const found = learned?.found ?? (await classicalHoles(requestFor(searched)))
  const size = learned?.size ?? { bullet: searched, diameter: searched }
  const told = toldBy(image, target, sizeOn(target, size, holeDiameter), holeDiameter)
  const used = told.target ?? target
  // a weak face does not tell which marks lie off the target
  const place = holeScale(target, used)
  const holePx = size.diameter * by.pxPerM
  const across = markPx(holePx, { stated: holeDiameter, told: told.size }, used)
  const placed = (p: HoleProposal) => ({ ...p, ...edge(p), diameter: learned ? across : p.diameter })
  const isToCheck = (p: HoleProposal) => learned?.toCheck?.has(p)
  const marks = found.proposals.map((p) => ({ ...placed(p), sure: isSure(p), found: true, toCheck: isToCheck(p) }))
  // the classical detector marks too much, not too little
  const missed = learned ? missedHoles(found, holePx).map((p) => ({ ...placed(p), sure: false, found: false })) : []
  // what the second model is sure of tells as well whether the paper and the rings were found right, so it is lowered after
  const seen = withoutOff(place, onTarget<Candidate>(image, place.fit, [...marks, ...missed], holePx)).map(lowered)
  const detector = learned ? 'learned' : 'classical'
  const all = withoutPrint(image, place, seen, { holePx, detector })
  const marksOf = (which: (m: Candidate) => boolean) => all.filter(which).map((m) => markOf(m, used))
  return {
    marks: marksOf((m) => m.found && m.off !== 'left-out'),
    missed: marksOf((m) => !m.found && !m.off),
    beside: {
      marks: marksOf((m) => m.found && m.off === 'left-out'),
      missed: marksOf((m) => !m.found && (m.off === 'left-out' || m.off === 'paper')),
    },
    unresolved: found.flagged.map((f) => regionOf(f, used)),
    detector,
    ...told,
  }
}

/** From this confidence on a mark off the rings is seldom handwriting. */
const CLEAR = 0.6

const lowered = (m: Candidate): Candidate =>
  m.toCheck ? { ...m, sure: false, confidence: Math.min(m.confidence, UNSURE) } : m

/** The marks, with the rings of a face known those off them or the paper and away from the group left out, however clear: most are writing, a string or a pin, and the caller can offer them. */
function withoutOff({ fit }: TargetScale, marks: readonly Candidate[]): Candidate[] {
  if (!fit || fit.approximate) return [...marks]
  return marks.map((m) => {
    if (!m.found || !m.off || m.off === 'left-out') return m
    return { ...m, off: 'left-out', ...(m.confidence >= CLEAR && { clearMiss: true }) }
  })
}

/** The marks, those of the model on the printed centre of a bull without a shot as likely missed holes. */
function withoutPrint(
  image: RgbaImage,
  { fit }: TargetScale,
  all: Candidate[],
  { holePx, detector }: { holePx: number } & Pick<DetectedHoles, 'detector'>,
): Candidate[] {
  if (detector === 'classical') return all
  const own = all.filter((m) => m.found)
  const printed = onPrintedCentre(image, fit, own, holePx)
  return all.map((m) => (printed.has(m) ? { ...m, found: false } : m))
}

/** The diameter a mark is drawn with, image px: with nothing stated that of the holes, else that of the size told, a bullet they look like or their own measured size where no common bullet leaves such, or without one that of the stated bullet. */
const markPx = (
  holePx: number,
  { stated, told }: { stated: number | undefined; told: number | undefined },
  { pxPerM }: TargetScale,
): number => (stated === undefined ? holePx : (told ?? stated) * pxPerM)

/** The scale to look for the holes on `target` by, else `own`. */
const holeScale = <F extends PrintedFace>(target: TargetScale<F>, own = target): TargetScale<F> => target.holesBy ?? own

/** `size` on the face of `target`, where another scale was used to measure it; as it is where nothing was measured. */
function sizeOn<F extends PrintedFace>(
  target: TargetScale<F>,
  size: HoleSize<F>,
  stated: number | undefined,
): HoleSize<F> {
  const { holesBy: by } = target
  if (!by) return size
  if (size.diameter === fallbackHole || size.diameter === stated)
    return { bullet: size.diameter, diameter: size.diameter }
  return named({ diameter: (size.diameter * by.pxPerM) / target.pxPerM, clear: size.clear === true }, target, stated)
}

/** What the size of the holes tells against the `stated` bullet and the face at hand. */
function toldBy<F extends PrintedFace>(
  image: RgbaImage,
  target: TargetScale<F>,
  { bullet, face, diameter, clear }: HoleSize<F>,
  stated: number | undefined,
): Pick<DetectedHoles<F>, 'size' | 'sizeClear' | 'target'> {
  const other = face && onFace(image, target, face)
  const size = other || !face ? bullet : diameter
  // nothing stated: a size nothing speaks for is not told
  const tells = stated === undefined ? clear === true || diameter !== fallbackHole : isAnother(size, stated)
  return { ...(tells && { size, sizeClear: clear }), ...(other && { target: other }) }
}

/** The scale of `target` were its photo to show `face`, one of its alternatives; undefined when that does not fit. */
function onFace<F extends PrintedFace>(
  image: RgbaImage,
  { face: was, alternatives = [] }: TargetScale<F>,
  face: F,
): TargetScale<F> | undefined {
  const scale = pickedScale(image, face)
  if (!scale || scale.fit?.approximate) return undefined
  return { ...scale, alternatives: [...(was ? [was] : []), ...alternatives.filter((f) => f.id !== face.id)] }
}

/** No marks when the holes are too small to search for, so the caller keeps the scale. */
async function classicalHoles(request: ProposalRequest): Promise<Proposals> {
  try {
    return await holeDetector.propose(request)
  } catch (error) {
    noneIfTooSmall(error)
    return { proposals: [], flagged: [] }
  }
}

function markOf(m: HoleProposal & Pick<Mark, 'sure' | 'clearMiss'>, { toTarget, pxPerM }: TargetScale): Mark {
  const at = applyMatrix(toTarget, m.centre ? edge(m.centre) : m)
  const { confidence, sure, clearMiss } = m
  return { x: at.x, y: at.y, diameter: m.diameter / pxPerM, confidence, sure, ...(clearMiss && { clearMiss }) }
}

const regionOf = (f: FlaggedRegion, { toTarget }: TargetScale): UnresolvedRegion => ({
  outline: rectangle(f).map((p) => applyMatrix(toTarget, edge(p))),
  holes: f.holeAreas,
})
