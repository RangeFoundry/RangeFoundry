/** Several groups on one photo of a sheet without a known face, until they are saved: what is on it, its points of aim, and the step the user is at. */
import {
  type Area,
  areaOf,
  foundNothing,
  type HoleMark,
  nearestTo,
  noAims,
  placer,
  type SheetGroup,
  type SheetPoint,
  type StraightPicture,
  sheetGroups,
} from '@rangefoundry/photo-marks'
import type { LoadChange, Session, Shot, Group as ShotGroup } from '@rangefoundry/session-model'
import type { Point } from '@rangefoundry/shot-groups'
import { useState } from 'react'
import { needsScale } from './CheckRows.tsx'
import type { PhotoState } from './use-photo.ts'

/** What a sheet with several groups holds: a test of loads or of ammunition, or groups that nothing ties together. */
export type SheetOf = NonNullable<Session['test']> | 'several'
export type SheetStep = 'scale' | 'points' | 'holes' | 'loads'

/** What the user gave the number of a group. */
export type OfNumber = Pick<ShotGroup, 'ammunitionId' | 'loadChange'>

/** One group to save. */
export interface SheetShots extends OfNumber {
  /** Its number on the sheet, from 0; one without holes leaves a gap. */
  index: number
  shots: Shot[]
  /** The part of the photo around it; undefined when it could not be straightened. */
  picture: StraightPicture | undefined
}
export interface SavedSheet {
  of: SheetOf
  groups: SheetShots[]
}

/** Which part of the open photo to keep with a group, px and m. */
export interface Cut {
  aim: Point
  area: Area
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** The corners of the part of the photo that shows a point with its `marks` and some paper, px. */
function around(at: Point, marks: readonly Point[], hole: number): Point[] {
  const r = Math.max(5 * hole, ...marks.map((m) => apart(m, at) + 2 * hole))
  return [
    { x: at.x - r, y: at.y - r },
    { x: at.x + r, y: at.y + r },
  ]
}

/** The marks at one point that wait for a yes, or one that lies between two points. */
export interface SheetQuestion {
  group: SheetGroup
  toCheck: readonly HoleMark[]
  unclear: HoleMark | undefined
}

/** What to ask next: first on the marks to check, as one that is none need not be assigned. */
function questionOf(groups: readonly SheetGroup[]): SheetQuestion | undefined {
  const weak = groups.find((g) => g.toCheck.length > 0)
  if (weak) return { group: weak, toCheck: weak.toCheck, unclear: undefined }
  const between = groups.find((g) => g.unclear.length > 0)
  return between && { group: between, toCheck: [], unclear: between.unclear[0] }
}

/** The part to show for `asked`, with the other point where the question is which of two. */
function shownFor({ group: { point, marks }, toCheck, unclear }: SheetQuestion, points: readonly SheetPoint[]) {
  const [{ d } = { d: 0 }] = unclear ? [unclear] : toCheck
  const all = around(point, [...marks, ...toCheck], d)
  if (!unclear) return all
  const other = nearestTo(
    unclear,
    points.filter((p) => p.id !== point.id),
  )
  return other ? [...all, ...around(other.point, [], d)] : all
}

/** The state of the sheet on the photo `p`; `of`: undefined until the user has said what is on it. */
export function useSheet(p: PhotoState, of: SheetOf | undefined) {
  const [aims, setAims] = useState(noAims)
  const [wanted, setStep] = useState<SheetStep>('points')
  const [focus, setFocus] = useState<{ id: string; fitTo: Point[] }>()
  const [asks, setAsks] = useState(false)
  const { scale, marking } = p
  const hasScale = scale !== undefined && !foundNothing(scale)
  const groups = hasScale ? sheetGroups(marking.marks, aims, scale, p.hole) : []
  const question = asks ? questionOf(groups) : undefined
  const go = (step: SheetStep) => {
    setStep(step)
    setFocus(undefined)
    setAsks(false)
  }
  // all is answered
  if (asks && !question) go(of === 'several' ? 'holes' : 'loads')
  const focused = question?.group ?? groups.find((g) => g.point.id === focus?.id)
  return {
    step: needsScale(p) ? 'scale' : wanted,
    go,
    aims,
    setAims,
    groups,
    /** What is asked now, once the user has said that the holes are right. */
    question,
    /** Something is still to ask. */
    isOpen: questionOf(groups) !== undefined,
    ask: () => {
      setFocus(undefined)
      setAsks(true)
    },
    stopAsking: () => setAsks(false),
    /** The group the photo shows large; undefined while it shows all. */
    focused,
    /** What the photo shows now, and a key that is another one for each. */
    view: question
      ? { key: `${question.group.point.id} ${question.unclear?.id}`, fitTo: shownFor(question, aims.points) }
      : { key: focus?.id ?? '', fitTo: focus?.fitTo },
    show: (group: SheetGroup | undefined, hole: number) => {
      setAsks(false)
      setFocus(
        group && {
          id: group.point.id,
          fitTo: around(group.point, [...group.marks, ...group.toCheck, ...group.spare], hole),
        },
      )
    },
    give: (mark: string, point: string) => setAims((a) => ({ ...a, given: { ...a.given, [mark]: point } })),
  }
}
export type SheetState = ReturnType<typeof useSheet>

/** The groups with holes as they are saved, each with its part of the photo and what `ofNumber` says of it. */
export async function sheetShots(
  { p, group }: { p: PhotoState; group: ShotGroup },
  groups: readonly SheetGroup[],
  ofNumber: (index: number) => OfNumber,
): Promise<SheetShots[]> {
  const all: SheetShots[] = []
  for (const [index, { point, marks }] of groups.entries()) {
    const place = p.scale && placer(p.scale, group, point)
    if (!place || marks.length === 0) continue
    const shots = marks.map((m) => place(m))
    // one after the other: each picture takes memory in the worker
    const picture = await p.straighten(group, { aim: point, area: areaOf(shots, group.aim) })
    all.push({ ...ofNumber(index), index, shots, picture })
  }
  return all
}

/** What stands for a load typed for a group. */
export type LoadKey = keyof LoadChange
