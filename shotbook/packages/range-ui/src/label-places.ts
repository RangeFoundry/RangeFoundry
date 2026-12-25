/** Free places for the texts on a target: none covers a hole, a line, another text or the edge. Units of the drawing, y down. */

interface Spot {
  x: number
  y: number
}

/** What a text stays clear of: a round mark of radius `r`, or a line from there `to` a point, `r` to each side; `of` names the line of a value, which may be many of these. */
export type Mark = Spot & { r: number; to?: Spot; of?: string }

/** The lines through `points`, `r` to each side. */
export const linesOf = (points: readonly Spot[], r: number): Mark[] =>
  points.slice(1).map((to, i) => ({ ...(points[i] ?? to), to, r }))

/** A text and where its middle may be, the best place first. */
export interface Label {
  key: string
  text: string
  /** Height of the letters. */
  size: number
  colour?: string
  spots: readonly Spot[]
  /** The line it is the value of, as the marks name it. */
  of?: string
  /** What the text names, when a line has to lead there from a far place: a mark with radius `r`. */
  from?: (Spot & { r: number }) | undefined
  /** It shows in any case: with no free place, over a mark. */
  always?: boolean
}

export interface PlacedLabel extends Label {
  /** The middle of the text. */
  at: Spot
  /** From the mark to a text that stands off it. */
  line?: (Mark & { to: Spot }) | undefined
}

/** About how wide a bold letter is, in letter heights, rather too wide than too narrow: fonts differ. */
function widthOf(letter: string): number {
  if (/[mMwW↔]/.test(letter)) return 1
  if (/[\s.,]/.test(letter)) return 0.36
  return /\p{Lu}/u.test(letter) ? 0.78 : 0.7
}

/** About the width and height of `text` in bold letters `size` high, with its white edge. */
export const textBox = (text: string, size: number): { w: number; h: number } => ({
  w: (text.split('').reduce((sum, letter) => sum + widthOf(letter), 0) + 0.25) * size,
  h: size,
})

/** Up right first, where a number is looked for; then around. */
const angles = [-45, 0, 45, -90, 90, -135, 135, 180].map((d) => (d * Math.PI) / 180)

/** Places for `text` around a circle, touching it first and then at each of `gaps` letter heights from it. */
export function around(
  circle: Spot & { r: number },
  { text, size }: Pick<Label, 'text' | 'size'>,
  gaps: readonly number[],
): Spot[] {
  const { w, h } = textBox(text, size)
  return gaps.flatMap((gap) =>
    angles.map((angle) => {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      const far = clearOf(circle.r + gap * size, [Math.abs(cos), Math.abs(sin)], [w / 2, h / 2])
      return { x: circle.x + far * cos, y: circle.y + far * sin }
    }),
  )
}

/** How far the middle of a box with half its sides `a` and `b` is in the direction `cos`, `sin` when it touches a circle of radius `r`: with a side, else with a corner. */
function clearOf(r: number, [cos, sin]: [number, number], [a, b]: [number, number]): number {
  const [aside, above] = [(r + a) / cos, (r + b) / sin]
  if (aside * sin <= b) return aside
  if (above * cos <= a) return above
  return a * cos + b * sin + Math.sqrt(Math.max(r ** 2 - (a * sin - b * cos) ** 2, 0))
}

interface Area {
  x: number
  y: number
  w: number
  h: number
}

interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

const boxAt = (at: Spot, { w, h }: { w: number; h: number }): Box => ({
  left: at.x - w / 2,
  right: at.x + w / 2,
  top: at.y - h / 2,
  bottom: at.y + h / 2,
})

/** Between which parts of a way of `d` from `p` it is between `low` and `high`; the first is the greater one when never. */
function partIn(p: number, d: number, low: number, high: number): [number, number] {
  if (d === 0) return p > low && p < high ? [0, 1] : [1, 0]
  const [u, v] = [(low - p) / d, (high - p) / d]
  return [Math.min(u, v), Math.max(u, v)]
}

/** Whether the line `m` runs through `b`: at some part of it, it is between its sides and between its top and bottom. */
function isCrossed(b: Box, { x, y, r, to }: Mark & { to: Spot }): boolean {
  const [a, z] = partIn(x, to.x - x, b.left - r, b.right + r)
  const [c, e] = partIn(y, to.y - y, b.top - r, b.bottom + r)
  return Math.max(a, c, 0) < Math.min(z, e, 1)
}

const isInside = (b: Box, { x, y, w, h }: Area) => b.left >= x && b.right <= x + w && b.top >= y && b.bottom <= y + h

const overlap = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

function isOn(b: Box, m: Mark): boolean {
  const { to } = m
  if (to) return isCrossed(b, { ...m, to })
  const dx = m.x - Math.min(Math.max(m.x, b.left), b.right)
  const dy = m.y - Math.min(Math.max(m.y, b.top), b.bottom)
  return Math.hypot(dx, dy) < m.r
}

/** How far the line `m` runs from `b`; 0 when it runs through it. */
function distanceTo(b: Box, m: Mark & { to: Spot }): number {
  if (isCrossed(b, { ...m, r: 0 })) return 0
  const toBox = ({ x, y }: Spot) =>
    Math.hypot(x - Math.min(Math.max(x, b.left), b.right), y - Math.min(Math.max(y, b.top), b.bottom))
  const [dx, dy] = [m.to.x - m.x, m.to.y - m.y]
  const toLine = (x: number, y: number) => {
    const k = Math.min(Math.max(((x - m.x) * dx + (y - m.y) * dy) / (dx ** 2 + dy ** 2 || 1), 0), 1)
    return Math.hypot(x - m.x - k * dx, y - m.y - k * dy)
  }
  const corners = [b.left, b.right].flatMap((x) => [b.top, b.bottom].map((y) => toLine(x, y)))
  return Math.min(toBox(m), toBox(m.to), ...corners)
}

const isFree = (b: Box, boxes: readonly Box[], marks: readonly Mark[]) =>
  !boxes.some((other) => overlap(other, b)) && !marks.some((m) => isOn(b, m))

/** Whether the line `of` runs nearer to `b` than those of all other values; always for a text that is of no line. */
function isNearest(b: Box, of: string | undefined, marks: readonly Mark[]): boolean {
  if (of === undefined) return true
  const near = (own: boolean) =>
    Math.min(...marks.flatMap((m) => (m.to && m.of && (m.of === of) === own ? distanceTo(b, { ...m, to: m.to }) : [])))
  return near(true) < near(false)
}

/** How far a text may stand from its mark without a line to it, in letter heights. */
const near = 0.6

/** Each of `labels` at its first free place, in order, clear of the `marks` and inside `view`; one without a free place is left out. One of a line also stands nearer to that than to any other line, so that it is not read as the value of another. One that names a mark stays by it: without a free place it may lie on a line, but not on a round mark. */
export function placed(labels: readonly Label[], marks: readonly Mark[], view: Area): PlacedLabel[] {
  const boxes: Box[] = []
  // the line from a mark to its text is one more to stay clear of
  const taken = [...marks]
  const round = marks.filter((m) => !m.to)
  return labels.flatMap((label) => {
    const size = textBox(label.text, label.size)
    /** Its first place clear of the `others`. */
    const placeIn = (others: readonly Mark[]): PlacedLabel[] => {
      for (const at of label.spots) {
        const box = boxAt(at, size)
        if (!isInside(box, view) || !isFree(box, boxes, others) || !isNearest(box, label.of, marks)) continue
        const line = label.from && lineTo(label.from, label.size, at, box)
        // nor does its own line run through a text
        if (line && others === taken && boxes.some((b) => isOn(b, line))) continue
        boxes.push(box)
        if (line) taken.push(line)
        return [{ ...label, at, line }]
      }
      return []
    }
    const found = placeIn(taken)
    const byMark = found.length === 0 && label.from ? placeIn(round) : found
    return byMark.length === 0 && label.always ? placeIn([]) : byMark
  })
}

/** The line from the mark `from` to a text at `at`, when that stands off the mark. */
function lineTo(from: Spot & { r: number }, size: number, at: Spot, box: Box): PlacedLabel['line'] {
  const to = { x: Math.min(Math.max(from.x, box.left), box.right), y: Math.min(Math.max(from.y, box.top), box.bottom) }
  const isFar = Math.hypot(to.x - from.x, to.y - from.y) - from.r >= near * size
  const k = from.r / Math.hypot(at.x - from.x, at.y - from.y)
  return isFar ? { x: from.x + (at.x - from.x) * k, y: from.y + (at.y - from.y) * k, r: 0, to } : undefined
}
