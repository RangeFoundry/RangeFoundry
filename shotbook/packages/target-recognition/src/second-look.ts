/** A second look at very dark black, where a hole shows only a faint rim: the model runs once more there on raised values. */
import type { Point } from '@rangefoundry/shot-groups'
import { MAYBE_BELOW } from './confidence-tier.ts'
import { type HoleProposal, type Region, searchArea } from './hole-detection.ts'
import type { RgbaImage } from './image.ts'
import type { InferencePort, ProposalRequest, Proposals } from './inference-port.ts'
import { upperMedian } from './raster-ops.ts'

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the callers keep the index inside the image
const u8 = (a: Uint8ClampedArray, i: number) => a[i] as number

// Own rules, measured together: changing one takes a new measurement of them all. Lengths in hole diameters.
/** A place with a median brightness under this, of 255, is very dark. */
const DARK = 30
/** So many very dark cells, each one hole across, are worth the look. */
const CELLS = 20
/** The power the values are raised by, as shares of 255. */
const GAMMA = 0.5
/** A place nearer than this to a mark is the same hole. */
const APART = 0.5
/** The most confidence of an added mark: it is never sure. */
const UNSURE = MAYBE_BELOW - 0.001

/** The brightness (BT.709 luma) of the px at (x, y). */
function lumaAt({ width, data }: RgbaImage, x: number, y: number): number {
  const i = (y * width + x) * 4
  return 0.2126 * u8(data, i) + 0.7152 * u8(data, i + 1) + 0.0722 * u8(data, i + 2)
}

/** The median brightness of 5 x 5 px spread over the cell `across` px wide about `p`. */
function cellBrightness(image: RgbaImage, p: Point, across: number): number {
  const seen: number[] = []
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const [x, y] = [Math.round(p.x + (i * across) / 5), Math.round(p.y + (j * across) / 5)]
      if (x >= 0 && y >= 0 && x < image.width && y < image.height) seen.push(lumaAt(image, x, y))
    }
  return upperMedian(seen)
}

/** The box round the very dark cells `within` the searched area; undefined when they are too few. */
function darkBox(image: RgbaImage, holePx: number, within: (p: Point) => boolean): Region | undefined {
  const { width, height } = image
  const across = Math.max(1, holePx)
  let cells = 0
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let y = across / 2; y < height; y += across)
    for (let x = across / 2; x < width; x += across) {
      if (!within({ x, y }) || cellBrightness(image, { x, y }, across) >= DARK) continue
      cells++
      ;[left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)]
    }
  if (cells < CELLS) return undefined
  const [x, y] = [Math.max(0, left - across), Math.max(0, top - across)]
  return { x, y, width: Math.min(width, right + across) - x, height: Math.min(height, bottom + across) - y }
}

/** The median brightness of the paper 1 to 2 hole diameters round `p`. */
function brightnessRound(image: RgbaImage, p: Point, holePx: number): number {
  const reach = 2 * holePx
  const step = Math.max(1, Math.floor(holePx / 12))
  const seen: number[] = []
  for (let y = Math.max(0, Math.round(p.y - reach)); y <= Math.min(image.height - 1, p.y + reach); y += step)
    for (let x = Math.max(0, Math.round(p.x - reach)); x <= Math.min(image.width - 1, p.x + reach); x += step) {
      const r = Math.hypot(x - p.x, y - p.y)
      if (r >= holePx && r <= reach) seen.push(lumaAt(image, x, y))
    }
  return seen.length ? upperMedian(seen) : 255
}

function raised({ width, height, data }: RgbaImage): RgbaImage {
  const table = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * (v / 255) ** GAMMA)
  const out = new Uint8ClampedArray(data.length)
  // a loop, as `data.map` takes nine times as long
  for (let i = 0; i < data.length; i++) out[i] = u8(table, u8(data, i))
  return { width, height, data: out }
}

const centreOf = (p: HoleProposal): Point => p.centre ?? p

/** `found`, what `port` gave for `request`, with the holes only the second look sees on very dark black, none of them sure; `found` as it is where there is no such black or that run fails. */
export async function withSecondLook(
  port: InferencePort,
  request: ProposalRequest,
  found: Proposals,
): Promise<Proposals> {
  const { image } = request
  const holePx = request.expectedHoleDiameter * request.pxPerM
  const { within } = searchArea(request)
  const region = darkBox(image, holePx, within)
  // async, so that no memory for the raised copy is a failed run too
  const look = async () => region && port.propose({ ...request, image: raised(image), region })
  const again = await look().catch(() => undefined)
  if (!again) return found
  const isNew = (p: HoleProposal) => {
    const at = centreOf(p)
    const isApart = found.proposals.map(centreOf).every((q) => Math.hypot(at.x - q.x, at.y - q.y) >= APART * holePx)
    return isApart && within(p) && brightnessRound(image, at, holePx) < DARK
  }
  const added = again.proposals.filter(isNew).map((p) => ({ ...p, confidence: Math.min(p.confidence, UNSURE) }))
  // the surest first, as the caller promises
  return { ...found, proposals: [...found.proposals, ...added].toSorted((a, b) => b.confidence - a.confidence) }
}
