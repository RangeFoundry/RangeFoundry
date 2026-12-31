/** Which marks lie on the printed centre of a bull that no shot hit: it looks like the centres of other bulls without a mark. */
import { applyMatrix, inv3, type Matrix, type Point } from '@rangefoundry/shot-groups'
import { boxBlur } from './blob-detector.ts'
import type { RgbaImage } from './image.ts'
import { bullCentres, type FaceFit } from './target-face.ts'

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the loop bounds keep the index in range
const at = (a: ArrayLike<number>, i: number) => a[i] as number

// Lengths in hole diameters, measured together.
/** A mark on the print lies this near the centre. */
const NEAR = 0.1
/** A bull with a mark nearer than this to its centre may be hit there. */
const FREE = 1
/** The patch compared reaches this far on each side of the centre. */
const AROUND = 1.25
/** Two centres correlate at least so much when they show the same. */
const ALIKE = 0.8
/** So many other bulls must look the same: never those with a mark, as shots in the centre look alike too. */
const OTHERS = 2
/** Samples along a side of a patch, and how many of them two patches may be shifted. */
const N = 25
const SHIFT = 2

type Patch = Float32Array

/** The brightness (green) about the face point `c`, `reach` mm to each side, a little blurred; undefined where it leaves the photo. */
function patchAt({ width, height, data }: RgbaImage, toImage: Matrix, c: Point, reach: number): Patch | undefined {
  const out = new Float32Array(N * N)
  for (let i = 0; i < out.length; i++) {
    const [across, up] = [(i % N) / (N - 1), Math.floor(i / N) / (N - 1)]
    const p = applyMatrix(toImage, { x: c.x + (2 * across - 1) * reach, y: c.y + (2 * up - 1) * reach })
    const [x, y] = [Math.floor(p.x), Math.floor(p.y)]
    if (!(x >= 0 && y >= 0 && x < width && y < height)) return undefined
    out[i] = at(data, 4 * (y * width + x) + 1)
  }
  boxBlur(out, { w: N, h: N, r: 1 }, new Float32Array(N * N), out)
  return out
}

/** The correlation of the middle of `a` with that of `b` shifted by (dx, dy); 0 where one is all of one colour. */
function correlation(a: Patch, b: Patch, dx: number, dy: number): number {
  let [n, sa, sb, aa, bb, ab] = [0, 0, 0, 0, 0, 0]
  for (let y = SHIFT; y < N - SHIFT; y++)
    for (let x = SHIFT; x < N - SHIFT; x++) {
      const [p, q] = [at(a, y * N + x), at(b, (y + dy) * N + x + dx)]
      n++
      sa += p
      sb += q
      aa += p * p
      bb += q * q
      ab += p * q
    }
  const spread = (aa - (sa * sa) / n) * (bb - (sb * sb) / n)
  return spread > 1e-6 ? (ab - (sa * sb) / n) / Math.sqrt(spread) : 0
}

/** Whether the two show the same: the places of the bulls are off by a little. */
function isAlike(a: Patch, b: Patch): boolean {
  for (let dy = -SHIFT; dy <= SHIFT; dy++)
    for (let dx = -SHIFT; dx <= SHIFT; dx++) if (correlation(a, b, dx, dy) >= ALIKE) return true
  return false
}

/** Those of `marks` (image px) that are not sure and lie on a printed centre; none unless the photo tells the places of several bulls. */
export function onPrintedCentre<M extends Point & { sure: boolean }>(
  image: RgbaImage,
  fit: FaceFit | undefined,
  marks: readonly M[],
  holePx: number,
): Set<M> {
  const toImage = fit && inv3(fit.toFace)
  if (!toImage) return new Set()
  const bulls = bullCentres(fit).map((c) => ({ c, onPhoto: applyMatrix(toImage, c) }))
  if (bulls.length <= OTHERS) return new Set()
  const far = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y) / holePx
  const look = (c: Point) => patchAt(image, toImage, c, (AROUND * holePx) / fit.pxPerMm)
  const free = bulls
    .filter(({ onPhoto }) => marks.every((m) => far(m, onPhoto) > FREE))
    .flatMap(({ c }) => look(c) ?? [])
  const isPrint = (m: M) => {
    const bull = m.sure ? undefined : bulls.find(({ onPhoto }) => far(m, onPhoto) < NEAR)
    const own = bull && look(bull.c)
    return own !== undefined && free.filter((other) => isAlike(own, other)).length >= OTHERS
  }
  return new Set(marks.filter(isPrint))
}
