/** Several groups on one sheet: the points of aim the user sets on its photo, and which mark belongs to which of them. */
import { applyMatrix, bullOf, type FaceBull, invertMatrix, type Point } from '@rangefoundry/shot-groups'
import { toSi } from '@rangefoundry/units'
import { type PhotoScale, tornHole, weakIn } from './found.ts'
import type { HoleMark } from './marks.ts'

/** A point of aim on the photo, px; its number is its place in the list. */
export interface SheetPoint extends Point {
  id: string
  /** Where it lies on the face, m, for the centre of a bull. */
  onFace?: Point
  /** That bull is for sighting shots, which do not count. */
  sighter?: boolean | undefined
}

/** What the user said of the sheet. */
export interface SheetAims {
  points: readonly SheetPoint[]
  /** How many shots each group has. */
  each?: number | undefined
  /** Of one point another number, by its id. */
  own: Readonly<Record<string, number>>
  lastId: number
  /** Those of the face: the points are then their centres, by {@link onBullPoints}, and a mark belongs to the bull that scores it. */
  bulls?: readonly FaceBull[] | undefined
}

export const noAims: SheetAims = { points: [], own: {}, lastId: 0 }

/** The second nearest point has to be so many times as far for a mark to be clear. */
const clear = 1.5
/** A mark farther than this from every point is seldom a shot at one, m. */
const farOff = 0.03

export const addPoint = (aims: SheetAims, at: Point): SheetAims => ({
  ...aims,
  points: [...aims.points, { id: `p${aims.lastId + 1}`, x: at.x, y: at.y }],
  lastId: aims.lastId + 1,
})

export const movePoint = (aims: SheetAims, id: string, to: Point): SheetAims => ({
  ...aims,
  points: aims.points.map((p) => (p.id === id ? { id, x: to.x, y: to.y } : p)),
})

export const removePoint = (aims: SheetAims, id: string): SheetAims => ({
  ...aims,
  points: aims.points.filter((p) => p.id !== id),
})

type OnFace = Pick<PhotoScale, 'toTarget' | 'face'>

/** The id of the point at the bull `i`, with its face: what the user said of a bull does not go to one of another face. */
const bullId = (i: number | undefined, { face }: OnFace) => `${face?.id} b${i}`

/** The id of the point at the bull that scores the mark `m`. */
const bullIdOf = (m: Point, bulls: readonly FaceBull[], scale: OnFace) =>
  bullId(bullOf({ bulls }, applyMatrix(scale.toTarget, m))?.index, scale)

/** `aims` with a point for each of its bulls that has one of the `marks`, left to right, top to bottom; as they are without bulls. */
export function onBullPoints(aims: SheetAims, marks: readonly HoleMark[], scale: OnFace): SheetAims {
  const { bulls } = aims
  if (!bulls) return aims
  const used = new Set(marks.flatMap((m) => [bullIdOf(m, bulls, scale), m.point]))
  const toPhoto = invertMatrix(scale.toTarget)
  const points = bulls
    .map((b, i) => ({
      id: bullId(i, scale),
      onFace: { x: toSi('length', b.x.value), y: toSi('length', b.y.value) },
      sighter: b.sighter,
    }))
    .filter(({ id }) => used.has(id))
    .toSorted((a, b) => b.onFace.y - a.onFace.y || a.onFace.x - b.onFace.x)
    .map((p) => ({ ...p, ...applyMatrix(toPhoto, p.onFace) }))
  return { ...aims, points }
}

/** `n` shots for the point `id`, or without one for all; undefined takes the number back. */
export function withShotsPer(aims: SheetAims, n: number | undefined, id?: string): SheetAims {
  if (id === undefined) return { ...aims, each: n, own: {} }
  const { [id]: _, ...own } = aims.own
  return { ...aims, own: n === undefined ? own : { ...own, [id]: n } }
}

/** The shots at one point of aim. */
export interface SheetGroup {
  point: SheetPoint
  /** Those that are saved. */
  marks: HoleMark[]
  /** Those that are shots only once the user says so: the likeliest first, no more than shots are missing where their number is known. */
  toCheck: HoleMark[]
  /** Those left out, as the group has all its shots without them, or as they lie in its torn hole. */
  spare: HoleMark[]
  /** Those that lie about as near to another point, and that nobody has assigned. */
  unclear: HoleMark[]
  /** How many shots it has, where the user said so. */
  shots: number | undefined
  /** So many of them have no mark, not even one to check. */
  missing: number
  /** Where the missing ones go when the group has one torn hole: on its mark nearest the middle, as a place that another shot has is an estimated one in every value. */
  torn: HoleMark | undefined
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const meanOf = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length

/** The point nearest to `mark`, and whether another is about as near. */
export function nearestTo(
  mark: Point,
  points: readonly SheetPoint[],
): { point: SheetPoint; isUnclear: boolean } | undefined {
  const [first, second] = points.toSorted((a, b) => apart(a, mark) - apart(b, mark))
  return first && { point: first, isUnclear: second !== undefined && apart(second, mark) < clear * apart(first, mark) }
}

/** The mark of the torn hole nearest its middle. */
function middleOfTorn(marks: readonly HoleMark[]): HoleMark | undefined {
  const places = tornHole(marks)?.marks
  if (!places) return undefined
  const middle = { x: meanOf(places.map((m) => m.x)), y: meanOf(places.map((m) => m.y)) }
  return places.toSorted((a, b) => apart(a, middle) - apart(b, middle))[0]
}

/** The marks at one point as its shots, those to check and those left out, and what is `missing` of the `shots`. */
function split(
  here: readonly { mark: HoleMark; doubt: number }[],
  shots: number | undefined,
): Omit<SheetGroup, 'point' | 'unclear'> {
  const marks = here.flatMap(({ mark, doubt }) => (doubt === 0 ? [mark] : []))
  const unsure = here.flatMap(({ mark }) => (mark.look === 'unsure' ? [mark] : []))
  // nobody can answer for a hole in a torn one: its shots are added with one tap
  const inTorn = weakIn(tornHole(marks)?.marks ?? [], unsure)
  const weak = here
    .filter(({ mark, doubt }) => doubt > 0 && !inTorn.includes(mark))
    .toSorted((a, b) => a.doubt - b.doubt)
    .map(({ mark }) => mark)
  const lacks = shots === undefined ? weak.length : Math.max(0, shots - marks.length)
  const toCheck = weak.slice(0, lacks)
  const missing = shots === undefined ? 0 : lacks - toCheck.length
  return {
    marks,
    toCheck,
    spare: [...weak.slice(lacks), ...inTorn],
    shots,
    missing,
    torn: missing > 0 ? middleOfTorn(marks) : undefined,
  }
}

/** `marks` as groups, one for each point in their order. `bullet`: its diameter, m; without one that of the mark counts. */
export function sheetGroups(
  marks: readonly HoleMark[],
  { points, each, own, bulls }: SheetAims,
  scale: OnFace,
  bullet?: number,
): SheetGroup[] {
  const inM = (a: Point, b: Point) => apart(applyMatrix(scale.toTarget, a), applyMatrix(scale.toTarget, b))
  /** The point the user gave `m`, or one that lies right on it, as a shot added in a torn hole does. */
  const givenTo = (m: HoleMark) => {
    const id = m.point ?? marks.find((o) => o.point !== undefined && apart(o, m) === 0)?.point
    return points.find((p) => p.id === id)
  }
  const placed = marks.flatMap((mark) => {
    const said = givenTo(mark) ?? (bulls && points.find((p) => p.id === bullIdOf(mark, bulls, scale)))
    const nearest = said ? { point: said, isUnclear: false } : nearestTo(mark, points)
    return nearest ? [{ mark, ...nearest }] : []
  })
  /** 0 for a shot, higher for a mark that is less likely one: not sure, or a patch taken for a hole, or far from all points. */
  const doubt = (m: HoleMark, point: SheetPoint) => {
    // one the user gave a point is a hole for them, however far it lies
    if (m.look === 'hand' || givenTo(m)) return 0
    // a hole in the middle of a bull is a good shot, and a bull can be wider than what is far from a patch
    if (bulls) return m.look === 'unsure' ? 1 : 0
    const onPoint = bullet === undefined ? apart(m, point) <= m.d / 2 : inM(m, point) <= bullet / 2
    if (onPoint || inM(m, point) > farOff) return 2
    return m.look === 'unsure' ? 1 : 0
  }
  return points.map((point) => {
    const here = placed.filter((m) => m.point === point)
    const marksHere = here.map(({ mark }) => ({ mark, doubt: doubt(mark, point) }))
    const group = split(marksHere, own[point.id] ?? each)
    return {
      point,
      ...group,
      unclear: here.flatMap(({ mark, isUnclear }) => (isUnclear && group.marks.includes(mark) ? [mark] : [])),
    }
  })
}

/** The part of the target a kept photo of a group shows, m from its point of aim: its shots and the point, with some paper around. */
export interface Area {
  left: number
  right: number
  bottom: number
  top: number
}

const margin = 0.03

export function areaOf(shots: readonly Point[], aim: Point): Area {
  const all = [aim, ...shots]
  const [xs, ys] = [all.map((p) => p.x), all.map((p) => p.y)]
  return {
    left: Math.min(...xs) - margin,
    right: Math.max(...xs) + margin,
    bottom: Math.min(...ys) - margin,
    top: Math.max(...ys) + margin,
  }
}

/** What the user typed for a ladder, each value in the unit of the field. */
export interface Ladder {
  first?: number | undefined
  step?: number | undefined
  /** The values typed or emptied one by one, by the id of their point: they stay with it when another goes. */
  typed: ReadonlyMap<string, number | undefined>
}

/** The values of a ladder by the id of their point: the first and the step give those the user has not typed; one that is no size, as a file holds none below 0, stays empty. A point for sighting shots has only a typed one, and takes none from the others. Arithmetic on the user's own numbers, and no word on what a value means. */
export function ladderOf(
  points: readonly Pick<SheetPoint, 'id' | 'sighter'>[],
  { first, step, typed }: Ladder,
): ReadonlyMap<string, number | undefined> {
  const counting = points.filter((p) => !p.sighter)
  const valueOf = (point: (typeof points)[number]) => {
    if (typed.has(point.id)) return typed.get(point.id)
    const steps = counting.indexOf(point)
    const isGiven = steps >= 0 && first !== undefined && (step !== undefined || steps === 0)
    const value = isGiven ? Number((first + steps * (step ?? 0)).toFixed(4)) : 0
    return value > 0 ? value : undefined
  }
  return new Map(points.map((p) => [p.id, valueOf(p)]))
}
