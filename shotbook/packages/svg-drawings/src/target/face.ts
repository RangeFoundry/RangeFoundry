/** A point: x right, y up. */
interface Point {
  x: number
  y: number
}

/** A length of a face, mm. */
export interface FaceLength {
  value: number
}

export type FaceColour = 'black' | 'white' | 'green'

/** A scoring ring, or a zone of another shape; `line` where the rules give its line a colour. */
export interface FaceRing {
  value: number
  diameter: FaceLength
  height?: FaceLength
  shape?: 'circle' | 'square' | 'stadium' | 'arch'
  fill?: FaceColour
  line?: FaceColour
}

/** A printed shape that scores nothing, such as an aiming mark: a disc, a rectangle, a stadium or a triangle on its point; `x` and `y` are its centre from the point shots count from. */
export interface FaceMark {
  x: FaceLength
  y: FaceLength
  width: FaceLength
  height?: FaceLength
  shape?: 'square' | 'stadium' | 'triangle'
  fill: FaceColour
}

/** What a drawing needs of a target face: rings from the largest in, the black, the bull centres and the paper. */
export interface PrintedFace {
  rings: readonly FaceRing[]
  innerTen?: { diameter: FaceLength; height?: FaceLength; fill?: 'white' }
  blackDiameter: FaceLength
  blackHeight?: FaceLength
  blackShape?: 'square'
  /** The centre of the black above that of the rings; negative below. */
  blackY?: FaceLength
  bulls?: readonly { x: FaceLength; y: FaceLength }[]
  marks?: readonly FaceMark[]
  /** The sheet; `x` and `y` are its middle, default 0. */
  paper?: { width: FaceLength; height: FaceLength; x?: FaceLength; y?: FaceLength }
}

/** `PrintedFace` under its name up to 0.5.1. */
export type FaceShape = PrintedFace

/** One bull of a face: its `index` in `bulls`, and its centre, m. */
export interface Bull {
  index: number
  centre: Point
}

/** Width and height, mm. */
interface Size {
  w: number
  h: number
}

/** A part of the target: its size and its centre, mm. */
export interface Area extends Size {
  cx: number
  cy: number
}

/** The part in view, with half its longer side `r`, mm. */
export interface View extends Area {
  r: number
}

/** The bull centres of a face, mm from the point shots count from: one there on a face without `bulls`. */
export const centresOf = (face: PrintedFace): Point[] =>
  face.bulls?.map((b) => ({ x: b.x.value, y: b.y.value })) ?? [{ x: 0, y: 0 }]

export const viewAt = ({ w, h }: Size, cx = 0, cy = 0): View => ({ w, h, cx, cy, r: Math.max(w, h) / 2 })

/** The least and greatest x, then y, of the bull centres, mm. */
function extentOf(face: PrintedFace): [number, number, number, number] {
  const [xs, ys] = [centresOf(face).map((c) => c.x), centresOf(face).map((c) => c.y)]
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
}

/** The size of the outermost ring, on a face without rings of its largest marks, mm. */
function outerOf({ rings, marks = [] }: PrintedFace): Size {
  const [ring] = rings
  const sizes = ring ? [outlineOf(ring)] : marks.map((m) => outlineOf({ ...m, diameter: m.width }))
  return { w: Math.max(0, ...sizes.map((s) => s.w)), h: Math.max(0, ...sizes.map((s) => s.h)) }
}

/** What is printed, every bull with its rings and black, with a margin unless a square zone is the target itself; a ring higher than the target is cut there, as on the real sheet. */
export function printOf(face: PrintedFace): Area {
  const { blackDiameter: black, blackHeight = black, blackY, paper } = face
  const { w: outer, h: height } = outerOf(face)
  const isTarget = /square|arch/.test(face.rings[0]?.shape ?? '') && !face.bulls && outer >= (paper?.width.value ?? 0)
  const margin = isTarget ? 1 : 1.08
  const [left, right, low, high] = extentOf(face)
  const centre = { cx: (left + right) / 2, cy: (low + high) / 2 }
  const w = (right - left + Math.max(outer, black.value)) * margin
  const h = (high - low + Math.max(height, blackHeight.value + 2 * Math.abs(blackY?.value ?? 0))) * margin
  return paper
    ? { ...centre, w: Math.min(w, paper.width.value), h: Math.min(h, paper.height.value) }
    : { ...centre, w, h }
}

/** One bull of a sheet of several, near enough for a finger to choose a ring, with the paper up to halfway to the next one. */
function bullArea(face: PrintedFace, { index, centre }: Bull): Area {
  const [x, y] = [centre.x * 1000, centre.y * 1000]
  const { w: outer } = outerOf(face)
  const gaps = centresOf(face).flatMap((c, i) => (i === index ? [] : [Math.hypot(c.x - x, c.y - y)]))
  const side = Math.min(Math.max(outer * 1.08, Math.min(...gaps)), outer * 2)
  return { w: side, h: side, cx: x, cy: y }
}

/** `area` made wide enough for the marks beside the rings, with a margin like theirs. */
function withMarks({ w, h, cx, cy }: Area, marks: readonly FaceMark[]): Area {
  const reach = marks.map((m) => [m.x.value, m.width.value * 0.54] as const)
  const left = Math.min(cx - w / 2, ...reach.map(([x, r]) => x - r))
  const right = Math.max(cx + w / 2, ...reach.map(([x, r]) => x + r))
  return { w: right - left, h, cx: (left + right) / 2, cy }
}

/** The sheet: the paper, or the print with its marks where the rules give no paper size. */
export function sheetOf(face: PrintedFace): Area {
  if (!face.paper) return face.marks ? withMarks(printOf(face), face.marks) : printOf(face)
  const { width, height, x, y } = face.paper
  return { w: width.value, h: height.value, cx: x?.value ?? 0, cy: y?.value ?? 0 }
}

/** The part to show: one `bull`, the print or the sheet. A tap needs the rings large, and some papers are ten times as wide: it leaves out the blank paper around the print. */
export function areaOf(face: PrintedFace, bull: Bull | undefined, interactive: boolean): Area {
  if (bull) return bullArea(face, bull)
  return interactive ? printOf(face) : sheetOf(face)
}

/** The view of `area`, or of the `points`, m, in the shape of `area`, when there is none or `fit` is on: `room` times as large as they reach. */
export function viewOf(area: Area | undefined, points: readonly Point[], fit: boolean, room = 1.4): View {
  if (area && (!fit || points.length === 0)) return viewAt(area, area.cx, area.cy)
  if (points.length === 0) return viewAt({ w: 100, h: 100 })
  const xs = points.map((p) => p.x * 1000)
  const ys = points.map((p) => p.y * 1000)
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  const [dx, dy] = [Math.max(...xs) - cx, Math.max(...ys) - cy]
  if (fit) {
    const { w, h } = area ?? { w: 1, h: 1 }
    const k = Math.max((dx * 2 * room) / w, (dy * 2 * room) / h, 20 / Math.min(w, h))
    return viewAt({ w: w * k, h: h * k }, cx, cy)
  }
  // around the middle of the target, with the farthest shot
  const side = 2 * Math.max(...[...xs, ...ys].map((v) => Math.abs(v) * 1.3), 50)
  return viewAt({ w: side, h: side })
}

/** A shape of a bull around its centre, mm: an ellipse, a rectangle when `corner`, the radius of its corners, is given, an `arch`, whose top is a half circle, or a `triangle` on its point. It is a filled zone or a line. */
export interface BullShape extends Size {
  key: string
  corner?: number
  arch?: true
  triangle?: true
  /** Its centre beside that of the bull; only a mark has one. */
  x?: number
  /** Its centre above that of the bull; only the black and a mark have one. */
  y?: number
  fill?: FaceColour
  line?: FaceColour
}

/** The size and shape of a ring or a mark: a circle, an oval or stadium (with a height), a square, an arch or a triangle. */
function outlineOf(zone: Pick<FaceRing, 'diameter' | 'height'> & { shape?: FaceRing['shape'] | FaceMark['shape'] }) {
  const { diameter, height = diameter, shape } = zone
  const [w, h] = [diameter.value, height.value]
  if (shape === 'arch' || shape === 'triangle') return { w, h, [shape]: true as const }
  if (shape === 'stadium') return { w, h, corner: Math.min(w, h) / 2 }
  return shape === 'square' ? { w, h, corner: 0 } : { w, h }
}

/** What one bull of the face shows, in the order it is painted: the filled zones around the black, the black, the filled ones in it, the ring lines and the inner ten. */
export function bullShapes(face: PrintedFace): BullShape[] {
  const { rings, innerTen, blackDiameter: black, blackHeight, blackShape, blackY } = face
  // on a stadium face the black and the inner ten are stadiums too
  const oval = rings.some((r) => r.shape === 'stadium') && { shape: 'stadium' as const }
  const blackRing = {
    diameter: black,
    ...(blackHeight && { height: blackHeight }),
    ...(blackShape ? { shape: blackShape } : oval),
  }
  // a line is dark or light by what is printed just outside it: the zone's fill, else the black or the paper
  // a black square above the rings, as on a benchrest target, is around none of them
  const inBlack = Math.abs(blackY?.value ?? 0) < (blackHeight ?? black).value / 2
  const lineOf = (r: FaceRing, i: number): FaceColour => {
    const around = rings[i - 1]?.fill ?? (inBlack && r.diameter.value <= black.value ? 'black' : 'white')
    return r.line ?? (around === 'white' ? 'black' : 'white')
  }
  // the inner ten is printed like the last ring; a white one on the black has a dark edge
  const line = innerTen?.fill ? 'black' : rings.at(-1)?.line
  const lines: FaceRing[] = [
    ...rings,
    ...(innerTen ? [{ value: 11, ...innerTen, ...oval, ...(line && { line }) }] : []),
  ]
  const zones = lines.flatMap((r) => (r.fill ? [{ key: `f${r.value}`, ...outlineOf(r), fill: r.fill }] : []))
  const around = zones.filter((z) => z.w > black.value)
  return [
    ...around,
    ...(black.value > 0
      ? [{ key: 'black', ...outlineOf(blackRing), y: blackY?.value ?? 0, fill: 'black' as const }]
      : []),
    ...zones.slice(around.length),
    ...lines.map((r, i) => ({ key: `l${r.value}`, ...outlineOf(r), line: lineOf(r, i) })),
  ]
}

/** What the face shows beside its bulls, painted after them, around the point shots count from. */
export const markShapes = ({ marks = [] }: PrintedFace): BullShape[] =>
  marks.map((m, i) => ({
    key: `m${i}`,
    ...outlineOf({ ...m, diameter: m.width }),
    x: m.x.value,
    y: m.y.value,
    fill: m.fill,
  }))
