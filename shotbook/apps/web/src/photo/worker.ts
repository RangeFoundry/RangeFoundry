/** The photo worker: decodes a photo, finds its target and holes. It answers `Request` messages in order. */

import type { PhotoScale, StraightPicture } from '@rangefoundry/photo-marks'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { applyMatrix, invertMatrix } from '@rangefoundry/shot-groups'
import { type Message, message } from '@rangefoundry/shotbook-texts'
import {
  bullOutlines,
  type DetectedHoles,
  detectHoles,
  detectTarget,
  FACE_LONG,
  type HoleModel,
  layoutOf,
  type Mark,
  measuredScale,
  photoQuality,
  pickedScale,
  type QualityIssue,
  type RgbaImage,
  type RoundPatch,
  roundPatches,
  statedScale,
  straightened,
  type TargetScale,
  withHoleScale,
} from '@rangefoundry/target-recognition'
import { savesData } from './files.ts'
import { loadCentreModel, loadHoleModel, loadKeptModel } from './model.ts'
import {
  type Answer,
  type Detection,
  type DetectRequest,
  type ModelState,
  type OpenedPhoto,
  PhotoError,
  type Request,
  type StraightenRequest,
} from './protocol.ts'

/** A search waits this long, ms, for the model, then the simpler search runs and the download goes on. */
const modelWait = 10_000

/** Patches that take longer than this, ms, come too late: the user sets the points alone by then. */
const patchesWait = 3000

/** The longer side of a photo kept with its group, px. */
const keptLong = 2000

/** The newest request: a search before it is no longer wanted. */
let newest = 0
/** Ends the wait for the model. */
let stopWaiting: () => void = () => undefined

let model: Promise<HoleModel> | undefined
/** Settled when the model for the centre of a target is there, or cannot come: then the search does without. */
let centreModel: Promise<HoleModel | undefined> = Promise.resolve(undefined)
let photo: RgbaImage | undefined
/** Px of `photo` per px of its file. */
let shrunk = 1

// oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
const tellModel = (state: ModelState) => self.postMessage(state)

/** A model for the centre that does not come: the hole model searches alone. */
function searchWithout(error: unknown): undefined {
  console.error(error)
}

async function loadOnce(): Promise<HoleModel> {
  tellModel({ loading: true })
  try {
    const progress = (ready: boolean) => (downloaded: number | undefined) =>
      tellModel({ loading: true, ready, downloaded })
    const loaded = await loadHoleModel(progress(false))
    tellModel({ loading: true, ready: true })
    centreModel = loadCentreModel(progress(true))
      .catch(searchWithout)
      .finally(() => tellModel({ loading: false }))
    return loaded
  } catch (error) {
    // it searches alone until the next start
    const kept = await loadKeptModel().catch(searchWithout)
    if (kept) {
      tellModel({ loading: false })
      return kept
    }
    model = undefined
    tellModel({ loading: false, problem: whyNoModel(error) })
    throw error
  }
}

/** The model, loaded once; a load that failed is tried again on the next call. */
function holeModel(): Promise<HoleModel> {
  model ??= loadOnce()
  return model
}

const whyNoModel = (error: unknown): Message =>
  error instanceof PhotoError ? error.text : message('model.failed', { error: String(error) })

/** Whether `file` is HEIC or HEIF: by its type, else by the brand in its first bytes, which a folder has not. */
async function isHeic(file: File): Promise<boolean> {
  const head = new TextDecoder('latin1').decode(
    await file
      .slice(4, 12)
      .arrayBuffer()
      .catch(() => new ArrayBuffer(0)),
  )
  return /hei[cf]/i.test(file.type) || /^ftyp(?:hei|hev|mif1|msf1)/.test(head)
}

/** Opens `file`; one that does not open leaves the photo before it. */
async function open(file: File): Promise<OpenedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(async () => {
    throw new PhotoError(message((await isHeic(file)) ? 'photo.heic' : 'photo.noPhoto'))
  })
  const k = Math.min(1, FACE_LONG / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * k))
  const height = Math.max(1, Math.round(bitmap.height * k))
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new PhotoError(message('photo.cannotDraw'))
  // a transparent picture lies on white paper
  context.fillStyle = '#fff'
  context.fillRect(0, 0, width, height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  shrunk = k
  photo = context.getImageData(0, 0, width, height)
  return { width, height, picture: await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.9 }) }
}

type Scaled = Pick<
  PhotoScale,
  'source' | 'object' | 'ruler' | 'known' | 'alternatives' | 'misfit' | 'weak' | 'tooWide'
> & {
  target: TargetScale<TargetFace>
}

/** The scale found by a search: the faces the user has said were shot, unless another one fits clearly better, then every face. */
async function searched(image: RgbaImage, request: DetectRequest): Promise<Scaled> {
  const { faces, cartridges, holeDiameter, prefer, common, scale, insist } = request
  const stated = scale.by === 'search' ? statedScale(image, scale.stated, { faces, cartridges, insist }) : undefined
  if (stated) {
    // the size of the holes does not overrule the face the user has said
    const { source, alternatives, ...target } = stated
    return { target, source, alternatives, weak: target.weak }
  }
  const target = await detectTarget(image, { faces, cartridges, holeDiameter, prefer, common })
  const { source, alternatives, referenceObject } = target
  const known = referenceObject?.choices.find((c) => c.id === referenceObject.id)?.sizeMm
  return {
    target,
    source,
    alternatives,
    object: referenceObject?.name,
    ruler: referenceObject?.kind === 'ruler',
    known: known && known / 1000,
    weak: target.weak,
  }
}

async function scaled(image: RgbaImage, request: DetectRequest): Promise<Scaled | undefined> {
  const { scale } = request
  if (scale.by === 'search') return searched(image, request)
  if (scale.by === 'points')
    return { target: measuredScale(scale.a, scale.b, scale.length, scale.a), source: 'measured', known: scale.length }
  const fitting = pickedScale(image, scale.face, request.faces)
  const target = fitting ?? pickedScale(image, scale.face)
  return target && { target, source: target.weak ? 'guessed' : 'picked', misfit: !fitting, weak: target.weak }
}

/** No bullet leaves a hole wider than this, m, only the ball of a musket and a slug: the photo then likely shows a smaller face. */
const widestHole = 0.02

/** Ends a search that a newer request replaced; the page no longer waits for its answer. */
function stopIfReplaced(id: number): void {
  if (id !== newest) throw new Error('A newer search replaced this one.')
}

/** The model once `load` has it; undefined after `ms`, or as soon as a newer request comes. */
const within = (ms: number, load: Promise<HoleModel | undefined>): Promise<HoleModel | undefined> =>
  Promise.race([
    load,
    new Promise<undefined>((resolve) => {
      stopWaiting = () => resolve(undefined)
      setTimeout(stopWaiting, ms)
    }),
  ])

/** The holes by the model, else by the classical detector with why the model did not run; a scale by hand never waits for the model. */
async function holesOn(
  image: RgbaImage,
  target: TargetScale<TargetFace>,
  request: DetectRequest,
  id: number,
): Promise<{ found: DetectedHoles<TargetFace> } & Pick<Detection, 'modelProblem' | 'modelLate'>> {
  const { holeDiameter } = request
  const wait = request.scale.by === 'search' && id === newest ? modelWait : 0
  const until = performance.now() + wait
  const classical = async (modelProblem: Message) => ({
    found: await detectHoles(image, target, { holeDiameter }),
    modelProblem,
  })
  let loaded: HoleModel | undefined
  try {
    loaded = await within(wait, holeModel())
  } catch (error) {
    console.error(error)
    return classical(whyNoModel(error))
  }
  stopIfReplaced(id)
  if (!loaded) return { found: await detectHoles(image, target, { holeDiameter }), modelLate: true }
  const atCentre = await within(until - performance.now(), centreModel)
  stopIfReplaced(id)
  try {
    const found = await detectHoles(image, target, { holeDiameter, model: { ...loaded, atCentre } })
    return found.detector === 'learned' ? { found } : { found, modelProblem: message('model.holesTooSmall') }
  } catch (error) {
    console.error(error)
    return classical(message('model.stoppedRunning'))
  }
}

/** What the photo makes hard, the blur by the `marks` found; the size of a hole and the face count only where the search is sure of the face, a dark area as that of a target only with a face on the photo or said by the user. */
function qualityOf(
  image: RgbaImage,
  { target, source, object }: Scaled,
  stated: readonly TargetFace[],
  { marks, hole }: Pick<Detection, 'marks'> & { hole: number | undefined },
): QualityIssue[] {
  const expected = object === undefined && stated.some((f) => layoutOf(f)?.dark)
  const sure = source === 'detected' && target.fit !== undefined
  return photoQuality({
    image,
    scale: shrunk,
    black: target.black,
    blackUnsure: target.fit === undefined && !expected,
    holePx: sure && hole ? hole * target.pxPerM : undefined,
    marks,
    layout: sure ? layoutOf(target.face) : undefined,
  })
}

/** `scale` as the holes `found` with it tell: which of several faces a guess is about, or that they are too wide for the face, which is then a guess. */
function shownBy(scale: Scaled, { size = 0, target }: DetectedHoles<TargetFace>, { wide }: DetectRequest): Scaled {
  const chosen = target ? { ...scale, target, alternatives: target.alternatives, weak: target.weak } : scale
  const { face } = chosen.target.fit ?? {}
  if (!face || size <= widestHole || wide.includes(face.id)) return chosen
  return { ...chosen, source: 'guessed', weak: true, tooWide: true }
}

/** Whether the user set the scale by a face of which only the black area shows, all of it: its size is then their word, also for the holes. */
const isSetByHand = ({ target }: Scaled, { scale }: DetectRequest): boolean =>
  scale.by === 'face' && target.fit?.approximate === true && !target.hidden

async function detect(request: DetectRequest, id: number): Promise<Detection> {
  stopIfReplaced(id)
  if (!photo) throw new Error('No photo is open.')
  const scale = await scaled(photo, request)
  if (!scale) return { marks: [], missed: [], beside: { marks: [], missed: [] }, regions: [] }
  const holeTarget = isSetByHand(scale, request) ? scale.target : await withHoleScale(photo, scale.target, request)
  const { found, ...problem } = await holesOn(photo, holeTarget, request, id)
  const { target, ...rest } = shownBy(scale, found, request)
  const toImage = invertMatrix(target.toTarget)
  const onPhoto = (m: Mark) => ({
    ...applyMatrix(toImage, m),
    d: m.diameter * target.pxPerM,
    confidence: m.confidence,
    sure: m.sure,
    ...(m.clearMiss && { clearMiss: m.clearMiss }),
  })
  const { fit } = target
  const marks = found.marks.map(onPhoto)
  return {
    scale: {
      ...rest,
      toTarget: target.toTarget,
      pxPerM: target.pxPerM,
      face: fit && {
        id: fit.face.id,
        name: fit.face.name,
        approximate: fit.approximate,
        bullUnknown: (fit.face.bulls?.length ?? 0) > 1 && fit.bull === undefined,
      },
      outlines: fit ? bullOutlines(fit) : [],
    },
    marks,
    missed: found.missed.map(onPhoto),
    beside: { marks: found.beside.marks.map(onPhoto), missed: found.beside.missed.map(onPhoto) },
    holeSize: found.size,
    sizeClear: found.sizeClear,
    ...(request.scale.by === 'search' && {
      quality: qualityOf(photo, { ...scale, source: rest.source }, request.scale.stated, {
        marks,
        hole: found.size ?? request.holeDiameter,
      }),
    }),
    regions: found.unresolved.map((r) => ({ outline: r.outline.map((p) => applyMatrix(toImage, p)), holes: r.holes })),
    ...problem,
  }
}

/** The open photo to keep with the group; drawn anew, so nothing of the camera's data goes with it. */
async function straighten({ toTarget, pxPerM, area }: StraightenRequest): Promise<StraightPicture> {
  if (!photo) throw new Error('No photo is open.')
  const { image, ...place } = straightened(photo, toTarget, { pxPerM, longest: keptLong, area })
  const canvas = new OffscreenCanvas(image.width, image.height)
  const context = canvas.getContext('2d')
  if (!context) throw new PhotoError(message('photo.cannotDraw'))
  context.putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0)
  const jpeg = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 })
  return { ...place, picture: await jpeg.arrayBuffer() }
}

/** The patches on the open photo; a newer request does not wait for them. */
async function patches(id: number): Promise<RoundPatch[]> {
  stopIfReplaced(id)
  if (!photo) throw new Error('No photo is open.')
  const until = performance.now() + patchesWait
  const found = await roundPatches(photo, async () => {
    // lets a newer request in
    await new Promise((resolve) => {
      setTimeout(resolve)
    })
    return id === newest && performance.now() < until
  })
  stopIfReplaced(id)
  return found
}

function answerTo(request: Request, id: number): Promise<OpenedPhoto | Detection | StraightPicture | RoundPatch[]> {
  if ('open' in request) return open(request.open)
  if ('patches' in request) return patches(id)
  return 'detect' in request ? detect(request.detect, id) : straighten(request.straighten)
}

// oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker's postMessage has no target origin
const answer = (a: Answer) => self.postMessage(a)

// one request at a time: a detection reads the photo the request before it opened
let queue: Promise<void> = Promise.resolve()
self.addEventListener('message', ({ data }: MessageEvent<{ id: number; request: Request }>) => {
  const { id, request } = data
  newest = id
  stopWaiting()
  queue = queue
    .then(() => answerTo(request, id))
    .then(
      (result) => answer({ id, result }),
      (error: unknown) => answer({ id, error: error instanceof PhotoError ? error.text : String(error) }),
    )
})

// the download starts with the screen, while the user takes the photo, or with a data saver on at the first search; the detection tells of a failure
if (!savesData()) holeModel().catch(() => undefined)
