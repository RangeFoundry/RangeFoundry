import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { findFace } from '../src/face-search.ts'
import type { RgbaImage } from '../src/image.ts'
import { layoutOf, photoQuality, type QualityIssue, type TargetLayout } from '../src/photo-quality.ts'
import { photoScene } from './face-photos.ts'
import { faceById, faces, render, type Scene } from './face-render.ts'

// Photo quality on drawn photos: a clean photo of a face has no problem, and each degradation (blur, low light, a reflection, a shadow, a slant, a small target, a cut black area) is named.

const pistol = 'issf-25m-precision-50m-pistol'
const base = (id = pistol, kind: 'whole' | 'insert' = 'whole', bullet = 9) => photoScene(faceById(id), kind, bullet)

/** The face search as the app runs it, then the quality check at the scale of the drawn photo. */
function check(scene: Scene, bullet = 9, scale = 1): QualityIssue[] {
  const { image } = render(scene)
  const search = findFace(image, faces)
  const [fit] = search.fits
  return photoQuality({
    image,
    scale,
    black: search.black,
    holePx: fit && fit.pxPerMm * bullet,
  })
}

const problems = (issues: readonly QualityIssue[]) => issues.map((i) => i.problem)
const level = (issues: readonly QualityIssue[], problem: string) => issues.find((i) => i.problem === problem)?.level

describe('a clean photo', () => {
  for (const [id, bullet] of [
    [pistol, 9],
    ['issf-10m-air-rifle', 4.5],
    ['bdmp-nr1-100m', 7.62],
  ] as const)
    it(`of ${id} has no problem`, () => {
      expect(check(base(id, 'whole', bullet), bullet)).toEqual([])
    })

  it('of an insert card has no problem', () => {
    expect(check(base(pistol, 'insert'))).toEqual([])
  })
})

describe('a degraded photo', () => {
  it('that is out of focus is blurred', () => {
    expect(level(check({ ...base(), blur: 4 }), 'blur')).toBe('bad')
  })

  it('with grain alone is not blurred', () => {
    expect(problems(check({ ...base(), noise: 20 }))).not.toContain('blur')
  })

  it('in dim light has little contrast', () => {
    const issues = check({ ...base(), light: () => 0.2 })
    expect(level(issues, 'contrast')).toBe('bad')
  })

  it('with a reflection on the paper has glare', () => {
    const scene = {
      ...base(),
      light: (x: number, y: number) => (Math.hypot(x - 700, y - 450) < 160 ? 2.6 : 1),
    }
    expect(level(check(scene), 'glare')).toBe('bad')
  })

  it('with a shadow over one side has uneven light', () => {
    expect(level(check({ ...base(), light: (x: number) => (x < 600 ? 0.45 : 1) }), 'shadow')).toBe('bad')
  })

  it('taken at a steep slant is tilted', () => {
    const scene = base()
    const issues = check({ ...scene, camera: { ...scene.camera, tilt: 65 } })
    expect(issues).toContainEqual({ problem: 'tilt', level: 'bad', n: 65 })
  })

  it('with the target far away has too few pixels per hole', () => {
    const scene = base()
    const k = 0.25
    const { camera } = scene
    const small = {
      ...scene,
      camera: {
        ...camera,
        width: camera.width * k,
        height: camera.height * k,
        pxPerMm: camera.pxPerMm * k,
        at: camera.at && { x: camera.at.x * k, y: camera.at.y * k },
      },
    }
    const issues = check(small)
    // 9 mm at 0.32 px per mm
    expect(issues).toContainEqual({ problem: 'resolution', level: 'bad', n: 3 })
  })

  it('with the black area cut by the edge is badly framed', () => {
    const scene = base()
    const at = { x: scene.camera.width * 0.97, y: scene.camera.height / 2 }
    expect(problems(check({ ...scene, camera: { ...scene.camera, at } }))).toContain('framing')
  })
})

/** A photo of one grey. */
const flat = (width: number, height: number, grey: number): RgbaImage => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4).fill(grey),
})

describe('a photo without a black area', () => {
  it('of one grey shows no edge of a target or a hole', () => {
    const issues = photoQuality({ image: flat(900, 700, 128), scale: 1 })
    expect(level(issues, 'face')).toBe('bad')
  })

  it('that is dark is only a note while it may be a black target', () => {
    const issues = photoQuality({ image: flat(900, 700, 40), scale: 1 })
    expect(level(issues, 'exposure')).toBe('fair')
  })

  it('is judged on glare over the whole photo', () => {
    const image = flat(900, 700, 200)
    for (let y = 0; y < 700; y++) for (let x = 0; x < 180; x++) image.data.set([255, 255, 255, 255], (y * 900 + x) * 4)
    expect(level(photoQuality({ image, scale: 1 }), 'glare')).toBe('bad')
  })

  it('is judged on its size', () => {
    const issues = photoQuality({ image: flat(200, 150, 128), scale: 1 })
    expect(issues).toContainEqual({ problem: 'photoSize', level: 'bad', n: 200 })
  })

  it('names its size before it was resized', () => {
    const image = flat(800, 600, 128)
    expect(photoQuality({ image, scale: 4 })).toContainEqual({ problem: 'photoSize', level: 'bad', n: 200 })
    // enough px once resized, and more before
    expect(problems(photoQuality({ image, scale: 0.5 }))).not.toContain('photoSize')
    // few px now, enough before
    expect(problems(photoQuality({ image: flat(200, 150, 128), scale: 0.1 }))).not.toContain('photoSize')
  })

  it('shows no framing, tilt or uneven light', () => {
    const issues = photoQuality({ image: flat(1600, 1200, 128), scale: 1 })
    for (const problem of ['framing', 'tilt', 'shadow']) expect(problems(issues)).not.toContain(problem)
  })
})

/** A dark disc of radius 100 px on paper, edge blurred by a ramp of `ramp` px. */
function disc(ramp: number): RgbaImage {
  const size = 500
  const data = new Uint8ClampedArray(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const t = Math.min(1, Math.max(0, (Math.hypot(x - 250, y - 250) - 100) / ramp + 0.5))
      data.set([30 + 190 * t, 30 + 190 * t, 30 + 190 * t, 255], (y * size + x) * 4)
    }
  return { width: size, height: size, data }
}
/** An ellipse of radius `r` px, `dx` px beside the middle of the disc. */
const around = (r: number, dx = 0) => ({
  centreX: 250 + dx,
  centreY: 250,
  semiMajor: r,
  semiMinor: r,
  angle: 0,
})

describe('the edge of the black area', () => {
  it('is measured when the ellipse is off by a few px', () => {
    const issues = photoQuality({ image: disc(1.5), scale: 1, black: around(106, 4), holePx: 20 })
    expect(problems(issues)).not.toContain('blur')
  })

  it('is sharp for small holes too when each ray is moved to the edge it crosses', () => {
    const issues = photoQuality({ image: disc(1.5), scale: 1, black: around(100, 4), holePx: 12 })
    expect(problems(issues)).not.toContain('blur')
  })

  it('shows a soft edge off the same ellipse', () => {
    const issues = photoQuality({ image: disc(24), scale: 1, black: around(106, 4), holePx: 20 })
    expect(level(issues, 'blur')).toBe('bad')
  })
})

const [W, H, C] = [1200, 900, { x: 600, y: 450 }]
type Zone = { r: number; grey: number }
type Line = { r: number; w: number; grey: number }
type Pattern = {
  zones: Zone[]
  lines: Line[]
  holes: Array<{ x: number; y: number; grey: number }>
}

const edge = (d: number) => Math.min(1, Math.max(0, 0.5 + d / 1.5))
/** The grey of the pattern at (px, py) units, `zoom` px per unit, over paper of 226. */
function greyAt(p: Pattern, px: number, py: number, zoom: number): number {
  const r = Math.hypot(px, py)
  let v = 226
  for (const z of p.zones) v += (z.grey - v) * edge((z.r - r) * zoom)
  for (const l of p.lines) v += (l.grey - v) * edge((l.w / 2 - Math.abs(r - l.r)) * zoom)
  for (const h of p.holes) v += (h.grey - v) * edge((9 - Math.hypot(px - h.x, py - h.y)) * zoom)
  return v
}
/** The pattern drawn at `zoom` px per unit about `at`; `light` scales every grey. */
function draw(p: Pattern, { zoom = 1, at = C, light = 1 } = {}): RgbaImage {
  const data = new Uint8ClampedArray(W * H * 4)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = greyAt(p, (x - at.x) / zoom, (y - at.y) / zoom, zoom) * light
      data.set([v, v, v, 255], (y * W + x) * 4)
    }
  return { width: W, height: H, data }
}
const sharpAndLit = new Map<Pattern, RgbaImage>()
/** `draw(p)`, once per pattern: no check writes to the image. */
const drawn = (p: Pattern) => {
  if (!sharpAndLit.has(p)) sharpAndLit.set(p, draw(p))
  return sharpAndLit.get(p) as RgbaImage
}
const soft = async (image: RgbaImage, sigma: number): Promise<RgbaImage> => {
  const raw = { width: W, height: H, channels: 4 as const }
  const out = await sharp(Buffer.from(image.data), { raw }).blur(sigma).raw().toBuffer()
  return { width: W, height: H, data: new Uint8ClampedArray(out) }
}

const holes = (grey: number) =>
  [
    [60, 40],
    [-90, 70],
    [110, -80],
    [-40, -120],
  ].map(([x = 0, y = 0]) => ({ x, y, grey }))
const rings = (grey: number, ...radii: number[]) => radii.map((r) => ({ r, w: 3, grey }))
type Target = Pattern & { black?: number | undefined; dark: boolean }
const patterns = {
  'all black circles': {
    zones: [{ r: 300, grey: 30 }],
    lines: rings(190, 100, 200),
    holes: holes(120),
    black: 300,
    dark: true,
  },
  'a white target with thin rings': {
    zones: [],
    lines: rings(40, 60, 120, 180, 240, 300),
    holes: holes(80),
    dark: false,
  },
  'a plain white sheet with a few holes': { zones: [], lines: [], holes: holes(80), dark: false },
  'a mix of black and white zones': {
    zones: [
      { r: 300, grey: 30 },
      { r: 200, grey: 226 },
      { r: 100, grey: 30 },
    ],
    lines: rings(190, 250),
    holes: holes(120),
    black: 300,
    dark: true,
  },
} satisfies Record<string, Target>
const view = (p: Target, image: RgbaImage, layout?: TargetLayout): Parameters<typeof photoQuality>[0] => ({
  image,
  scale: 1,
  holePx: 18,
  layout,
  black:
    p.black === undefined
      ? undefined
      : {
          centreX: C.x,
          centreY: C.y,
          semiMajor: p.black,
          semiMinor: p.black,
          angle: 0,
        },
})

const ring = (fill?: 'black' | 'white') => (fill ? { fill } : {})

describe('a target of any pattern', () => {
  describe.each(Object.entries<Target>(patterns))('%s', (_, p) => {
    for (const layout of [undefined, { dark: p.dark }, { dark: undefined }])
      it(`gives no warning when sharp and lit (layout ${JSON.stringify(layout)})`, () => {
        expect(photoQuality(view(p, drawn(p), layout))).toEqual([])
      })

    it('is still caught when out of focus', async () => {
      expect(problems(photoQuality(view(p, await soft(drawn(p), 6))))).toContain('blur')
    })

    it('is still caught when underexposed', () => {
      const issues = photoQuality(view(p, draw(p, { light: 0.2 })))
      expect(problems(issues)).toContain(p.black ? 'contrast' : 'exposure')
    })
  })
})

describe('a photo without a sure face', () => {
  const unsure = (p: Target, image: RgbaImage) => ({ ...view(p, image), holePx: undefined })
  const dark = Object.entries<Target>(patterns).filter(([, p]) => p.black)

  it.each(Object.entries<Target>(patterns))('gets no hint when sharp and lit: %s', (_, p) => {
    expect(photoQuality(unsure(p, drawn(p)))).toEqual([])
  })

  it.each(dark)('is told as blurred by the edge of its black area: %s', async (_, p) => {
    expect(problems(photoQuality(unsure(p, await soft(drawn(p), 6))))).toEqual(['blur'])
    expect(problems(photoQuality(unsure(p, await soft(drawn(p), 1.5))))).toEqual([])
  })

  it('is not blurred when only its dark area is soft, as a shadow is', async () => {
    const [, p] = dark[0] ?? []
    if (!p) throw new Error('no pattern')
    const shadow = await soft(drawn({ ...p, lines: [], holes: [] }), 8)
    const print = drawn({ zones: [], lines: rings(40, 330, 345, 360), holes: [] })
    const data = shadow.data.map((v, i) => Math.min(v, print.data[i] ?? 255))
    expect(problems(photoQuality(unsure(p, { ...shadow, data })))).not.toContain('blur')
  })

  it('has no contrast to judge where the dark area may be a coin', () => {
    const [, p] = dark[0] ?? []
    if (!p) throw new Error('no pattern')
    const pale = drawn({ ...p, zones: [{ r: 300, grey: 170 }] })
    expect(problems(photoQuality(unsure(p, pale)))).toContain('contrast')
    expect(photoQuality({ ...unsure(p, pale), blackUnsure: true })).toEqual([])
  })

  it('is told as small also with a black area', () => {
    const p = patterns['all black circles']
    expect(photoQuality({ ...unsure(p, drawn(p)), scale: Math.max(W, H) / 300 })).toContainEqual({
      problem: 'photoSize',
      level: 'fair',
      n: 300,
    })
  })
})

describe('a selected target', () => {
  it('expects no black zone of a selected white target: a dark photo is bad', () => {
    const p = patterns['a plain white sheet with a few holes']
    const dark = draw(p, { light: 0.2 })
    expect(level(photoQuality(view(p, dark)), 'exposure')).toBe('fair')
    expect(level(photoQuality(view(p, dark, { dark: false })), 'exposure')).toBe('bad')
  })

  it('expects black zones of a selected black target: a photo filled by them is not dark', () => {
    // the center of an all black target: no paper in the frame, the black not found as an area
    const p = patterns['all black circles']
    const centre = draw({ ...p, zones: [{ r: 3000, grey: 30 }], lines: rings(190, 120, 260) })
    const view0 = { image: centre, scale: 1, holePx: 18 }
    expect(level(photoQuality(view0), 'exposure')).toBe('fair')
    expect(photoQuality({ ...view0, layout: { dark: true } })).toEqual([])
    const washed = draw({ ...p, zones: [{ r: 3000, grey: 165 }], lines: [] })
    expect(level(photoQuality({ ...view0, image: washed, layout: { dark: true } }), 'greyBlack')).toBe('bad')
  })

  it('reads the zone colors of a face record, or none', () => {
    expect(layoutOf({ rings: [ring('white'), ring('black')] })).toEqual({ dark: true })
    expect(layoutOf({ rings: [ring('white'), ring('white')] })).toEqual({ dark: false })
    expect(layoutOf({ rings: [ring(), ring('white')] })).toEqual({ dark: undefined })
  })
})

describe('a selected target of unknown extent', () => {
  const layout = { dark: true }
  const mix = patterns['a mix of black and white zones']
  const rimmed = { ...mix, black: undefined }

  it('shows only its center (a zoomed photo with the black area cut by the frame)', () => {
    const image = draw(mix, { zoom: 2 })
    const cut = {
      ...view(mix, image, layout),
      black: view(mix, image).black && {
        centreX: C.x,
        centreY: C.y,
        semiMajor: 600,
        semiMinor: 600,
        angle: 0,
      },
    }
    expect(photoQuality(cut)).toEqual([])
  })

  it('is cropped through its rings', () => {
    const image = draw(mix, { at: { x: 1000, y: 450 } })
    const crop = {
      ...view(mix, image, layout),
      black: { centreX: 1000, centreY: 450, semiMajor: 300, semiMinor: 300, angle: 0 },
    }
    expect(photoQuality(crop)).toEqual([])
    const white = patterns['a white target with thin rings']
    expect(photoQuality(view(white, draw(white, { at: { x: 1000, y: 700 } }), { dark: false }))).toEqual([])
    expect(photoQuality(view(rimmed, drawn(mix), layout))).toEqual([])
  })

  it('is the whole sheet with a small black area', () => {
    const image = draw(mix, { zoom: 0.5 })
    const full = {
      ...view(mix, image, layout),
      black: { centreX: C.x, centreY: C.y, semiMajor: 150, semiMinor: 150, angle: 0 },
      holePx: 9,
    }
    expect(photoQuality(full)).toEqual([])
  })
})

/** What the check says of a photo with the black area of `disc`. */
const checkDisc = (image: RgbaImage) => photoQuality({ image, scale: 1, black: around(100) })

describe('a photo with other things around the sheet', () => {
  type Colour = [number, number, number]
  const cream: Colour = [226, 216, 196]
  /** The disc on a sheet of `cream` that ends 135 px from its middle, on a table; `lit` changes the colour at a place. */
  function onTable(table: Colour, lit = (c: Colour, _x: number, _y: number): Colour => c): RgbaImage {
    const data = new Uint8ClampedArray(500 * 500 * 4)
    for (let y = 0; y < 500; y++)
      for (let x = 0; x < 500; x++) {
        const isSheet = Math.max(Math.abs(x - 250), Math.abs(y - 250)) < 135
        const isBlack = Math.hypot(x - 250, y - 250) < 100
        const own = isSheet ? cream : table
        data.set([...lit(isBlack ? [30, 30, 30] : own, x, y), 255], (y * 500 + x) * 4)
      }
    return { width: 500, height: 500, data }
  }
  const wood: Colour = [120, 80, 50]

  it('takes no table for a shadow, on one side or all around', () => {
    const half = onTable(cream)
    for (let y = 250; y < 500; y++)
      for (let x = 250; x < 500; x++) if (Math.max(x, y) >= 352) half.data.set([...wood, 255], (y * 500 + x) * 4)
    expect(checkDisc(half)).toEqual([])
    expect(checkDisc(onTable(wood))).toEqual([])
  })

  it('still sees a shadow on the sheet', () => {
    const shaded = onTable(wood, ([r, g, b], x) => (x < 250 ? [r * 0.5, g * 0.5, b * 0.5] : [r, g, b]))
    expect(level(checkDisc(shaded), 'shadow')).toBe('bad')
  })

  it('takes no white scan or border for a glare', () => {
    const scan = onTable([255, 255, 255], (c) => (c === cream ? [255, 255, 255] : c))
    scan.data.set(new Uint8ClampedArray(500 * 4 * 160).fill(200), 0)
    expect(problems(checkDisc(scan))).not.toContain('glare')
    const border = flat(900, 700, 200)
    for (let y = 0; y < 700; y++)
      for (let x = 0; x < 900; x++) if (x > 400 || y > 400) border.data.set([255, 255, 255, 255], (y * 900 + x) * 4)
    expect(problems(photoQuality({ image: border, scale: 1 }))).not.toContain('glare')
  })
})

describe('what is said, and how', () => {
  it('names the worst problem first', () => {
    // the notes of shape come before the light in the check
    const image = disc(1.5)
    for (let i = 0; i < image.data.length; i++) if (i % 4 !== 3) image.data[i] = (image.data[i] ?? 0) * 0.2
    const tilted = { ...around(100), semiMinor: 80 }
    expect(photoQuality({ image, scale: 1, black: tilted }).map((i) => i.level)).toEqual(['bad', 'fair'])
  })

  it('gives a hole its size on the photo, not on the resized image', () => {
    const sharpDisc = { image: disc(1.5), black: around(100), holePx: 20 }
    expect(photoQuality({ ...sharpDisc, scale: 1 })).toEqual([])
    expect(photoQuality({ ...sharpDisc, scale: 4 })).toEqual([{ problem: 'resolution', level: 'fair', n: 5 }])
  })

  it('says nothing about the size of a hole or a slightly soft edge without the scale of a face', () => {
    expect(photoQuality({ image: disc(6), scale: 1, black: around(100) })).toEqual([])
    expect(problems(photoQuality({ image: disc(6), scale: 4, black: around(100), holePx: 16 }))).toEqual([
      'blur',
      'resolution',
    ])
  })

  it('takes an image of one px and an ellipse without a size', () => {
    const none = { ...around(0), centreX: 0, centreY: 0 }
    for (const image of [flat(1, 1, 128), flat(1, 9, 128), flat(40, 30, 128)])
      for (const black of [undefined, none, { ...none, semiMajor: 5 }, { ...none, semiMajor: 5, semiMinor: 5 }])
        expect(() => photoQuality({ image, scale: 1, black, holePx: 5 })).not.toThrow()
  })
})
