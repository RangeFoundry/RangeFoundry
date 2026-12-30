/** The marks on a photo before they are shots: pure edits with undo, and the shots they become. */
import {
  type Group,
  noHistory,
  recorded,
  redone,
  type Shot,
  type StepHistory,
  type Point as TargetPoint,
  undone,
  withGroupSetup,
  withMisses,
  withPhotoFace,
} from '@rangefoundry/session-model'
import { applyMatrix, type Matrix, mul3, type Point } from '@rangefoundry/shot-groups'
import { si } from '@rangefoundry/units'
import { type FoundMark, type FoundMarks, type PhotoScale, type StraightPicture, tornHole, weakIn } from './found.ts'

/** Where a search found a mark: a later one adds none within `reach` hole diameters of it. */
interface OldPlace extends Point {
  reach: number
}

/** A hole on the photo, px; `unsure` ones become shots only once the user keeps or moves them, `hand` ones are the user's. */
export interface HoleMark extends Point {
  id: string
  /** Diameter, px. */
  d: number
  look: 'sure' | 'unsure' | 'hand'
  /** Where searches found it, also once the user moved it: the last place, and the first when it is another; undefined for a mark the user placed. */
  foundAt?: readonly OldPlace[] | undefined
  /** Left out, but likely one of the shots. */
  clearMiss?: true
  /** The point of aim on a sheet with several groups that the user gave it, by its id; it stays when the point moves. */
  point?: string | undefined
  /** Added for a shot in a torn hole that nobody can place, until the user moves it. */
  placeless?: true | undefined
  /** The shot of the group it stands for, when that is measured again: what is said of it stays. */
  shot?: Shot | undefined
}

/** The marks, where a search found those the user deleted (no later search brings them back), and the point of aim, px. */
interface Marks {
  marks: readonly HoleMark[]
  aim?: Point | undefined
  deleted: readonly OldPlace[]
  /** Marks past the edge of the paper or off the rings, left out until the user asks for them. */
  beside: readonly HoleMark[]
  /** How many more shots missed the paper than the group says; below 0 where misses of the group are taken back. */
  misses: number
  /** The user said that no shot hit: a likely hole is then no mark to check, whatever comes after. */
  allMissed?: boolean | undefined
}

/** The other side of an edit, and when that was made, ms: a screen can have one Undo for the marks and its other changes. */
interface MarkStep extends Marks {
  at: number
}

/** The marks, what they were before each edit and before each Undo, and the last id given; a run of presses of the arrows is one step, and a search is none. */
export interface Marking extends Marks, StepHistory<MarkStep> {
  lastId: number
  /** They began as the shots of the group: a search only measures them again, and adds none. */
  ofShots?: boolean
}

export type MarkEdit =
  /** `on`: a second hole right on that mark, which the user says is one too. */
  | { do: 'place'; at: Point; d: number; on?: string | undefined }
  /** Shots in a torn hole that nobody can place, each on a mark or at a likely place: the user says that they are there. */
  | { do: 'stack'; at: readonly (Point & { d: number })[] }
  | { do: 'move'; id: string; to: Point; byKey?: boolean | undefined }
  | { do: 'aim'; to: Point; byKey?: boolean | undefined }
  | { do: 'delete'; ids: readonly string[] }
  /** The user says that it is a hole of the group at `point`. */
  | { do: 'give'; id: string; point: string }
  /** The user says these are holes, and those `gone` are none. */
  | { do: 'keep'; ids: readonly string[]; gone?: readonly string[] }
  /** That many more shots missed the paper, or fewer; `all`: none hit. */
  | { do: 'miss'; by: number; all?: boolean }
  /**
   * A new search: its marks replace those of the last one; the user's own stay, and found ones they deleted or moved do
   * not come back. While there are fewer marks than `shots`, the likeliest of `missed` join them, then those beside the
   * paper join the ones left out. With `stay`, marks of the last search that this one lacks are not lost but stay to check:
   * the user only picked another scale. `aim` was set with its scale, which Undo does not take back, so the aim stays too.
   */
  | ({ do: 'found'; shots?: number | undefined; aim?: Point | undefined; stay?: boolean } & Pick<FoundMarks, 'marks'> &
      Partial<Pick<FoundMarks, 'missed' | 'beside'>>)
  /**
   * The number of shots told after the search: while there are fewer marks, the likeliest of `missed` join them to check, in
   * place of those that did for the number before.
   */
  | ({ do: 'fill'; shots: number | undefined } & Pick<FoundMarks, 'missed'>)
  /** Takes the marks beside the paper in, as unsure. */
  | { do: 'show-beside' }
  | { do: 'undo' }
  | { do: 'redo' }
  /** Something else on the screen was changed: there is nothing left to redo. */
  | { do: 'moved-on' }
  /** Another photo: nothing of this one counts for it. `shots`: it is the group's own, with its shots as they lie on it. */
  | { do: 'reset'; shots?: Pick<Marks, 'marks' | 'aim'> | undefined }

/** An edit that is a step of Undo. */
type StepEdit = Exclude<MarkEdit, { do: 'undo' | 'redo' | 'moved-on' | 'reset' | 'found' | 'fill' }>
const noSteps: readonly MarkEdit['do'][] = ['undo', 'redo', 'moved-on', 'reset', 'found', 'fill']
export const isStep = (edit: MarkEdit): edit is StepEdit => !noSteps.includes(edit.do)

export const noMarks: Marking = { marks: [], deleted: [], beside: [], misses: 0, ...noHistory, lastId: 0 }

const placeOf = ({ x, y }: Point): OldPlace => ({ x, y, reach: 0.5 })
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * The user's mark `m` in a new search. One mark found in the middle of two overlapping holes and moved onto one of them
 * takes that hole as its place once the search finds it by itself: the old place would hide the other hole. The first place
 * still hides what is found right there, a false mark the user moved to a hole beside it; the other of two holes lies farther off.
 */
function refound(m: HoleMark, found: readonly FoundMark[]): HoleMark {
  const [last, first = last] = m.foundAt ?? []
  if (!last || !first || apart(m, last) >= m.d) return m
  const same = found.find((f) => apart(m, f) < f.d / 2)
  return same ? { ...m, foundAt: [placeOf(same), { ...first, reach: 0.25 }] } : m
}

/** New marks where a search found them, with ids from `firstId` on. */
const asMarks = (found: readonly FoundMark[], firstId: number): HoleMark[] =>
  found.map(({ x, y, d, sure, clearMiss }, i) => {
    const look = sure ? 'sure' : 'unsure'
    return { id: `m${firstId + i}`, x, y, d, look, foundAt: [placeOf({ x, y })], ...(clearMiss && { clearMiss }) }
  })

/** The marks left out, without those whose hole the user marked: shown too, it would count twice. */
export const leftOutOf = ({ marks, beside }: Pick<Marks, 'marks' | 'beside'>): HoleMark[] =>
  beside.filter((b) => !marks.some((m) => m.look === 'hand' && apart(m, b) < b.d))

/** How many of the marks left out are likely shots: no weaker place is offered for one of them. */
const clearMisses = (now: Pick<Marks, 'marks' | 'beside'>) => leftOutOf(now).filter((m) => m.clearMiss).length

/** `places` without those in the one torn hole of `marks`: whoever cannot see a hole there cannot answer for it, and one tap adds all its shots. */
function outsideTorn(places: readonly FoundMark[], marks: readonly (Point & { d: number })[]): readonly FoundMark[] {
  const inside = weakIn(tornHole(marks)?.marks ?? [], places)
  return places.filter((f) => !inside.includes(f))
}

/** How many of the `shots` can have left a hole. */
const onPaper = (shots: number | undefined, { misses, allMissed }: Pick<Marks, 'misses' | 'allMissed'>) =>
  shots === undefined || allMissed ? 0 : shots - misses

/** The marks of a new search with the user's own, and those beside the paper: a found mark on one of the user's, or where the user deleted or moved one away, is the same hole. */
function merged(
  { marks, beside: leftOut, deleted, misses, allMissed }: Marks,
  lastId: number,
  { marks: found, missed = [], beside, shots: given, stay = false }: Extract<MarkEdit, { do: 'found' }>,
): Pick<Marks, 'marks' | 'beside'> {
  const shots = onPaper(given, { misses, allMissed })
  const own = marks.filter((m) => m.look === 'hand').map((m) => refound(m, found))
  const now = [...found, ...(beside?.marks ?? [])]
  const isLost = (m: HoleMark) => m.look !== 'hand' && !now.some((f) => apart(m, f) < Math.max(m.d, f.d) / 2)
  const [stayed, stayedOut] = stay ? [marks.filter(isLost), leftOut.filter(isLost)] : [[], []]
  const old = [...own, ...stayed, ...stayedOut]
  const known = [...old.map(placeOf), ...old.flatMap((m) => m.foundAt ?? []), ...deleted]
  const isNew = (f: FoundMark) => !known.some((m) => apart(m, f) < f.d * m.reach)
  const all = found.filter(isNew)
  const fill = (missing: number, from: readonly FoundMark[] = []) => from.filter(isNew).slice(0, Math.max(0, missing))
  const out = beside?.marks.filter(isNew) ?? []
  const clear = clearMisses({ marks: own, beside: [...stayedOut, ...asMarks(out, 0)] })
  const likely = fill(shots - own.length - stayed.length - all.length - clear, missed)
  const inside = [...all, ...outsideTorn(likely, [...own, ...stayed, ...all.filter((f) => f.sure)])]
  const n = own.length + stayed.length + all.length + likely.length
  const outside = [...out, ...fill(shots - n - out.length, beside?.missed)]
  const toCheck = stayed.map((m): HoleMark => ({ ...m, look: 'unsure' }))
  const next = [...own, ...toCheck, ...asMarks(inside, lastId + 1)]
  /** The number a mark had, or the one at its place: it keeps that, and a new one comes last. */
  const numberOf = (m: HoleMark) => {
    const same = marks.findIndex((o) => o.id === m.id)
    const there = same < 0 ? marks.findIndex((o) => apart(o, m) < Math.max(o.d, m.d) / 2) : same
    return there < 0 ? marks.length : there
  }
  return {
    marks: next.toSorted((a, b) => numberOf(a) - numberOf(b)),
    beside: [...stayedOut, ...asMarks(outside, lastId + 1 + inside.length)],
  }
}

/** The marks that `edit` deletes. */
const goneWith = (edit: StepEdit): readonly string[] => {
  if (edit.do === 'delete') return edit.ids
  return (edit.do === 'keep' && edit.gone) || []
}

function edited(state: Marking, edit: Exclude<StepEdit, { do: 'show-beside' }>): readonly HoleMark[] {
  const { lastId } = state
  const gone = goneWith(edit)
  const marks = gone.length === 0 ? state.marks : state.marks.filter((m) => !gone.includes(m.id))
  switch (edit.do) {
    case 'place':
      return [
        ...marks.map((m) => (m.id === edit.on ? { ...m, look: 'hand' as const } : m)),
        { id: `m${lastId + 1}`, x: edit.at.x, y: edit.at.y, d: edit.d, look: 'hand' },
      ]
    case 'stack':
      return [
        // as a search must not take back the one that they lie on
        ...marks.map((m) => (edit.at.some((p) => apart(p, m) === 0) ? { ...m, look: 'hand' as const } : m)),
        ...edit.at.map(({ x, y, d }, i) => ({
          id: `m${lastId + 1 + i}`,
          x,
          y,
          d,
          look: 'hand' as const,
          placeless: true as const,
        })),
      ]
    case 'move':
      return marks.map((m) =>
        m.id === edit.id ? { ...m, x: edit.to.x, y: edit.to.y, look: 'hand', placeless: undefined } : m,
      )
    case 'give':
      return marks.map((m) => (m.id === edit.id ? { ...m, look: 'hand', point: edit.point } : m))
    case 'delete':
    case 'aim':
    case 'miss':
      return marks
    default:
      return marks.map((m) => (edit.ids.includes(m.id) ? { ...m, look: 'hand' } : m))
  }
}

/** The marks after an edit, and those still left out beside the paper. */
function after(state: Marking, edit: StepEdit): Pick<Marks, 'marks' | 'beside'> {
  if (edit.do === 'show-beside') return { marks: [...state.marks, ...leftOutOf(state)], beside: [] }
  return { marks: edited(state, edit), beside: state.beside }
}

/** What a press of an arrow moves, else undefined. */
const runOf = (edit: MarkEdit) => {
  if (edit.do === 'aim') return edit.byKey ? 'aim' : undefined
  return edit.do === 'move' && edit.byKey ? edit.id : undefined
}

/** The steps without those that only moved the point of aim. */
const withoutAims = (steps: readonly MarkStep[], now: Marks): readonly MarkStep[] =>
  steps.filter((s, i) => {
    const next = steps[i + 1] ?? now
    return s.marks !== next.marks || s.misses !== next.misses
  })

/** `state` after a new search, which is no step: Undo and Redo go on with the user's edits, each on what this search found. */
function searched(state: Marking, given: Extract<MarkEdit, { do: 'found' }>): Marking {
  const edit = state.ofShots ? { do: given.do, marks: [], aim: given.aim } : given
  let { lastId } = state
  const on = <T extends Marks>(marks: T): T => {
    const next = { ...marks, ...merged(marks, state.lastId, edit), ...(edit.aim && { aim: edit.aim }) }
    lastId = Math.max(lastId, state.lastId + next.marks.length + next.beside.length)
    return next
  }
  const { past, future } = state
  const [back, forth] = edit.aim
    ? [withoutAims(past, state), withoutAims(future.toReversed(), state).toReversed()]
    : [past, future]
  return { ...on(state), past: back.map(on), future: forth.map(on), run: undefined, lastId }
}

/** `state` filled up for another number of shots, which is no step either. */
function filled(state: Marking, { shots, missed }: Extract<MarkEdit, { do: 'fill' }>): Marking {
  // nor do any come up with Undo of that answer
  if (state.allMissed) return state
  const on = <T extends Marks>(now: T): T => {
    const kept = now.marks.filter((m) => m.look !== 'unsure' || !missed.some((f) => apart(m, f) === 0))
    const own = kept.filter((m) => m.look === 'hand')
    const known = [...own.map(placeOf), ...own.flatMap((m) => m.foundAt ?? []), ...now.deleted]
    const fresh = missed.filter((f) => !known.some((m) => apart(m, f) < f.d * m.reach))
    const joined = fresh.slice(
      0,
      Math.max(0, onPaper(shots, now) - kept.length - clearMisses({ marks: kept, beside: now.beside })),
    )
    const asked = outsideTorn(joined, counted(kept))
    return { ...now, marks: [...kept, ...asMarks(asked, state.lastId + 1)] }
  }
  const lastId = state.lastId + missed.length
  return { ...on(state), past: state.past.map(on), future: state.future.map(on), run: undefined, lastId }
}

/** `state` one step back or forward from `now`, as it is when there is none. */
function wentTo(state: Marking, now: Marks, way: 'undo' | 'redo'): Marking {
  const step = way === 'undo' ? state.past.at(-1) : state.future[0]
  const stepped = step && (way === 'undo' ? undone : redone)(state, { ...now, at: step.at })
  if (!stepped) return state
  const { at: _, ...to } = stepped.to
  return { ...state, ...to, ...stepped.history }
}

/** No marks, or the `shots` of the group to measure again. */
const begun = (shots: Extract<MarkEdit, { do: 'reset' }>['shots']): Marking =>
  shots ? { ...noMarks, ...shots, lastId: shots.marks.length, ofShots: true } : noMarks

export function markReducer(state: Marking, edit: MarkEdit): Marking {
  if (edit.do === 'reset') return begun(edit.shots)
  const { deleted, misses, allMissed } = state
  const now: Marks = { marks: state.marks, beside: state.beside, deleted, aim: state.aim, misses, allMissed }
  if (edit.do === 'undo' || edit.do === 'redo') return wentTo(state, now, edit.do)
  if (edit.do === 'moved-on') return { ...state, future: [], run: undefined }
  if (edit.do === 'found') return searched(state, edit)
  if (edit.do === 'fill') return filled(state, edit)
  const { marks, beside } = after(state, edit)
  const gone = state.marks.filter((m) => goneWith(edit).includes(m.id))
  return {
    ...state,
    marks,
    beside,
    aim: edit.do === 'aim' ? edit.to : state.aim,
    ...(edit.do === 'miss' && { misses: misses + edit.by, allMissed: allMissed || edit.all }),
    ...recorded(state, { ...now, at: Date.now() }, runOf(edit)),
    deleted: [...deleted, ...gone.flatMap((m) => m.foundAt ?? [])],
    lastId: state.lastId + Math.max(marks.length + beside.length, 1),
  }
}

/** Whether the marks hold work of the user; what a new search changed is none. */
export const isCorrected = ({ marks, deleted, past, ofShots, misses }: Marking): boolean =>
  ofShots ? past.length > 0 : deleted.length > 0 || misses !== 0 || marks.some((m) => m.look === 'hand')

/** How many marks the user changed. */
interface Corrections {
  added: number
  moved: number
  deleted: number
}

export function correctionsOf({ marks, deleted }: Marks): Corrections {
  const own = marks.filter((m) => m.look === 'hand')
  return {
    added: own.filter((m) => !m.foundAt).length,
    // one kept where it was found is none
    moved: own.filter((m) => m.foundAt?.[0] && apart(m, m.foundAt[0]) > 0).length,
    // a mark found twice left two places, the older one with a smaller reach
    deleted: deleted.filter((place) => place.reach === placeOf(place).reach).length,
  }
}

/** Those of `missed` that a search showed the user, or counted as left out: the marks and the deleted ones still know their place. */
export const shownOf = ({ marks, beside, deleted }: Marks, missed: readonly FoundMark[]): FoundMark[] => {
  const places = [...deleted, ...[...marks, ...beside].flatMap((m) => m.foundAt ?? [])]
  return missed.filter((f) => places.some((p) => apart(p, f) === 0))
}

/** Whether the scale is a guess the user has to accept before positions are saved. */
export const isGuess = (scale: PhotoScale): boolean =>
  scale.misfit === true ||
  scale.face?.approximate === true ||
  scale.source === 'guessed' ||
  scale.source === 'object-guessed'

/** Whether the search found neither a face nor an object: the size it takes for the paper or the holes is no scale to save by. */
export const foundNothing = (scale: PhotoScale): boolean => scale.source === 'paper' || scale.source === 'holes'

/** Px to the group's target, m: from the centre of the face on the photo, else `aim` (px) lies on the group's point of aim; undefined while the aim is missing. */
export function onGroup({ toTarget, face }: PhotoScale, group: Group, aim: Point | undefined): Matrix | undefined {
  if (face) return toTarget
  if (!aim) return undefined
  const zero = applyMatrix(toTarget, aim)
  return mul3([1, 0, group.aim.x - zero.x, 0, 1, group.aim.y - zero.y, 0, 0, 1], toTarget)
}

/** The points of the group's target for px, by {@link onGroup}. */
export function placer(
  scale: PhotoScale,
  group: Group,
  aim: Point | undefined,
): ((p: Point) => TargetPoint) | undefined {
  const toTarget = onGroup(scale, group, aim)
  return (
    toTarget &&
    ((p) => {
      const q = applyMatrix(toTarget, p)
      return { x: si(q.x), y: si(q.y) }
    })
  )
}

/** The marks that are saved: all but the unsure ones nobody kept. */
export const counted = (marks: readonly HoleMark[]): HoleMark[] => marks.filter((m) => m.look !== 'unsure')

/** What the marks are as shots of `group`, and its point of aim where that is measured again with them; undefined while the point of aim is missing. */
export function shotsOf(
  { marks, aim, ofShots, misses }: Marking,
  scale: PhotoScale,
  group: Group,
): Pick<PhotoShots, 'shots' | 'aim' | 'misses'> | undefined {
  const place = placer(scale, group, aim)
  if (!place) return undefined
  const movesAim = ofShots && scale.face && aim && (group.aim.x !== 0 || group.aim.y !== 0)
  return {
    shots: counted(marks).map((m) => ({ ...m.shot, ...place(m) })),
    misses,
    ...(movesAim && { aim: place(aim) }),
  }
}

/** What a confirmed photo gives: the shots, and the face they count from when the group has none, to suggest for it unless the user said yes to it. */
export interface PhotoShots {
  shots: Shot[]
  /** How many more misses the group has with them. */
  misses?: number
  aim?: TargetPoint
  faceId?: string | undefined
  /** The user was asked whether the photo shows this face, and said yes. */
  faceConfirmed?: boolean
  /** The photo itself; undefined when it could not be straightened. */
  picture?: StraightPicture | undefined
}

/** `group` with the shots of a photo in place of its own, and the face they count from, to confirm unless the user has: that of the shots replaced goes with them, as does the hole read from their photo. */
export const withPhotoShots = (group: Group, { shots, misses = 0, aim, faceId, faceConfirmed }: PhotoShots): Group => {
  const { suggestedFaceId: _, holeFromPhoto: __, ...rest } = group
  const suggested = withPhotoFace({ ...rest, shots: [] }, faceId)
  // not where the group keeps another face
  const isSure = faceConfirmed === true && faceId !== undefined && suggested.suggestedFaceId === faceId
  const next = isSure ? withGroupSetup(suggested, { faceId }) : suggested
  return withMisses({ ...next, ...(aim && { aim }), shots }, misses)
}
