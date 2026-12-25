/** Which marks on a photo count as shots without a look: the edge of the paper and the scoring rings decide. */
import { applyMatrix, type Point } from '@rangefoundry/shot-groups'
import type { RgbaImage } from './image.ts'
import { insidePolygon } from './raster-ops.ts'
import type { FaceFit } from './target-face.ts'
import { paperEdge, paperOutline, paperSides } from './target-paper.ts'

/** Why no mark is sure at a place: `rings` off them, `paper` outside it, `left-out` past an edge of it that is sure. */
export type Off = 'rings' | 'paper' | 'left-out'

/** A mark in image px from the photo's edges. */
type Placed = Point & { sure: boolean; off?: Off | undefined }

// Own rules, chosen on labelled photos.
/** A mark belongs to the group up to this many hole diameters from one of it; the holes in the corners of a sheet lie 8 or more away. */
const IN_GROUP = 5
/** The holes in the corners of a sheet are no group. */
const CORNERS = 4
/** From this many sides on they are the paper's; a single one may be the edge of a shadow or a fold. */
const SURE_SIDES = 3

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** The bulls of the sheet, mm from the fitted one; undefined on a sheet of several when the photo does not tell which one that is. */
function bullsOf({ face, bull }: FaceFit): Point[] | undefined {
  const all = face.bulls?.map((b) => ({ x: b.x.value, y: b.y.value })) ?? []
  if (all.length < 2) return [{ x: 0, y: 0 }]
  const own = bull === undefined ? undefined : all[bull]
  return own && all.map((b) => ({ x: b.x - own.x, y: b.y - own.y }))
}

/** The marks, those not `within` only sure near a sure one that is. When half of more than `few` sure marks are not, what they should lie in was found wrong and tells nothing. */
function groupWithin<M extends Placed>(
  marks: readonly M[],
  within: (m: M) => boolean,
  { off, holePx, few = 0 }: { off: Off; holePx: number; few?: number },
): M[] {
  const sure = marks.filter((m) => m.sure)
  const group = sure.filter(within)
  if (sure.length > few && group.length <= sure.length / 2) return [...marks]
  const counts = (m: M) => within(m) || group.some((g) => apart(g, m) <= IN_GROUP * holePx)
  // a mark outside the paper is off the rings as well: the paper tells more
  return marks.map((m) => (counts(m) ? m : { ...m, sure: false, off: m.off === 'paper' ? m.off : off }))
}

/** Whether this many sides of the paper were found wrong, by the sure marks: with more past them than on the paper it is a full backstop only when all four sides hold a group. */
const foundWrong = (sides: number, { sure, past, inside }: { sure: number; past: number; inside: number }): boolean =>
  sure > CORNERS && past >= sure / 2 && (sides < 4 || inside <= CORNERS)

/**
 * The marks, those past the edge of the paper `left-out` when enough of it shows about a fitted face; past fewer sides one away from the group is not sure. One away from the group is not sure
 * off the rings (a pin, a staple, print), nor outside the outline of a paper whose edge is not sure.
 */
export function onTarget<M extends Placed>(
  image: RgbaImage,
  fit: FaceFit | undefined,
  marks: readonly M[],
  holePx: number,
): M[] {
  const bulls = fit && bullsOf(fit)
  if (!fit || !bulls) return inOutline(image, marks, holePx)
  const { toFace, pxPerMm, outer } = fit
  const reach = (n: Point) => outer + Math.max(...bulls.map((b) => b.x * n.x + b.y * n.y))
  const sides = paperSides(image, { toFace, pxPerMm, reach })
  const past = (m: M) => sides.some((s) => s.beyond(m, holePx / 2))
  const onRings = (p: Point) => bulls.some((b) => apart(applyMatrix(toFace, p), b) <= outer + holePx / pxPerMm / 2)
  const sure = marks.filter((m) => m.sure)
  const inside = sure.filter((m) => !past(m) && onRings(m)).length
  const wrong = foundWrong(sides.length, { sure: sure.length, past: sure.filter(past).length, inside })
  const sureSides = sides.length >= SURE_SIDES
  const out = sureSides && !wrong ? marks.filter(past) : []
  const rest = marks.filter((m) => !out.includes(m))
  const onPaper = sureSides ? rest : groupWithin(rest, (m) => !past(m), { off: 'paper', holePx, few: CORNERS })
  const placed = groupWithin(onPaper, onRings, { off: 'rings', holePx, few: CORNERS })
  return [
    // four sides leave nothing to the outline
    ...(sides.length === 4 && !wrong ? placed : inOutline(image, placed, holePx)),
    ...out.map((m) => ({ ...m, sure: false, off: 'left-out' as const })),
  ]
}

/** The marks, one outside the paper's outline only sure in the group. */
function inOutline<M extends Placed>(image: RgbaImage, marks: readonly M[], holePx: number): M[] {
  const outline = paperOutline(image)
  if (!paperEdge(outline, image.width, image.height)) return [...marks]
  return groupWithin(marks, (m) => insidePolygon(m, outline), { off: 'paper', holePx })
}
