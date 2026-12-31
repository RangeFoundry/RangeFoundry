import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { loadTargetFaces } from '@rangefoundry/range-catalog'
import { applyMatrix, invertMatrix, type Point, scoreGroupOnFace } from '@rangefoundry/shot-groups'
import { describe, expect, it } from 'vitest'
import { onnxRun } from '../scripts/holdout-gate.mts'
import { detectHoles, detectTarget, measuredScale, pickedScale, statedScale, withHoleScale } from '../src/detect.ts'
import { matchHoles } from '../src/hole-matching.ts'
import type { RgbaImage } from '../src/image.ts'
import type { RunModel } from '../src/learned-detector.ts'
import { modelManifest } from '../src/model-manifest.ts'
import { bullOutlines } from '../src/target-face.ts'
import { paperOutline } from '../src/target-paper.ts'
import { defined } from './defined.ts'
import { photoScene } from './face-photos.ts'
import { faceById, faces, project, render } from './face-render.ts'

const modelDir = join(import.meta.dirname, '..', 'model')
const manifest = modelManifest.parse(JSON.parse(readFileSync(join(modelDir, 'hole-model-0.4.0-a.json'), 'utf8')))
const modelBytes = readFileSync(join(modelDir, manifest.file.name))

/** Both shipped models are read alike. */
async function modelOf(version: string) {
  const own = modelManifest.parse(JSON.parse(readFileSync(join(modelDir, `hole-model-${version}.json`), 'utf8')))
  return { manifest: own, run: await onnxRun(readFileSync(join(modelDir, own.file.name))) }
}

// the air rifle face, six 4.5 mm holes in its black, a corner of the sheet on the photo
const face = faceById('issf-10m-air-rifle')
const scene = { ...photoScene(face, 'corner', 4.5), torn: true }
const { image, h } = render(scene)
const truth = defined(scene.holes).map(({ x, y }) => ({ x: x / 1000, y: y / 1000 }))
const BULLET = 0.0045

describe('the shipped hole model', () => {
  it('has the size and SHA-256 its manifest names, and the license of the code', () => {
    expect(modelBytes.byteLength).toBe(792_640)
    expect(manifest.file.bytes).toBe(792_640)
    expect(createHash('sha256').update(modelBytes).digest('hex')).toBe(manifest.file.sha256)
    expect(manifest.license.model).toBe('AGPL-3.0-or-later')
  })
})

describe('detectTarget and detectHoles', async () => {
  const target = await detectTarget(image, { faces, holeDiameter: BULLET })

  it('finds the face and maps the photo to target m from its centre', () => {
    expect(target.source).toBe('detected')
    expect(target.face?.id).toBe('issf-10m-air-rifle')
    const centre = applyMatrix(target.toTarget, project(h, { x: 0, y: 0 }))
    expect(Math.hypot(centre.x, centre.y)).toBeLessThan(0.0002)
    const edge = applyMatrix(target.toTarget, project(h, { x: 10, y: 0 }))
    expect(edge.x).toBeCloseTo(0.01, 3)
  })

  it('names the black area, also for a stated and a picked face', () => {
    const centre = project(h, { x: 0, y: 0 })
    for (const { black } of [target, defined(statedScale(image, [face], { faces })), defined(pickedScale(image, face))])
      expect(Math.hypot(defined(black).centreX - centre.x, defined(black).centreY - centre.y)).toBeLessThan(3)
  })

  it('finds every hole with the classical detector, in target m', async () => {
    const found = await detectHoles(image, target, { holeDiameter: BULLET })
    const sure = found.marks.filter((m) => m.sure)
    expect(found.detector).toBe('classical')
    expect(matchHoles(sure, truth, BULLET)).toEqual({ matched: 6, false: 0, missed: 0 })
  })

  it('runs the model the caller passes', async () => {
    const model = { manifest, run: await onnxRun(modelBytes) }
    const found = await detectHoles(image, target, { holeDiameter: BULLET, model })
    const sure = found.marks.filter((m) => m.sure)
    expect(found.detector).toBe('learned')
    expect(matchHoles(sure, truth, BULLET)).toEqual({ matched: 6, false: 0, missed: 0 })
  })
})

it('finds a hole outside the fitted face, on paper the outline leaves out, and tells it as left out', async () => {
  // the paper right of 27 mm lies in shadow, so the outline ends there, with a hole at 34 mm outside the 22.75 mm face
  const { sheet: _, holes = [], ...base } = photoScene(face, 'whole', 4.5)
  const edge = project(render(base).h, { x: 27, y: 0 }).x
  const hole = { x: 34, y: 0, diameter: 4.5, grey: 38 }
  const shot = render({
    ...base,
    marks: [],
    holes: [...holes, hole],
    torn: true,
    light: (x) => (x < edge ? 1 : 0.5),
  }).image
  const target = await detectTarget(shot, { faces, holeDiameter: BULLET })
  expect(target.fit).toBeDefined()
  const found = await detectHoles(shot, target, {
    holeDiameter: BULLET,
    model: { manifest, run: await onnxRun(modelBytes) },
  })
  const there = (m: { x: number; y: number }) => Math.hypot(m.x - 0.034, m.y) < BULLET / 2
  expect([found.marks.some(there), found.beside.marks.some(there)]).toEqual([false, true])
})

it('maps px counted from the edges, as taps are, to the face centre', async () => {
  const target = await detectTarget(image, { faces, holeDiameter: BULLET })
  const centre = applyMatrix(target.toTarget, project(h, { x: 0, y: 0 }))
  expect(Math.hypot(centre.x, centre.y) * target.pxPerM).toBeLessThan(0.25)
})

it('counts from the sheet centre on a sheet of several faces, whichever bull is fitted', async () => {
  const z19 = faceById('bds-z19-300m-pg')
  // the sheet without its centre bull, so the fitted face is never the one at the sheet centre
  const bulls = defined(z19.bulls).filter((b) => b.x.value !== 0)
  const camera = { width: 1200, height: 900, pxPerMm: 1.5, depth: 5 }
  const sheet = { box: [-330, -280, 340, 280] as [number, number, number, number], background: 60 }
  const photo = render({ face: { ...z19, bulls }, bulls: true, camera, line: 1.5, noise: 2, sheet })
  const scales = [pickedScale(photo.image, z19), await detectTarget(photo.image, { faces: [z19] })]
  for (const scale of scales) {
    expect(scale?.fit?.bull).toBeDefined()
    // the fit of one face drifts a few mm over the sheet; the wrong origin is 216 mm off
    for (const b of bulls) {
      const at = applyMatrix(defined(scale).toTarget, project(photo.h, { x: b.x.value, y: b.y.value }))
      expect(Math.hypot(at.x - b.x.value / 1000, at.y - b.y.value / 1000)).toBeLessThan(0.005)
    }
  }
})

type Camera = Parameters<typeof render>[0]['camera']

/** A drawn sheet with light, torn .22 holes near the centres of its first `shots` bulls. */
function centreShots(id: string, shots: number, camera: Camera, holeGrey = 205) {
  const sheet = faceById(id)
  const holes = defined(sheet.bulls)
    .slice(0, shots)
    .map((b, k) => ({ x: b.x.value + Math.cos(k), y: b.y.value + Math.sin(k), diameter: 5.6 }))
  const look = { line: 0.2, noise: 2, holeGrey, torn: true }
  return { sheet, holes, shot: render({ face: sheet, bulls: true, camera, ...look, holes }).image }
}

const bothModels = async () => ({ ...(await modelOf('0.4.0-a')), atCentre: await modelOf('0.4.0-b') })

const nr6Camera = { width: 1518, height: 1041, pxPerMm: 4.1, depth: 5, at: { x: 788, y: 520 } }

type CentreShots = { id: string; shots: number; camera: Camera; holeGrey?: number }

async function searchedCentreShots({ id, shots, camera, holeGrey }: CentreShots) {
  const { sheet, holes, shot } = centreShots(id, shots, camera, holeGrey)
  const target = await detectTarget(shot, { faces: [sheet] })
  const { marks } = await detectHoles(shot, target, { model: await bothModels() })
  return { holes, marks }
}

it.each<CentreShots>([
  {
    id: 'bdmp-nr1-25m',
    shots: 6,
    camera: { width: 1500, height: 950, pxPerMm: 3.6, depth: 5, at: { x: 750, y: 173 } },
  },
  // every bull
  { id: 'bdmp-nr6', shots: 29, camera: nr6Camera, holeGrey: 190 },
  // the first model marks none of these
  {
    id: 'bds-z2-50m-zf',
    shots: 5,
    camera: { width: 1500, height: 1500, pxPerMm: 3.526, depth: 5, at: { x: 750, y: 750 } },
  },
])('finds $shots shots in the centres of the bulls of $id with both models', async (sheet) => {
  const { holes, marks } = await searchedCentreShots(sheet)
  // the printed centre of one more bull may pass for a hole, to check
  expect(marks.length).toBeLessThanOrEqual(holes.length + 1)
  for (const { x, y } of holes)
    expect(Math.min(...marks.map((m) => Math.hypot(m.x * 1000 - x, m.y * 1000 - y)))).toBeLessThan(2.8)
})

/** Whether a mark (target m) lies on a drawn hole (mm). */
const isOn = (mark: Point, hole: Point) => Math.hypot(mark.x * 1000 - hole.x, mark.y * 1000 - hole.y) < 2.8

it('marks at most one printed centre on a sheet of bulls with a small ring in the middle', async () => {
  const { holes, marks } = await searchedCentreShots({ id: 'bdmp-nr6', shots: 3, camera: nr6Camera })
  const wrong = marks.filter((mark) => !holes.some((hole) => isOn(mark, hole)))
  expect(wrong.length).toBeLessThanOrEqual(1)
})

// a known fault: one of the lighter holes gets no mark
it.fails('finds 29 lighter shots in the centres of the bulls of bdmp-nr6 with both models', async () => {
  const { holes, marks } = await searchedCentreShots({ id: 'bdmp-nr6', shots: 29, camera: nr6Camera })
  expect(holes.filter((hole) => !marks.some((mark) => isOn(mark, hole)))).toEqual([])
})

it('finds the shots, all to check, on a sheet taken for a face whose rings are elsewhere', async () => {
  const camera = { width: 1500, height: 1015, pxPerMm: 5.648, depth: 5, at: { x: 750, y: 508 } }
  const { shot } = centreShots('tsnz-indoor-20-yd', 11, camera)
  const target = await detectTarget(shot, { faces: [faceById('ssz-10m-rifle-youth-8-55')] })
  expect(target.fit).toBeDefined()
  const { marks } = await detectHoles(shot, target, { model: await bothModels() })
  expect(marks).toHaveLength(11)
  expect(marks.some((m) => m.sure)).toBe(false)
})

it('asks the second model where the first marks nothing, or cannot see holes that small', async () => {
  const sheet = faceById('knsa-dbrsa-kk-25m')
  const bulls = defined(sheet.bulls)
  const holes = bulls
    .slice(0, 10)
    .map((b, k) => ({ x: b.x.value + Math.cos(k), y: b.y.value + Math.sin(k), diameter: 5.6 }))
  const camera = { width: 1500, height: 1080, pxPerMm: 3.85, depth: 5, at: { x: 328, y: 116 } }
  const photo = render({ face: sheet, bulls: true, camera, line: 0.2, noise: 2, holeGrey: 205, torn: true, holes })
  const [first, atCentre] = [await modelOf('0.4.0-a'), await modelOf('0.4.0-b')]
  // the true scale, and one at which a hole of the usual size is 5 px, where the simpler search marks 95 places
  for (const pxPerM of [3850, 900]) {
    const scale = measuredScale({ x: 0, y: 0 }, { x: pxPerM, y: 0 }, 1, { x: 328, y: 116 })
    const { marks, detector } = await detectHoles(photo.image, scale, { model: { ...first, atCentre } })
    expect(detector).toBe('learned')
    // most of the 10
    expect(marks.length).toBeGreaterThan(6)
    expect(marks.some((m) => m.sure)).toBe(false)
  }
})

it('asks the second model without a face too where the first is sure of one hole and misses those in the centres', async () => {
  const sheet = faceById('wrabf-25m')
  const camera = { width: 1500, height: 1000, pxPerMm: 5.4, depth: 5, at: { x: 659, y: 500 } }
  const holes = defined(sheet.bulls).map((b, k) => ({ x: b.x.value + Math.cos(k), y: b.y.value + Math.sin(k) }))
  const look = { line: 0.2, noise: 3, holeGrey: 205, torn: true }
  const beside = { x: 12, y: 12 }
  const all = [...holes, beside].map((p) => ({ ...p, diameter: 5.6 }))
  const { image: shot } = render({ face: sheet, bulls: true, camera, ...look, holes: all })
  const scale = measuredScale({ x: 0, y: 0 }, { x: 5400, y: 0 }, 1, camera.at)
  const { marks, missed } = await detectHoles(shot, scale, { model: await bothModels() })
  expect(marks.filter((m) => m.sure)).toHaveLength(1)
  // 15 of the bulls are on the photo, and the second model is sure of 12
  expect(marks.length).toBeGreaterThan(11)
  // the others are offered
  expect(marks.length + missed.length).toBeGreaterThan(15)
})

const z18 = defined((await loadTargetFaces()).find((f) => f.id === 'bds-z18-pg'))
const z18Look = { line: 0.3, noise: 2, holeGrey: 100, torn: true }

/** Ten bulls of the sheet, five with a hole, the first `x` mm right of the middle of its bull. */
function tenBulls(x: number) {
  const bulls = defined(z18.bulls).slice(0, 10)
  const at = { x: 700 - 57.15 * 4.6, y: 400 + 142.9 * 4.6 }
  const camera = { width: 1400, height: 800, pxPerMm: 4.6, tilt: 3, roll: 2, depth: 5, at }
  // mm from the middle of their bull; a 5.7 mm hole reaches 2.85 mm further in
  const own = [
    { bull: 0, x, y: 0, value: 10 },
    { bull: 2, x: 0, y: 8, value: 9 },
    { bull: 4, x: -11, y: 0, value: 8 },
    { bull: 6, x: 0, y: -14, value: 7 },
    { bull: 9, x: 12, y: 12, value: 6 },
  ]
  const holes = own.map((o) => {
    const b = defined(bulls[o.bull])
    return { x: b.x.value + o.x, y: b.y.value + o.y, diameter: 5.7 }
  })
  const photo = render({ ...z18Look, bulls: true, face: { ...z18, bulls }, camera, holes })
  return { bulls, camera, own, holes, photo }
}

// a known fault: the printed centre of a bull without a shot passes for a sure hole
it.fails('counts no sixth shot on ten bulls of a sheet of 36 with the first of five 3 mm off the middle', async () => {
  const { own, photo } = tenBulls(3)
  const target = defined(statedScale(photo.image, [z18], { faces }))
  const model = { manifest, run: await onnxRun(modelBytes) }
  const { marks } = await detectHoles(photo.image, target, { holeDiameter: 0.0057, model })
  expect(marks.filter((m) => m.sure)).toHaveLength(own.length)
})

describe('a photo of ten bulls of a sheet of 36, a hole in each of five', () => {
  const { bulls, camera, own, holes, photo } = tenBulls(1)

  it.each([
    ['without a face picked', () => detectTarget(photo.image, { faces, holeDiameter: 0.0057 })],
    ['with the face picked', async () => statedScale(photo.image, [z18], { faces })],
  ] as const)('is the whole sheet %s, and each shot scores on its bull', async (_, find) => {
    const target = defined(await find())
    expect(target).toMatchObject({ source: 'detected', face: { id: 'bds-z18-pg' } })
    // the outer ring and the black edge of each
    expect(bullOutlines(defined(target.fit))).toHaveLength(2 * bulls.length)
    const model = { manifest, run: await onnxRun(modelBytes) }
    const { marks } = await detectHoles(photo.image, target, { holeDiameter: 0.0057, model })
    const shots = marks.filter((m) => m.sure)
    const scored = scoreGroupOnFace(z18, { id: z18.id }, { shots }, 0.0057)
    if ('issue' in scored) throw new Error(scored.issue.code)
    const found = scored.score.shots.map(({ bull, value }) => ({ bull, value }))
    expect(found.toSorted((a, b) => (a.bull ?? 0) - (b.bull ?? 0))).toEqual(
      own.map(({ bull, value }) => ({ bull, value })),
    )
  })

  it('counts no hole in the backstop above the paper, and every shot on the bulls', async () => {
    const [x, y] = [defined(z18.paper?.x).value, defined(z18.paper?.y).value]
    const box: [number, number, number, number] = [x - 225, y - 182.5, x + 225, y + 182.5]
    const backstop = [-20, 110].map((right) => ({ x: right, y: 222, diameter: 5.7 }))
    const pinned = { ...z18Look, bulls: true, face: { ...z18, bulls }, camera, holes: [...holes, ...backstop] }
    const { image: hung } = render({ ...pinned, sheet: { box, background: 170 } })
    const target = await detectTarget(hung, { faces, holeDiameter: 0.0057 })
    expect(target).toMatchObject({ source: 'detected', face: { id: 'bds-z18-pg' } })
    const model = { manifest, run: await onnxRun(modelBytes) }
    const { marks, beside } = await detectHoles(hung, target, { holeDiameter: 0.0057, model })
    const sure = marks.filter((m) => m.sure)
    // the model finds those in the backstop too
    expect([marks, sure, beside.marks].map((m) => m.length)).toEqual([holes.length, holes.length, backstop.length])
    for (const shot of holes)
      expect(Math.min(...sure.map((m) => Math.hypot(m.x * 1000 - shot.x, m.y * 1000 - shot.y)))).toBeLessThan(2)
  })
})

describe('a photo of a sheet of 36 bulls', () => {
  it('finds the bulls at the far side of a tilted photo, so no shot counts from a wrong one', () => {
    const bulls = defined(z18.bulls).slice(0, 10)
    const at = { x: 700 - 57.15 * 4.6, y: 400 + 142.9 * 4.6 }
    const camera = { width: 1400, height: 800, pxPerMm: 4.6, yaw: 15, roll: -3, depth: 5, at }
    const { image: tilted, h: toImage } = render({ ...z18Look, bulls: true, face: { ...z18, bulls }, camera })
    const { toTarget } = defined(pickedScale(tilted, z18, faces))
    for (const { x, y } of bulls) {
      const p = applyMatrix(toTarget, project(toImage, { x: x.value, y: y.value }))
      expect(Math.hypot(p.x * 1000 - x.value, p.y * 1000 - y.value)).toBeLessThan(1)
    }
  })

  it('finds every bull on a photo of the whole sheet', () => {
    const whole = { width: 1400, height: 1100, pxPerMm: 2.9, tilt: 3, depth: 5, at: { x: 700, y: 550 } }
    const { image: sheet } = render({ ...z18Look, bulls: true, face: z18, camera: whole })
    expect(bullOutlines(defined(pickedScale(sheet, z18, faces)?.fit))).toHaveLength(2 * 36)
  })

  it('is the guess on a close photo of five bulls by its light centre, and a BDMP Nr. 6 may still be chosen', async () => {
    const bulls = defined(z18.bulls).slice(0, 5)
    const pxPerMm = 1400 / 285
    const at = { x: 700, y: 500 + 171.45 * pxPerMm }
    const camera = { width: 1400, height: 1000, pxPerMm, depth: 5, at }
    const { image: close } = render({ ...z18Look, bulls: true, face: { ...z18, bulls }, camera })
    const target = await detectTarget(close, { faces, holeDiameter: 0.0057 })
    expect(target).toMatchObject({ source: 'guessed', face: { id: z18.id } })
    expect(target.alternatives?.map((f) => f.id)).toContain('bdmp-nr6')
  })

  it('leaves the bull unknown on a photo of one bull alone', () => {
    const camera = { width: 1400, height: 800, pxPerMm: 14, depth: 5 }
    const { image: alone } = render({ ...z18Look, face: z18, camera })
    const fit = pickedScale(alone, z18)?.fit
    expect(fit?.approximate).toBe(false)
    expect(fit?.bull).toBeUndefined()
  })
})

describe('one-bull sheets pinned side by side', () => {
  const nr1 = faceById('bdmp-nr1-100m')
  const row = [-1, 0, 1].map((x) => [x, 0] as const)
  const long = [-2, -1, 0, 1, 2]
  // `d` mm from middle to middle; three at 400 mm passed for a BDMP Nr. 6, at 430 mm for a BDS Z18
  it.each([
    ['three in a row', 400, row],
    ['three in a row, further apart', 430, row],
    ['four in a block', 395, [0, 1].flatMap((y) => [0, 1].map((x) => [x, y] as const))],
    ['six in a block', 400, [0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x, y] as const))],
    // twice the spacing of the bulls of Nr. 1 for 50 m, four times that of Nr. 1 for 25 m
    ['four in a block with gaps', 552, [0, 1].flatMap((y) => [0, 1].map((x) => [x, y] as const))],
    ['six in a block with gaps', 660, [0, 1].flatMap((y) => [-1, 0, 1].map((x) => [x, y] as const))],
    ['ten in a block', 440, [0, 1].flatMap((y) => long.map((x) => [x, y] as const))],
  ] as const)('%s are no sheet of many bulls: a guess with a list, and the picked face stands', async (_, d, cells) => {
    const bulls = cells.map(([x, y]) => ({ x: { value: x * d }, y: { value: y * d } }))
    const [wide, high] = [Math.max(...cells.map(([x]) => Math.abs(x))), Math.max(...cells.map(([, y]) => y))]
    const pxPerMm = Math.min(1400 / (2 * wide * d + 400), 1000 / (high * d + 400))
    const at = { x: 700, y: 500 + (high / 2) * d * pxPerMm }
    const camera = { width: 1400, height: 1000, pxPerMm, depth: 5, at }
    const { image: photo } = render({ face: { ...nr1, bulls }, bulls: true, camera, line: 1.6 / pxPerMm, noise: 2 })
    const target = await detectTarget(photo, { faces, holeDiameter: 0.00782 })
    expect(target.source).toBe('guessed')
    expect(target.fit?.bull).toBeUndefined()
    // the face itself, or its twin of 3 % another size
    const offered = [target.face, ...(target.alternatives ?? [])].map((f) => f?.blackDiameter.value ?? 0)
    expect(offered.some((black) => Math.abs(black / nr1.blackDiameter.value - 1) < 0.05)).toBe(true)
    const picked = statedScale(photo, [nr1], { faces })
    expect(picked?.face?.id).toBe(nr1.id)
    expect(defined(picked).pxPerM / 1000 / pxPerMm).toBeCloseTo(1, 1)
  })
})

it('counts from the sheet centre on a photo of both bulls of issf-10m-moving-target', () => {
  const moving = faceById('issf-10m-moving-target')
  const camera = { width: 1200, height: 900, pxPerMm: 5, depth: 5 }
  const photo = render({ face: moving, bulls: true, camera, line: 0.3, noise: 2 })
  const scale = defined(pickedScale(photo.image, moving))
  for (const b of defined(moving.bulls)) {
    const at = applyMatrix(scale.toTarget, project(photo.h, { x: b.x.value, y: b.y.value }))
    expect(Math.hypot(at.x - b.x.value / 1000, at.y - b.y.value / 1000)).toBeLessThan(0.001)
  }
})

it('takes no scale from a dark disc for a picked face that has no black', () => {
  const lines = faceById('issf-50m-moving-target')
  expect(lines.blackDiameter.value).toBe(0)
  expect(pickedScale(image, lines, faces)).toBeUndefined()
  expect(statedScale(image, [lines], { faces, insist: true })).toBeUndefined()
})

it('refuses a picked face when another of the faces fits the photo clearly better', () => {
  const other = faceById('issf-300m-rifle')
  expect(pickedScale(image, other)?.fit?.approximate).toBe(false)
  expect(pickedScale(image, other, faces)).toBeUndefined()
  expect(pickedScale(image, face, faces)?.face?.id).toBe(face.id)
})

it('keeps the scale, with no marks, when the holes are too small to search for', async () => {
  const blank = { width: 400, height: 400, data: new Uint8ClampedArray(400 * 400 * 4).fill(240) }
  const target = await detectTarget(blank, { faces, holeDiameter: 0.001 })
  expect(target.pxPerM).toBeGreaterThan(0)
  const found = await detectHoles(blank, target, { holeDiameter: 0.001 })
  expect(found.marks).toEqual([])
})

it('finds small holes on a large photo with a fitted face, at the full size of the paper', async () => {
  // 14 px holes: the whole photo is reduced to 11 working px, where the model misses most
  const rifle = faceById('issf-50m-rifle')
  const d = 14 / 5
  const holes = Array.from({ length: 36 }, (_, i) => {
    const [a, r] = [(i / 36) * 2 * Math.PI, i % 2 ? 68 : 62]
    return { x: r * Math.cos(a), y: r * Math.sin(a), diameter: d }
  })
  const shot = render({
    face: rifle,
    camera: { width: 2000, height: 1500, pxPerMm: 5 },
    holes,
    holeGrey: 40,
    torn: true,
    noise: 3,
    sheet: { box: [-110, -110, 110, 110], background: 95 },
  }).image
  const target = await detectTarget(shot, { faces, holeDiameter: d / 1000 })
  expect(target.fit).toBeDefined()
  const model = { manifest, run: await onnxRun(modelBytes) }
  const found = await detectHoles(shot, target, { holeDiameter: d / 1000, model })
  const at = holes.map((q) => ({ x: q.x / 1000, y: q.y / 1000 }))
  expect(matchHoles(found.marks, at, d / 1000)).toEqual({ matched: 36, false: 0, missed: 0 })
  expect(found.marks.filter((m) => !m.sure).length).toBeLessThanOrEqual(1)
})

it('guesses a face picked by hole size when no hole lies in the black', async () => {
  // the print and noise of the empty black area gave a size, and with it a face at twice the scale
  const sheet = faceById('bdmp-nr1-50m')
  const [black, outer] = [sheet.blackDiameter.value / 2, defined(sheet.rings[0]).diameter.value / 2]
  const r = (black + outer) / 2
  const holes = [0.4, 1.4, 2.5, 3.7, 4.9, 5.8].map((a) => ({
    x: r * Math.cos(a),
    y: r * Math.sin(a),
    diameter: 7.82,
  }))
  const camera = { width: 2000, height: 1500, pxPerMm: (0.45 * 1500) / outer }
  const shot = render({ face: sheet, camera, line: 1, noise: 2, holes, holeGrey: 40 }).image
  const target = await detectTarget(shot, { faces, holeDiameter: 0.00782 })
  expect(target.source).toBe('guessed')
})

it('names the faces of the same ring pattern, so the caller can ask which one it is', async () => {
  const [small, large] = [faceById('bdmp-nr1-25m'), faceById('bdmp-nr1-50m')]
  const outer = defined(large.rings[0]).diameter.value / 2
  const camera = { width: 2000, height: 1500, pxPerMm: (0.45 * 1500) / outer }
  const shot = render({ face: large, camera, line: 1, noise: 2 }).image
  expect(pickedScale(shot, small, faces)?.alternatives?.map((f) => f.id)).toContain(large.id)
  const target = await detectTarget(shot, { faces })
  expect(target.source).toBe('guessed')
  expect([target.face, ...(target.alternatives ?? [])].map((f) => f?.id)).toEqual(
    expect.arrayContaining([small.id, large.id]),
  )
})

/** `n` of six holes of `drawn` mm in the black area of the face `id`, on a 2000 x 1500 px photo. */
function blackHoles(id: string, drawn: number, n = 6) {
  const sheet = faceById(id)
  const r = 0.3 * sheet.blackDiameter.value
  const holes = [0.4, 1.4, 2.5, 3.7, 4.9, 5.8]
    .slice(0, n)
    .map((a) => ({ x: r * Math.cos(a), y: r * Math.sin(a), diameter: drawn }))
  const pxPerMm = (0.45 * 1500) / (defined(sheet.rings[0]).diameter.value / 2)
  const camera = { width: 2000, height: 1500, pxPerMm }
  return { sheet, image: render({ face: sheet, camera, line: 0.3, noise: 2, holes, holeGrey: 205 }).image }
}

it('is not sure of a face picked by holes smaller than their bullet', async () => {
  // holes 15 % under the bullet fitted the BDMP Nr. 3, 18 % off, which was reported as detected
  const { sheet, image: shot } = blackHoles('bdmp-nr1-25m', 6.6)
  const target = await detectTarget(shot, { faces, holeDiameter: 0.00782 })
  expect([target.source, target.face?.id]).toEqual(['guessed', sheet.id])
})

it('finds small holes on a large photo with a scale set by hand, at the full size of the paper', async () => {
  const d = 14 / 5
  const holes = Array.from({ length: 36 }, (_, i) => {
    const [a, r] = [(i / 36) * 2 * Math.PI, i % 2 ? 68 : 62]
    return { x: r * Math.cos(a), y: r * Math.sin(a), diameter: d }
  })
  const shot = render({
    face: faceById('issf-50m-rifle'),
    camera: { width: 2000, height: 1500, pxPerMm: 5 },
    holes,
    holeGrey: 40,
    torn: true,
    noise: 3,
    sheet: { box: [-110, -110, 110, 110], background: 95 },
  })
  const at = (x: number) => project(shot.h, { x, y: 0 })
  const scale = measuredScale(at(-100), at(100), 0.2, at(0))
  const model = { manifest, run: await onnxRun(modelBytes) }
  const found = await detectHoles(shot.image, scale, { holeDiameter: d / 1000, model })
  const drawn = holes.map((q) => ({ x: q.x / 1000, y: q.y / 1000 }))
  expect(matchHoles(found.marks, drawn, d / 1000)).toEqual({ matched: 36, false: 0, missed: 0 })
  expect(found.marks.filter((m) => !m.sure).length).toBeLessThanOrEqual(1)
})

/** The marks of a stand-in model that finds nothing on the paper and, on the whole photo, one hole at `inset` px inside its right edge. */
async function wholeOnly(inset: number): Promise<number> {
  const shot = render(photoScene(face, 'whole', 4.5)).image
  const paper = paperOutline(shot)
  const x = Math.max(...paper.map((p) => p.x)) - inset
  let runs = 0
  const run: RunModel = async ({ dims }) => {
    const [rows, cols] = [defined(dims[2]) / 2, defined(dims[3]) / 2]
    const data = new Float32Array(cols * rows)
    runs += 1
    if (runs === 2) data[Math.floor(rows / 2) * cols + Math.floor((x / shot.width) * cols)] = 0.9
    return { data, dims: [1, 1, rows, cols] }
  }
  const target = await detectTarget(shot, { faces, holeDiameter: BULLET })
  expect(target.fit).toBeDefined()
  const found = await detectHoles(shot, target, { holeDiameter: BULLET, model: { manifest, run } })
  return found.marks.length
}

it("keeps a hole only the whole photo's run sees at the edge of the paper's outline, and no other inside it", async () => {
  // a 4.5 mm hole is 63 px across here
  expect(await wholeOnly(30)).toBe(1)
  expect(await wholeOnly(200)).toBe(0)
})

describe('a scale set by hand', () => {
  it('fits a picked face, also one the automatic search skips', () => {
    const picked = defined(pickedScale(image, { ...face, photoSearch: false }))
    expect(picked.fit?.approximate).toBe(false)
    const edge = applyMatrix(picked.toTarget, project(h, { x: 10, y: 0 }))
    expect(edge.x).toBeCloseTo(0.01, 3)
    expect(edge.y).toBeCloseTo(0, 3)
  })

  it('gives no scale for a picked face on a photo without a black area', () => {
    const blank = { width: 300, height: 300, data: new Uint8ClampedArray(300 * 300 * 4).fill(230) }
    expect(pickedScale(blank, face)).toBeUndefined()
  })

  it('scales by two points, y up from the centre, and finds the holes with it', async () => {
    const [a, b, centre] = [project(h, { x: -20, y: 0 }), project(h, { x: 20, y: 0 }), project(h, { x: 0, y: 0 })]
    const scale = measuredScale(a, b, 0.04, centre)
    const up = applyMatrix(scale.toTarget, { x: centre.x, y: centre.y - scale.pxPerM * 0.01 })
    expect(up.x).toBeCloseTo(0, 9)
    expect(up.y).toBeCloseTo(0.01, 9)
    const found = await detectHoles(image, scale, { holeDiameter: BULLET })
    expect(matchHoles(found.marks, truth, BULLET).matched).toBe(6)
  })

  it('refuses points or a length that give no scale', () => {
    const [p, q] = [
      { x: 1, y: 1 },
      { x: 5, y: 1 },
    ]
    expect(() => measuredScale(p, p, 0.1, p)).toThrow(RangeError)
    expect(() => measuredScale(p, q, 0, p)).toThrow(RangeError)
    expect(() => measuredScale(p, q, Number.NaN, p)).toThrow(RangeError)
  })
})

it('takes a blank sheet for A4 about its centre', async () => {
  // a 210 x 297 px white sheet on a dark table, 1 px per mm
  const [width, height] = [400, 400]
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const grey = x >= 95 && x < 305 && y >= 51 && y < 348 ? 240 : 40
      data.set([grey, grey, grey, 255], (y * width + x) * 4)
    }
  const target = await detectTarget({ width, height, data }, { faces })
  expect(target.source).toBe('paper')
  expect(target.paperEdge).toBe(true)
  expect(target.pxPerM).toBeCloseTo(1000, -1)
  const corner = applyMatrix(target.toTarget, { x: 305, y: 51 })
  expect(corner.x).toBeCloseTo(0.105, 2)
  expect(corner.y).toBeCloseTo(0.1485, 2)
})

/** A drawn photo of a face of the catalogue: 1200 x 900 px, its outer ring `fill` px in radius. */
const catalogueShot = (id: string, fill: number) => {
  const shown = faceById(id)
  const pxPerMm = fill / ((shown.rings[0]?.diameter.value ?? 0) / 2)
  return render({
    face: shown,
    camera: { width: 1200, height: 900, pxPerMm },
    line: 1.2 / pxPerMm,
    noise: 2,
  }).image
}

// faces the automatic search leaves out, each of which another face was certain for
it.each([
  ['nsra-1989-short-range-25-yd', 400], // ISSF 50 m rifle at 0.46 of the size
  ['issf-10m-moving-target', 400], // ISSF 10 m air rifle, same size, rings one value apart
])('is not certain of another face on a photo of %s without a group face', async (shown, fill) => {
  const target = await detectTarget(catalogueShot(shown, fill), { faces, holeDiameter: 0.00782 })

  expect(target.source).toBe('guessed')
  expect(target.alternatives?.map((f) => f.id)).toContain(shown)
})

it.each([
  ['bdmp-long-range', 'issf-25m-precision-50m-pistol', 405], // left out and clearly better
  ['dsu-b2', 'dsu-b4', 400], // left out and about as good
  ['bdmp-bisley-400yd', 'bdmp-bisley-300yd', 400],
  ['bdmp-bisley-500yd', 'issf-10m-air-rifle', 640], // no face of the search fits, the pick only weakly
])('is not certain of the pick on a photo of %s for a group naming %s', (shown, group, fill) => {
  const picked = pickedScale(catalogueShot(shown, fill), faceById(group), faces)

  expect(picked?.alternatives?.map((f) => f.id)).toContain(shown)
})

/** A 1 euro coin (23.25 mm) painted on `image` about (x, y) px: a gold rim round a silver core. */
const addEuro = ({ width, data }: RgbaImage, x: number, y: number, pxPerMm: number) => {
  const r = 11.625 * pxPerMm
  for (let dy = -Math.ceil(r); dy <= r; dy++)
    for (let dx = -Math.ceil(r); dx <= r; dx++) {
      const d = Math.hypot(dx, dy) / r
      if (d <= 1) data.set(d < 0.7 ? [190, 192, 194] : [204, 178, 102], 4 * ((y + dy) * width + x + dx))
    }
}

it.each(['bdmp-nr1-25m', 'bdmp-nr1-50m'])(
  'is certain of %s among equal ring ratios with a coin beside it',
  async (id) => {
    const shown = faceById(id)
    const pxPerMm = 600 / ((shown.rings[0]?.diameter.value ?? 0) / 2)
    const { image: photo } = render({
      face: shown,
      camera: { width: 2000, height: 1500, pxPerMm },
      line: 0.3,
      noise: 2,
    })
    addEuro(photo, 250, 250, pxPerMm)

    const target = await detectTarget(photo, { faces })

    expect([target.source, target.face?.id, target.alternatives]).toEqual(['detected', id, undefined])
  },
)

const squareShot = (id: string, pxPerMm: number, line: number) =>
  render({ face: faceById(id), camera: { width: 1600, height: 1200, pxPerMm }, line, noise: 2 }).image

describe('a picked face with a square black', () => {
  it('gets no scale from the black alone, which would be 17 % off', () => {
    expect(pickedScale(squareShot('bdmp-nr3', 13, 0.5), faceById('bdmp-nr3'))).toBeUndefined()
  })

  it('gets its scale from the rings', () => {
    const scale = pickedScale(squareShot('bdmp-nr4', 5, 1), faceById('bdmp-nr4'))
    expect((scale?.pxPerM ?? 0) / 5000).toBeCloseTo(1, 1)
  })
})

const ids = (list: readonly { id: string }[] | undefined) => list?.map((f) => f.id)
const stated = (photo: RgbaImage, ...said: string[]) => statedScale(photo, said.map(faceById), { faces })

it('statedScale guesses a card whose black area alone shows on the photo', () => {
  const card = faceById('bdmp-bc-1')
  const round = { ...card, rings: card.rings.filter((r) => r.shape !== 'square') }
  const photo = render({ face: round, camera: { width: 1200, height: 900, pxPerMm: 2.1 }, line: 0.6, noise: 2 })
  const scale = statedScale(photo.image, [card], { faces })
  expect([scale?.source, scale?.face?.id]).toEqual(['guessed', 'bdmp-bc-1'])
  expect(defined(scale).pxPerM / 2100).toBeCloseTo(1, 1)
  // a sure coin that gives another size wins
  addEuro(photo.image, 150, 150, 4.2)
  expect(stated(photo.image, card.id)).toBeUndefined()
})

const withRings = (id: string, ...diameters: number[]) => {
  const all = faceById(id)
  return { ...all, innerTen: undefined, rings: all.rings.filter((r) => diameters.includes(r.diameter.value)) }
}

const pistol = faceById('issf-25m-precision-50m-pistol')
const printed = { line: 0.6, noise: 2 }
// of the colour of the paper, on the edge of the black
const cards = [
  { x: 100, y: 0, width: 90, height: 150, grey: 226 },
  { x: -80, y: 80, width: 70, height: 60, grey: 226 },
]
const twoRings = withRings(pistol.id, 200, 100, 50)

it.each([
  ['its edge partly covered', { face: pistol, camera: { width: 1200, height: 900, pxPerMm: 3.2 }, marks: cards }],
  ['two rings in a close-up', { face: twoRings, camera: { width: 1100, height: 1000, pxPerMm: 4.4 } }],
])('gives the places of the holes on the face, though they are looked for without it, with %s', async (_, shown) => {
  const at = [
    [-20, 15],
    [12, 30],
    [30, -22],
    [-35, -30],
    [5, -8],
  ].map(([x = 0, y = 0]) => ({ x, y }))
  const holes = at.map((p) => ({ ...p, diameter: 9.03 }))
  const photo = render({ ...printed, ...shown, holes, holeGrey: 205, torn: true }).image
  const target = await detectTarget(photo, { faces })
  expect([target.source, target.holesBy?.fit]).toEqual(['guessed', undefined])
  const { marks } = await detectHoles(photo, target, { model: await bothModels() })
  for (const p of at)
    expect(Math.min(...marks.map((m) => Math.hypot(m.x * 1000 - p.x, m.y * 1000 - p.y)))).toBeLessThan(1.5)
})

it.each(['nra-b-6', 'issf-10m-air-rifle', 'issf-300m-rifle'])(
  'keeps all holes of a dark disc with %s picked, whatever size that gives them',
  async (id) => {
    const at = [
      [-30, 22],
      [18, 45],
      [45, -33],
      [-52, -45],
      [8, -12],
    ].map(([x = 0, y = 0]) => ({ x, y }))
    const photo = render({
      ...printed,
      face: withRings('nra-b-6', 203.2),
      camera: { width: 1200, height: 900, pxPerMm: 2.4 },
      holes: at.map((p) => ({ ...p, diameter: 7.6 })),
      holeGrey: 205,
      torn: true,
    }).image
    const picked = defined(statedScale(photo, [faceById(id)], { faces, insist: true }))
    const target = await withHoleScale(photo, picked, { faces })
    const { marks } = await detectHoles(photo, target, { model: await bothModels() })
    const toImage = invertMatrix(target.toTarget)
    const onPhoto = marks.map((m) => applyMatrix(toImage, m))
    for (const p of at)
      expect(Math.min(...onPhoto.map((q) => Math.hypot(q.x - 600 - 2.4 * p.x, q.y - 450 + 2.4 * p.y)))).toBeLessThan(5)
  },
)

describe('a black area that shows little of its face', () => {
  const covered = render({
    ...printed,
    face: pistol,
    camera: { width: 1200, height: 900, pxPerMm: 3.2 },
    marks: cards,
  }).image
  const closeUp = render({ ...printed, face: twoRings, camera: { width: 1100, height: 1000, pxPerMm: 4.4 } }).image

  it.each([
    ['its edge partly covered', covered, 3200],
    ['two rings in a close-up', closeUp, 4400],
  ])('is a guess, also when the user stated it, with %s', async (_, photo, pxPerM) => {
    const found = await detectTarget(photo, { faces })
    for (const scale of [found, defined(statedScale(photo, [pistol], { faces, insist: true }))]) {
      expect([scale.source, scale.face?.id, scale.weak]).toEqual(['guessed', pistol.id, true])
      expect(scale.pxPerM / pxPerM).toBeCloseTo(1, 1)
    }
  })

  it('gives no size for the holes where it is partly covered, even as that of a face that shows no more', async () => {
    const picked = defined(statedScale(covered, [faceById('bsb-biathlon')], { faces, insist: true }))
    expect(picked.hidden).toBe(true)
    expect((await withHoleScale(covered, picked, { faces })).holesBy).toBeDefined()
  })

  it('is no face with two rings while the photo could show more', async () => {
    const photo = render({ ...printed, face: twoRings, camera: { width: 1500, height: 1000, pxPerMm: 4 } }).image
    expect((await detectTarget(photo, { faces })).fit).toBeUndefined()
  })

  it('takes a dark disc for the black area only of a face the user picked on seeing the photo, as a guess', () => {
    const disc = withRings('nra-b-6', 203.2)
    const photo = render({ ...printed, face: disc, camera: { width: 1200, height: 900, pxPerMm: 1 } }).image
    expect(stated(photo, 'nra-b-6')).toBeUndefined()
    const picked = statedScale(photo, [faceById('nra-b-6')], { faces, insist: true })
    expect([picked?.source, picked?.weak, picked?.fit?.approximate]).toEqual(['guessed', true, true])
    expect(defined(picked).pxPerM / 1000).toBeCloseTo(1, 1)
  })

  it.each(['issf-10m-air-rifle', 'issf-25m-rapid-fire-pistol'])(
    'does not make %s out of the black area of a face that shows clearly',
    (id) => {
      const photo = catalogueShot(pistol.id, 400)
      expect(statedScale(photo, [faceById(id)], { faces, insist: true })).toBeUndefined()
    },
  )
})

it('statedScale takes no round paster for the black of a face whose black is higher than wide', () => {
  const oval = faceById('dsu-b5')
  const { blackDiameter, blackHeight } = oval
  const width = blackDiameter.value
  const straight = defined(blackHeight).value - width
  const grey = 40
  const marks = [
    { x: 0, y: straight / 2, width, height: width, grey, round: true },
    { x: 0, y: -straight / 2, width, height: width, grey, round: true },
    { x: 0, y: 0, width, height: straight, grey },
    { x: 110, y: -70, width: 25, height: 25, grey, round: true },
  ]
  const camera = { width: 1200, height: 900, pxPerMm: 3 }
  const photo = render({ face: oval, camera, black: grey, rings: false, marks, noise: 2 })
  expect(stated(photo.image, oval.id)).toBeUndefined()
  expect(statedScale(photo.image, [oval], { faces, insist: true })).toBeUndefined()
})

describe('statedScale', () => {
  it.each([400, 640])('is certain of the stated face and names its twin of another size, outer ring %i px', (fill) => {
    const scale = stated(catalogueShot('issf-50m-rifle', fill), 'issf-50m-rifle')
    expect([scale?.source, scale?.face?.id, ids(scale?.alternatives)]).toEqual([
      'detected',
      'issf-50m-rifle',
      ['nra-a-51'],
    ])
  })

  it.each([
    ['bdmp-long-range', 'issf-25m-precision-50m-pistol', 540],
    ['bdmp-bisley-400yd', 'bdmp-bisley-300yd', 400],
  ])(
    'is not certain when %s, another ring pattern than the stated %s, fits as well, unless the user insists',
    (shown, said, fill) => {
      const photo = catalogueShot(shown, fill)
      const scale = stated(photo, said)
      expect(statedScale(photo, [faceById(said)], { faces, insist: true })?.source).toBe('detected')
      expect(scale?.source).toBe('guessed')
      expect(ids(scale?.alternatives)).toContain(shown)
    },
  )

  it('refuses a stated face that another one outdoes, and guesses it when the user insists', () => {
    const photo = catalogueShot('issf-10m-air-rifle', 400)
    expect(stated(photo, 'bdmp-nr1-50m')).toBeUndefined()
    const scale = statedScale(photo, [faceById('bdmp-nr1-50m')], { faces, insist: true })
    expect([scale?.source, scale?.face?.id]).toEqual(['guessed', 'bdmp-nr1-50m'])
  })

  it('takes the face of the discipline that the photo shows, and guesses between two that are twins', () => {
    const photo = catalogueShot('issf-50m-rifle', 400)
    const one = stated(photo, 'issf-10m-air-rifle', 'issf-50m-rifle')
    expect([one?.source, one?.face?.id]).toEqual(['detected', 'issf-50m-rifle'])
    expect(stated(photo, 'nra-a-51', 'issf-50m-rifle')?.source).toBe('guessed')
  })

  it('gives way to a sure coin, which also rules out the twins it contradicts', () => {
    const pxPerMm = 600 / ((faceById('bdmp-nr1-50m').rings[0]?.diameter.value ?? 0) / 2)
    const camera = { width: 2000, height: 1500, pxPerMm }
    const photo = render({ face: faceById('bdmp-nr1-50m'), camera, line: 0.3, noise: 2 }).image
    expect(stated(photo, 'bdmp-nr1-25m')?.source).toBe('detected')
    addEuro(photo, 250, 250, pxPerMm)
    expect(stated(photo, 'bdmp-nr1-25m')).toBeUndefined()
    const right = stated(photo, 'bdmp-nr1-50m')
    expect(right?.source).toBe('detected')
    expect(ids(right?.alternatives) ?? []).not.toContain('bdmp-nr1-25m')
  })
})

it('offers a face of the same size with only the inner rings, and one with more that fits as well', async () => {
  const [issf, rifle] = [faceById('issf-25m-precision-50m-pistol'), faceById('bds-z21-25m-buechse')]
  const whole = await detectTarget(catalogueShot(issf.id, 400), { faces })
  expect([whole.source, whole.face?.id]).toEqual(['guessed', issf.id])
  expect(whole.alternatives?.map((f) => f.id)).toContain(rifle.id)
  // the paper is cut off outside the 6
  const pxPerMm = 440 / 140
  const camera = { width: 1200, height: 900, pxPerMm }
  const cut = await detectTarget(render({ face: rifle, camera, line: 0.5, noise: 2 }).image, { faces })
  expect([cut.face?.id, ...(cut.alternatives ?? []).map((f) => f.id)]).toEqual(
    expect.arrayContaining([issf.id, 'bds-z9-25m-kurzwaffe', rifle.id]),
  )
})

describe('the light centre of the BDS handgun face, whose rings are those of the ISSF one', () => {
  const [issf, z9] = ['issf-25m-precision-50m-pistol', 'bds-z9-25m-kurzwaffe']
  const holes = [
    { x: -22, y: 68, diameter: 9.03 },
    { x: -10, y: 47, diameter: 9.03 },
    { x: 14, y: -24, diameter: 9.03 },
    { x: 80, y: -2, diameter: 9.03 },
  ]
  const shot = (id: string) => {
    const camera = { width: 1200, height: 1200, pxPerMm: 2.2, tilt: 8, depth: 4 }
    return render({ face: faceById(id), camera, line: 0.5, noise: 2, holes, holeGrey: 110 }).image
  }
  const photos = new Map([issf, z9].map((id) => [id, shot(id)]))

  it.each([
    [z9, undefined],
    [z9, 0.00903],
    [issf, undefined],
    [issf, 0.00903],
  ])('tells %s with %s m stated, whichever of the two the user shoots, and offers the other', async (id, hole) => {
    const other = id === z9 ? issf : z9
    for (const prefer of [[], [other, id]]) {
      const target = await detectTarget(defined(photos.get(id)), { faces, holeDiameter: hole, prefer })
      expect([target.source, target.face?.id]).toEqual(['guessed', id])
      expect(ids(target.alternatives)).toContain(other)
    }
  })
})

describe('a centre sheet that ends at ring 6, on another target', () => {
  const [issf, z9, z21] = ['issf-25m-precision-50m-pistol', 'bds-z9-25m-kurzwaffe', 'bds-z21-25m-buechse']
  const common = [issf, z9, 'bdmp-nr5', z21]
  const shot = (whiteCentre: number) =>
    render({
      face: faceById(z21),
      camera: { width: 1200, height: 1200, pxPerMm: 3.2, tilt: 6, depth: 5 },
      line: 0.6,
      noise: 2,
      whiteCentre,
      sheet: { box: [-135, -135, 135, 135], background: 150 },
      holes: [
        { x: 30, y: 62, diameter: 9.03 },
        { x: -72, y: 12, diameter: 9.03 },
      ],
      holeGrey: 110,
    }).image

  it.each([
    ['black', 0, issf, issf],
    // a user who shoots Z21 gets it only where the photo shows its light centre
    ['light', 100, z9, z21],
  ])('with a %s centre is taken for the face with that centre more federations shoot', async (_, w, plain, rifle) => {
    const photo = shot(w)
    for (const holeDiameter of [undefined, 0.00903])
      for (const [prefer, first] of [
        [[], plain],
        [[z21, issf], rifle],
      ] as const) {
        const target = await detectTarget(photo, { faces, holeDiameter, common, prefer })
        expect([target.source, target.face?.id]).toEqual(['guessed', first])
        expect([target.face?.id, ...(ids(target.alternatives) ?? [])]).toEqual(expect.arrayContaining([issf, z21]))
      }
  })

  it('is no centre sheet where the photo shows both bulls of its sheet', async () => {
    const camera = { width: 1300, height: 1100, pxPerMm: 2, tilt: 4, roll: 2, depth: 5, at: { x: 375, y: 550 } }
    const { image: photo } = render({ face: faceById(z21), bulls: true, camera, line: 0.5, noise: 2 })
    const target = await detectTarget(photo, { faces, common })
    expect([target.face?.id, target.fit?.bullsSeen]).toEqual([z21, [0, 1]])
  })
})

describe('the preferred faces', () => {
  it('order a guess among twins and leave it a guess', async () => {
    const { image: photo } = blackHoles('oesb-100m', 7.82)
    const said = { faces, holeDiameter: 0.00782 }
    const plain = await detectTarget(photo, said)
    expect([plain.source, plain.face?.id]).toEqual(['guessed', 'oesb-100m'])
    const target = await detectTarget(photo, { ...said, prefer: ['issf-10m-air-rifle', 'bdmp-nr1-100m'] })
    expect([target.source, target.face?.id]).toEqual(['guessed', 'bdmp-nr1-100m'])
    expect(target.alternatives?.map((f) => f.id)).toContain('oesb-100m')
    expect(target.pxPerM / plain.pxPerM).toBeCloseTo(210 / 204, 2)
  })

  it('never make a face the guess that the automatic search leaves out', async () => {
    const photo = catalogueShot('issf-50m-rifle', 400)
    const target = await detectTarget(photo, { faces, prefer: ['nra-a-51'] })
    expect([target.source, target.face?.id]).toEqual(['guessed', 'issf-50m-rifle'])
    expect(target.alternatives?.map((f) => f.id)).toEqual(['nra-a-51'])
  })

  it('do not outweigh the size of the holes', async () => {
    const { sheet, image: shot } = blackHoles('bdmp-nr1-25m', 7.82)
    const target = await detectTarget(shot, { faces, holeDiameter: 0.00782, prefer: ['bdmp-nr1-50m'] })
    expect([target.source, target.face?.id]).toEqual(['guessed', sheet.id])
  })
})
