import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyMatrix, invertMatrix, type Point } from '@rangefoundry/shot-groups'
import { describe, expect, it } from 'vitest'
import { onnxRun } from '../scripts/holdout-gate.mts'
import { detectHoles, detectTarget, type Mark, measuredScale, pickedScale, statedScale } from '../src/detect.ts'
import { type Off, onTarget } from '../src/mark-place.ts'
import { modelManifest } from '../src/model-manifest.ts'
import { defined } from './defined.ts'
import { type Camera, faceById, faces, render } from './face-render.ts'

const modelDir = join(import.meta.dirname, '..', 'model')
const manifest = modelManifest.parse(JSON.parse(readFileSync(join(modelDir, 'hole-model-0.4.0-a.json'), 'utf8')))
const model = { manifest, run: await onnxRun(readFileSync(join(modelDir, manifest.file.name))) }

// mm from the centre of a 170 x 170 mm sheet whose outer ring has a radius of 77.75 mm
const shots: Point[] = [
  { x: 10, y: 8 },
  { x: -14, y: 12 },
  { x: 18, y: -13 },
  { x: -7, y: -18 },
  { x: 5, y: 23 },
]
const backstop: Point[] = [
  { x: 105, y: 40 },
  { x: 112, y: 35 },
  { x: 101, y: -30 },
  { x: -108, y: 20 },
  { x: -104, y: -45 },
  { x: 20, y: 93 },
  { x: -100, y: 70 },
  { x: 98, y: -70 },
]
const pin = { x: 77, y: 77 }
const miss = { x: -79, y: -72 }

const pistol = faceById('issf-10m-air-pistol')

type Extras = { pins?: readonly Point[]; misses?: readonly Point[]; camera?: Partial<Camera> }

/** A 10 m air pistol sheet on a dark backstop, with 4.5 mm holes at these places, dark ones on the paper at `misses` and dark round pins of that size. */
const sheet = (holes: readonly Point[], { pins = [], misses = [], camera = {} }: Extras = {}) =>
  render({
    face: pistol,
    camera: { width: 1200, height: 900, pxPerMm: 4.5, depth: 5, ...camera },
    line: 0.3,
    noise: 2,
    holes: [...holes.map((p) => ({ ...p, diameter: 4.5 })), ...misses.map((p) => ({ ...p, diameter: 4.5, grey: 25 }))],
    holeGrey: 205,
    torn: true,
    marks: pins.map((p) => ({ ...p, width: 4.5, height: 4.5, grey: 25, round: true })),
    sheet: { box: [-85, -85, 85, 85], background: 95 },
  }).image

type Spot = Point & { sure: boolean; name: string; off?: Off | undefined }

const near = (marks: readonly Mark[], p: Point) =>
  marks.filter((m) => Math.hypot(m.x * 1000 - p.x, m.y * 1000 - p.y) < 2.25)

async function searched(image: ReturnType<typeof sheet>, holeDiameter: number) {
  const target = defined(statedScale(image, [pistol], { faces: [pistol] }))
  return detectHoles(image, target, { holeDiameter, model })
}

describe('a wrong cartridge', () => {
  const image = sheet(shots)

  it('finds the 4.5 mm holes of an air pistol with 9 mm Luger stated, each once, and tells their size', async () => {
    const found = await searched(image, 0.00903)
    expect([found.size, found.sizeClear]).toEqual([0.0045, true])
    expect(shots.map((p) => near(found.marks, p).length)).toEqual(shots.map(() => 1))
    expect(found.marks).toHaveLength(shots.length)
    expect(found.marks.every((m) => Math.abs(m.diameter - 0.0045) < 1e-9)).toBe(true)
  })

  it('runs the model on each area at each size once', async () => {
    const seen: string[] = []
    const run: typeof model.run = (input) => {
      seen.push(`${input.dims.join(' ')} ${input.data.reduce((sum, v, i) => sum + v * ((i % 97) + 1), 0)}`)
      return model.run(input)
    }
    const target = defined(statedScale(image, [pistol], { faces: [pistol] }))
    const found = await detectHoles(image, target, { holeDiameter: 0.00903, model: { manifest, run } })
    expect(found.size).toBe(0.0045)
    expect(new Set(seen).size).toBe(seen.length)
  })

  it('tells no size with the right cartridge', async () => {
    const found = await searched(image, 0.0045)
    expect(found.size).toBeUndefined()
    expect(shots.map((p) => near(found.marks, p).length)).toEqual(shots.map(() => 1))
  })
})

it('finds the holes by the photo when the scale is far off, whatever bullet is stated, unless its size is exact', async () => {
  const image = sheet(shots)
  // 4.5 px per mm, taken for 10
  const scale = measuredScale({ x: 0, y: 450 }, { x: 1000, y: 450 }, 0.1, { x: 600, y: 450 })
  const at = shots.map((p) => ({ x: p.x * 0.45, y: p.y * 0.45 }))
  let runs = 0
  const run: typeof model.run = (input) => {
    runs += 1
    return model.run(input)
  }
  const hits = async (holeDiameter: number | undefined, exact?: boolean) => {
    const { marks } = await detectHoles(image, scale, { holeDiameter, exact, model: { manifest, run } })
    return at.map((p) => marks.filter((m) => Math.hypot(m.x * 1000 - p.x, m.y * 1000 - p.y) < 1).length)
  }
  for (const bullet of [undefined, 0.0045, 0.00903]) expect(await hits(bullet)).toEqual(shots.map(() => 1))
  runs = 0
  expect(await hits(0.002025, true)).toEqual(shots.map(() => 1))
  expect(runs).toBe(2)
})

it('tells no size when nothing is stated and the model sees nothing', async () => {
  const image = sheet([])
  const target = defined(statedScale(image, [pistol], { faces: [pistol] }))
  const run: typeof model.run = async (input) => {
    const { data, dims } = await model.run(input)
    return { data: data.map(() => 0), dims }
  }
  const found = await detectHoles(image, target, { model: { manifest, run } })
  expect([found.marks, found.size, found.sizeClear]).toEqual([[], undefined, undefined])
})

it('settles which of two faces of the same rings a guess is about by the size of the holes', async () => {
  const [small, large] = [faceById('bdmp-nr1-25m'), faceById('bdmp-nr1-50m')]
  const outer = defined(large.rings[0]).diameter.value / 2
  const r = 0.3 * large.blackDiameter.value
  const holes = [0.4, 1.4, 2.5, 3.7, 4.9].map((a) => ({ x: r * Math.cos(a), y: r * Math.sin(a), diameter: 7.82 }))
  const { image } = render({
    face: large,
    camera: { width: 1600, height: 1200, pxPerMm: 540 / outer },
    line: 0.5,
    noise: 2,
    holes,
    holeGrey: 205,
    torn: true,
  })
  const guess = { ...defined(pickedScale(image, small)), alternatives: [large] }
  const found = await detectHoles(image, guess, { holeDiameter: 0.00782, model })
  expect(found.size).toBeUndefined()
  expect(found.target?.face?.id).toBe(large.id)
  expect(found.target?.alternatives?.map((f) => f.id)).toEqual([small.id])
  expect(holes.map((h) => near(found.marks, h).length)).toEqual(holes.map(() => 1))
})

describe('a centre sheet with a light middle, pasted on another target and shot with 9 mm', () => {
  const face = faceById('bds-z9-25m-kurzwaffe')
  const places = [
    { x: -22, y: 68 },
    { x: -10, y: 40 },
    { x: 35, y: 12 },
    { x: -11, y: -13 },
    { x: 80, y: -2 },
  ]
  // the thin lines on the light middle are lost, which leaves the rings 8, 6 and 5: those of the PL12 fit as well
  const { innerTen: _, ...rest } = face
  const shown = { ...rest, rings: face.rings.filter((r) => r.diameter.value > 50) }

  it.each([
    [undefined, 0.00903],
    [0.00903, undefined],
  ])('is not taken for the PL12, with %s m stated', async (holeDiameter, size) => {
    const { image } = render({
      face: shown,
      camera: { width: 1200, height: 1200, pxPerMm: 600 / 136, tilt: 3, depth: 5 },
      line: 0.5,
      noise: 2,
      holes: places.map((p) => ({ ...p, diameter: 8 })),
      holeGrey: 110,
      torn: true,
    })
    const target = await detectTarget(image, { faces, holeDiameter })
    const offered = [target.face, ...(target.alternatives ?? [])].map((f) => f?.id)
    expect(offered).toEqual(
      expect.arrayContaining([face.id, 'issf-25m-precision-50m-pistol', 'bds-z21-25m-buechse', 'nsra-pistol-pl12']),
    )
    const found = await detectHoles(image, target, { holeDiameter, model })
    expect((found.target ?? target).face?.id).toBe(face.id)
    expect(found.size).toBe(size)
    expect(places.map((p) => near(found.marks, p).length)).toEqual(places.map(() => 1))
  })
})

describe('a centre sheet that ends at ring 6, with holes only the model sees', () => {
  const [issf, z9, z21] = ['issf-25m-precision-50m-pistol', 'bds-z9-25m-kurzwaffe', 'bds-z21-25m-buechse']
  const places = [
    { x: 30, y: 62 },
    { x: -72, y: 12 },
    { x: -22, y: 68 },
    { x: -10, y: 40 },
  ]
  const shot = (whiteCentre: number) =>
    render({
      face: faceById(z21),
      camera: { width: 800, height: 800, pxPerMm: 2.6, tilt: 4, depth: 5 },
      line: 0.6,
      noise: 2,
      whiteCentre,
      sheet: { box: [-135, -135, 135, 135], background: 150 },
      holes: places.map((p) => ({ ...p, diameter: 9.03 })),
      holeGrey: 60,
      torn: true,
    }).image

  // a user who shoots Z21 gets it only where the photo shows its light centre
  it.each([
    ['black', 0, issf, issf],
    ['light', 100, z9, z21],
  ])(
    'with a %s centre is the common face with that centre, also once the holes tell the size',
    async (_, white, plain, rifle) => {
      const image = shot(white)
      for (const [prefer, first] of [
        [[], plain],
        [[z21, issf], rifle],
      ] as const) {
        // the catalogue lists Z21 before the ISSF face
        const target = await detectTarget(image, { faces, common: [issf, z9, 'bdmp-nr5', z21], prefer })
        // not the Nr. 5 of the same rings, whose light centre is half as wide
        expect(target.face?.id).toBe(first)
        const found = await detectHoles(image, target, { model })
        expect((found.target ?? target).face?.id).toBe(first)
        // the photo tells 9.03 mm from its neighbour 7.82 mm only roughly
        expect([0.00782, 0.00903]).toContain(found.size)
      }
    },
    // two searches of the whole catalogue with the model at every size, also on a busy computer
    90_000,
  )
})

it('leaves out the holes in the backstop, also more than on the target, a pin in the corner and a clear miss on the paper, but tells them', async () => {
  const found = await searched(sheet([...shots, ...backstop], { pins: [pin], misses: [miss] }), 0.0045)
  const out = [...backstop, pin, miss]
  expect(out.flatMap((p) => near(found.marks, p))).toEqual([])
  expect(out.map((p) => near(found.beside.marks, p).map((m) => m.sure))).toEqual(out.map(() => [false]))
  expect(found.beside.marks).toHaveLength(out.length)
  // those in the backstop are no shots at this target; a round pin may look like a miss or not
  const isMiss = (p: Point) => near(found.beside.marks, p).some((m) => m.clearMiss)
  expect([...backstop, miss].map(isMiss)).toEqual([...backstop.map(() => false), true])
  expect(shots.map((p) => near(found.marks, p).map((m) => m.sure))).toEqual(shots.map(() => [true]))
})

it('leaves what is off the rings to check where the fit of the face is not sure', async () => {
  const image = sheet(shots, { pins: [pin], misses: [miss] })
  const target = defined(statedScale(image, [pistol], { faces: [pistol] }))
  const rough = { ...target, fit: { ...defined(target.fit), approximate: true } }
  const found = await detectHoles(image, rough, { holeDiameter: 0.0045, model })
  expect([pin, miss].map((p) => near(found.marks, p).map((m) => m.sure))).toEqual([[false], [false]])
  expect(found.beside.marks).toEqual([])
})

/** The model, with a second, weaker peak this many cells beside each clear one: a cell is an eighth of a hole. */
const doubled =
  (cells: number): typeof model.run =>
  async (input) => {
    const { data, dims } = await model.run(input)
    const width = defined(dims.at(-1))
    const heat = Float32Array.from(data)
    const top = (i: number) =>
      [1, width - 1, width, width + 1].every((k) => defined(data[i]) >= Math.max(data[i - k] ?? 0, data[i + k] ?? 0))
    for (const [i, v] of [...data.entries()].filter(([k, value]) => value >= 0.6 && top(k))) {
      for (const y of [-width, 0, width]) heat.fill(0.5 * v, i + y + 1, i + y + cells + 2)
      heat[i + cells] = 0.9 * v
    }
    return { data: heat, dims }
  }

it('counts two marks on one hole once, and two holes that overlap twice', async () => {
  const image = sheet(shots)
  const target = defined(statedScale(image, [pistol], { faces: [pistol] }))
  const marksWith = async (cells: number) =>
    (await detectHoles(image, target, { holeDiameter: 0.0045, model: { manifest, run: doubled(cells) } })).marks
  const [one, two] = [await marksWith(2), await marksWith(4)]
  expect(shots.map((p) => near(one, p).length)).toEqual(shots.map(() => 1))
  expect(two).toHaveLength(2 * shots.length)
})

/** Sure marks at these places of the sheet, as `onTarget` leaves them. */
function placedOn(image: ReturnType<typeof sheet>, holes: readonly Point[]): Spot[] {
  const { fit } = defined(statedScale(image, [pistol], { faces: [pistol] }))
  const px = (p: Point) => applyMatrix(invertMatrix(defined(fit).toFace), p)
  const marks = holes.map((p) => ({ ...px(p), sure: true, name: 'shot' }))
  return onTarget<Spot>(image, fit, marks, 4.5 * 4.5)
}

/** The marks left out with so many shots on the rings and so many past the paper. */
const leftOut = (on: number, past: number): Spot[] =>
  placedOn(sheet([]), [...shots.slice(0, on), ...backstop.slice(0, past)]).filter((m) => m.off === 'left-out')

// the sheet hangs on a larger card, or the edge is that of something printed: most holes then lie past it
describe('an edge of the paper found wrong', () => {
  it('takes no shot away when more lie past it than the few on the rings', () => {
    const placed = placedOn(sheet([]), [...shots.slice(0, 4), ...backstop.slice(0, 5)])
    expect(placed.map((m) => [m.sure, m.off])).toEqual(placed.map(() => [true, undefined]))
    expect(placed).toHaveLength(9)
  })

  it('takes none away either with one side off the photo, when half lie past the others', () => {
    const image = sheet([], { camera: { width: 1000, at: { x: 640, y: 450 } } })
    const placed = placedOn(image, [...shots, ...backstop.filter((p) => p.x < 40), { x: -110, y: 0 }, { x: 0, y: -93 }])
    expect(placed.filter((m) => m.off === 'left-out')).toEqual([])
    expect(placed).toHaveLength(11)
  })

  it('is one from as many shots past it as on the rings, and none with fewer', () => {
    expect(leftOut(3, 3)).toEqual([])
    expect(leftOut(4, 3)).toHaveLength(3)
  })
})

describe('the likely missed holes', () => {
  it('have the size of the marks, not the stated one', async () => {
    // the model answers so weakly on the right half that it marks none of the three holes there
    const run: typeof model.run = async (input) => {
      const { data, dims } = await model.run(input)
      const width = defined(dims.at(-1))
      return { dims, data: Float32Array.from(data, (v, i) => (i % width > width / 2 ? 0.42 * v : v)) }
    }
    const image = sheet(shots)
    const target = defined(statedScale(image, [pistol], { faces: [pistol] }))
    const found = await detectHoles(image, target, { holeDiameter: 0.00903, model: { manifest, run } })
    expect(found.size).toBe(0.0045)
    const right = shots.filter((p) => p.x > 0)
    expect(right.map((p) => [near(found.marks, p).length, near(found.missed, p).length])).toEqual(
      right.map(() => [0, 1]),
    )
    expect(found.missed.every((m) => !m.sure && Math.abs(m.diameter - 0.0045) < 1e-9)).toBe(true)
  })

  it('are left out past the paper, and off where a sure mark would not count', () => {
    const image = sheet(shots)
    const { fit } = defined(statedScale(image, [pistol], { faces: [pistol] }))
    const px = (p: Point) => applyMatrix(invertMatrix(defined(fit).toFace), p)
    const sure = shots.map((p) => ({ ...px(p), sure: true, name: 'shot' }))
    const spots = { backstop: { x: 105, y: 40 }, pin, rings: { x: 30, y: 5 } }
    const weak = Object.entries(spots).map(([name, p]) => ({ ...px(p), sure: false, name }))
    const placed = onTarget<Spot>(image, fit, [...sure, ...weak], 4.5 * 4.5).filter((m) => m.name !== 'shot')
    expect(placed.map((m) => [m.name, m.off])).toEqual([
      ['pin', 'rings'],
      ['rings', undefined],
      ['backstop', 'left-out'],
    ])
  })
})
