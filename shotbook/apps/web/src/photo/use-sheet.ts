/** Several groups on one photo of a sheet without a known face, until they are saved: what is on it, its points of aim, and the step the user is at. */
import {
  type Area,
  areaOf,
  foundNothing,
  type HoleMark,
  nearestTo,
  noAims,
  onBullPoints,
  placer,
  type SheetAims,
  type SheetGroup,
  type SheetPoint,
  type StraightPicture,
  sheetGroups,
} from '@rangefoundry/photo-marks'
import type { LoadChange, Session, Setup, Shot, Group as ShotGroup } from '@rangefoundry/session-model'
import type { FaceBull, Point } from '@rangefoundry/shot-groups'
import { si } from '@rangefoundry/units'
import { useEffect, useEffectEvent, useState } from 'react'
import { needsScale } from './CheckRows.tsx'
import type { RoundPatch } from './protocol.ts'
import { holePx, holeSizes, type PhotoState } from './use-photo.ts'

/** What a sheet with several groups holds: a test of loads or of ammunition, or groups that nothing ties together. */
export type SheetOf = NonNullable<Session['test']> | 'several'
export type SheetStep = 'scale' | 'points' | 'holes' | 'loads'

/** What the user gave the number of a group. */
export type OfNumber = Pick<ShotGroup, 'ammunitionId' | 'lot' | 'loadChange'>

/** One group to save. */
export interface SheetShots extends OfNumber {
  /** Its number on the sheet, from 0; one without holes leaves a gap. */
  index: number
  shots: Shot[]
  /** The centre of its bull; undefined where the group keeps its own. */
  aim: ShotGroup['aim'] | undefined
  /** The part of the photo around it; undefined when it could not be straightened. */
  picture: StraightPicture | undefined
}
export interface SavedSheet {
  of: SheetOf
  groups: SheetShots[]
  /** The face on the photo, where the group has none yet. */
  faceId?: string | undefined
  /** What the user has confirmed with the groups. */
  confirmed?: Setup | undefined
  /** The hole to score by while no cartridge says it, m. */
  hole?: number | undefined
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

/** The marks at one point that wait for a yes, or one that lies between two points, or how many they are. */
export interface SheetQuestion {
  group: SheetGroup
  toCheck: readonly HoleMark[]
  unclear: HoleMark | undefined
  /** Whether its holes are right although the user has said another number of shots. */
  isCount?: boolean
}

const countOf = ({ marks, shots }: SheetGroup) => `${marks.length}/${shots}`

/** What to ask next: first on the marks to check, as one that is none need not be assigned; `right`: the numbers of holes the user has said yes to. */
function questionOf(groups: readonly SheetGroup[], right: ReadonlyMap<string, string>): SheetQuestion | undefined {
  const weak = groups.find((g) => g.toCheck.length > 0)
  if (weak) return { group: weak, toCheck: weak.toCheck, unclear: undefined }
  const between = groups.find((g) => g.unclear.length > 0)
  if (between) return { group: between, toCheck: [], unclear: between.unclear[0] }
  const off = groups.find(
    (g) => g.shots !== undefined && g.marks.length !== g.shots && right.get(g.point.id) !== countOf(g),
  )
  return off && { group: off, toCheck: [], unclear: undefined, isCount: true }
}

/** The part that shows `group` large. */
const largeOf = ({ point, marks, toCheck, spare }: SheetGroup, { scale, hole, photo }: PhotoState) => ({
  id: point.id,
  fitTo: around(point, [...marks, ...toCheck, ...spare], photo ? holePx(scale, hole, photo) : 0),
})

/** The part to show for a question, with the other point where the question is which of two. */
function shownFor({ group: { point, marks }, toCheck, unclear }: SheetQuestion, points: readonly SheetPoint[]) {
  const [{ d } = { d: 0 }] = unclear ? [unclear] : toCheck
  const all = around(point, [...marks, ...toCheck], d)
  const key = `${point.id} ${unclear?.id}`
  if (!unclear) return { key, fitTo: all }
  const other = nearestTo(
    unclear,
    points.filter((p) => p.id !== point.id),
  )
  return { key, fitTo: other ? [...all, ...around(other.point, [], d)] : all }
}

/** How wide the holes come out, m, where by the two points of the user they are far smaller than any bullet makes them: the length is mistyped. `isRight`: the user says it is not. */
function useTinyHoles({ scale, marking: { marks } }: PhotoState) {
  const [right, setRight] = useState<number>()
  const px = scale && !foundNothing(scale) && scale.source === 'measured' ? scale.pxPerM : undefined
  const middle = marks.map((m) => m.d).toSorted((a, b) => a - b)[Math.floor(marks.length / 2)]
  const size = px && middle && px !== right ? middle / px : undefined
  return { tiny: size !== undefined && size < holeSizes[0] ? size : undefined, isRight: () => setRight(px) }
}

/** The step the user is at: the scale comes first where it is missing, and again when they want to look at it; with the points of a face it is there. */
function useSteps(p: PhotoState, hasPoints: boolean) {
  // a guess of the face is confirmed as for one group, with what saving confirms
  const isMissing = !hasPoints && needsScale(p)
  const [wanted, setWanted] = useState<SheetStep>(hasPoints ? 'holes' : 'points')
  const [isScaling, setScaling] = useState(false)
  const setStep = (step: SheetStep) => {
    setWanted(step)
    setScaling(false)
  }
  const isBack = isScaling && !isMissing
  return {
    step: isMissing || isScaling ? 'scale' : wanted,
    setStep,
    changeScale: () => setScaling(true),
    /** Back to where the user was when they went to the scale; undefined where it was missing. */
    leaveScale: isBack ? () => setScaling(false) : undefined,
    /** Where the user goes on with another scale: not at once to the loads, as a new search may have found other holes. */
    afterScale: wanted === 'loads' ? 'holes' : wanted,
  } as const
}

/** What is asked of the `groups` once the user has said that the holes are right. */
function useQuestions(groups: readonly SheetGroup[]) {
  const [asks, setAsks] = useState(false)
  /** The numbers of holes that are right for the user though the shots are not as many, by the point. */
  const [right, setRight] = useState<ReadonlyMap<string, string>>(new Map())
  const next = questionOf(groups, right)
  const question = asks ? next : undefined
  return {
    asks,
    setAsks,
    question,
    /** Something is still to ask. */
    isOpen: next !== undefined,
    countIsRight: () => question && setRight(new Map(right).set(question.group.point.id, countOf(question.group))),
  }
}

/** The marks by the points of aim; none without a scale. */
const groupsOf = ({ scale, marking, hole }: PhotoState, aims: SheetAims): SheetGroup[] =>
  scale && !foundNothing(scale) ? sheetGroups(marking.marks, aims, scale, hole) : []

/** What the user `said`, with the points on the `bulls` that have marks where a group is wanted for each. */
const aimsOf = ({ scale, marking }: PhotoState, said: SheetAims, bulls: readonly FaceBull[] | undefined): SheetAims =>
  scale ? onBullPoints({ ...said, bulls }, marking.marks, scale) : said

/** The round patches on a photo without a known face, once its search has ended; none until they are found, nor when that fails. */
function usePatches({ busy, patches }: PhotoState, isWanted: boolean): readonly RoundPatch[] {
  const [found, setFound] = useState<readonly RoundPatch[]>()
  const find = useEffectEvent(patches)
  const asks = isWanted && busy === undefined && found === undefined
  useEffect(() => {
    let isOld = false
    if (asks)
      find().then(
        (all) => !isOld && setFound(all),
        // a newer search replaced it: it is asked for again after that
        (e: unknown) => !isOld && console.error(e),
      )
    return () => {
      isOld = true
    }
  }, [asks])
  return found ?? []
}

/** The state of the sheet on the photo `p`; `of`: undefined until the user has said what is on it. `bulls`: those of its face, which are the points of aim then. */
export function useSheet(p: PhotoState, of: SheetOf | undefined, bulls: readonly FaceBull[] | undefined) {
  // a hole keeps the point it was given: one set on another visit must not have the id of that
  const [said, setAims] = useState<SheetAims>(() => ({ ...noAims, lastId: Date.now() }))
  const aims = aimsOf(p, said, bulls)
  const { setStep, ...steps } = useSteps(p, bulls !== undefined)
  const [focus, setFocus] = useState<{ id: string; fitTo: Point[] }>()
  const tinyHoles = useTinyHoles(p)
  const patches = usePatches(p, bulls === undefined)
  const groups = groupsOf(p, aims)
  const { asks, setAsks, ...questions } = useQuestions(groups)
  const { question } = questions
  const go = (step: SheetStep) => {
    setStep(step)
    setFocus(undefined)
    setAsks(false)
  }
  // all is answered
  if (asks && !question) go(of === 'several' ? 'holes' : 'loads')
  const showOne = (group: SheetGroup) => setFocus(largeOf(group, p))
  // the photo must not move while the user sets the holes that the group lacks
  if (question?.isCount && focus?.id !== question.group.point.id) showOne(question.group)
  return {
    ...steps,
    ...questions,
    tinyHoles,
    go,
    aims,
    setAims,
    /** The patches without a point, to suggest one; they count nowhere. */
    offers: patches.filter((o) => !aims.points.some((point) => apart(point, o) <= o.r)),
    groups,
    ask: () => {
      setFocus(undefined)
      setAsks(true)
    },
    stopAsking: () => setAsks(false),
    /** The group the photo shows large; undefined while it shows all. */
    focused: question?.group ?? groups.find((g) => g.point.id === focus?.id),
    /** What the photo shows now, and a key that is another one for each. */
    view:
      question && !question.isCount ? shownFor(question, aims.points) : { key: focus?.id ?? '', fitTo: focus?.fitTo },
    show: (group: SheetGroup | undefined) => {
      setAsks(false)
      if (group) showOne(group)
      else setFocus(undefined)
    },
  }
}
export type SheetState = ReturnType<typeof useSheet>

/** The groups with holes as they are saved, each with its part of the photo and what `ofNumber` says of it. */
export async function sheetShots(
  { p, group }: { p: PhotoState; group: ShotGroup },
  groups: readonly SheetGroup[],
  ofNumber: (pointId: string) => OfNumber,
): Promise<SheetShots[]> {
  const all: SheetShots[] = []
  for (const [index, { point, marks }] of groups.entries()) {
    const place = p.scale && placer(p.scale, group, point)
    if (!place || marks.length === 0) continue
    const shots = marks.map((m) => place(m))
    const aim = point.onFace && { x: si<'length'>(point.onFace.x), y: si<'length'>(point.onFace.y) }
    // one after the other: each picture takes memory in the worker
    const picture = await p.straighten(group, { aim: point, area: areaOf(shots, aim ?? group.aim) })
    all.push({ ...ofNumber(point.id), index, shots, aim, picture })
  }
  return all
}

/** What stands for a load typed for a group. */
export type LoadKey = keyof LoadChange
