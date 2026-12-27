import { Box, Button, Group, VisuallyHidden } from '@mantine/core'
import { useElementSize, useMediaQuery } from '@mantine/hooks'
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  type Ref,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react'
import { BoxShape, type EditMode } from './EditMode.tsx'
import { isBrowserKey } from './keys.ts'
import { Loupe, loupeZoom } from './Loupe.tsx'
import {
  around,
  centred,
  crossed,
  type DragBox,
  framed,
  inBox,
  inView,
  middleOf,
  nearest,
  onPhotoArea,
  type PhotoFrame,
  type PhotoPoint,
  type PhotoSize,
  type PhotoWindow,
  panned,
  showing,
  still,
  wholePhoto,
  windowHeight,
  zoomed,
} from './photo-window.ts'
import { isDouble, type Tap } from './second-tap.ts'
import { useText } from './text.ts'
import { type Finger, fingerAt, type Held, holdTime, useDropped, useHeldPage, useNoClick } from './use-drag.ts'

/** How a mark looks: a hole found for sure, one to check, one placed by hand, an end of a known distance, the point of aim. */
export type PhotoMarkLook = 'sure' | 'unsure' | 'hand' | 'point' | 'aim'

/** A mark on the photo, in photo px; `r` is the radius of the hole. */
export interface PhotoMark extends PhotoPoint {
  id: string
  r: number
  look: PhotoMarkLook
  /** Accessible name. */
  label: string
  /** A pointer in Add goes through it to the photo: a hole may lie under it. */
  through?: boolean
}

export interface PhotoViewProps {
  /** Accessible name of the photo. */
  label: string
  src: string
  size: PhotoSize
  marks: readonly PhotoMark[]
  /** `add`: a tap places a mark, or selects the one right under it, a finger also the one near it; one that rests on a mark selects it, elsewhere it places one. `move`: a drag moves any mark, not only the selected one. `delete`: a tap deletes a mark, a dragged box those inside. */
  mode?: Exclude<EditMode, 'aim'>
  selected?: string | undefined
  /** The place that `onSelect` told with the selected mark, while a hole may be there: a finger sets a mark there and does not drag the selected one. */
  beside?: PhotoPoint | undefined
  /** In Add too, a tap on a free place moves the selected mark there, as it does in Move; else it only lets go of it: a hole marked right stays where it is. A finger then takes a mark as a mouse does. */
  tapMoves?: boolean | undefined
  /** `beside`: where a finger tapped that took the mark in Add without being on it; a hole may be there. */
  onSelect: (id: string | undefined, beside?: PhotoPoint) => void
  /** A tap on no mark in Add, or the place button: a new mark at `p`. */
  onPlace: (p: PhotoPoint) => void
  /** `byKey`: one press of an arrow, of which a run is one change. */
  onMove: (id: string, p: PhotoPoint, byKey?: boolean) => void
  onDelete?: ((ids: readonly string[]) => void) | undefined
  /** That button was pressed where a mark is already, which got the focus. */
  onTaken?: (() => void) | undefined
  /** Name of the button that places a mark in the middle of the view; seen only while keys are used. */
  placeLabel: string
  /** Closed lines on the photo, such as the rings of the face found. */
  outlines?: readonly (readonly PhotoPoint[])[] | undefined
  /** Areas with a text, dashed. */
  regions?: readonly { outline: readonly PhotoPoint[]; text: string }[] | undefined
  /** What the view shows until the user moves it, with a little room around, such as the outline of the target; else the whole photo. */
  fitTo?: readonly PhotoPoint[] | undefined
  /** Takes the room of its parent, a flex column, and shows more than the photo where the shapes differ; else as tall as the photo's shape gives. */
  fills?: boolean
  /** What lies over the photo, such as a sign that it is being searched; it must let taps through. */
  over?: ReactNode
  /** More buttons beside those of the view. */
  children?: ReactNode
}

/** A press within this many screen px of a mark takes the mark: a 44 px target. Not a tap in Add: holes that touch are normal, so one beside a hole is the next hole. */
const reach = 22
/** The same for the tap of a finger in Add. Half the marks have the next one within 14 px on a phone: a longer reach hits no more marks and takes more taps that were meant for a hole beside one. */
const addReach = 13

const colours: Readonly<Record<PhotoMarkLook, string>> = {
  sure: 'var(--mantine-color-blue-7)',
  // 4.5:1 on white, for the text of an area
  unsure: '#c9430c',
  hand: 'var(--mantine-color-teal-8)',
  point: 'var(--mantine-color-grape-7)',
  aim: 'var(--mantine-color-red-7)',
}

/** A mark's drawing about 0, 0: each look has its own shape, on a white edge that shows on any photo. */
function MarkShape({ look, r }: { look: PhotoMarkLook; r: number }): ReactElement {
  const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  const cross = `M${-r} 0H${r}M0 ${-r}V${r}`
  const shape = (stroke: string, strokeWidth: number, dash?: string) => (
    <g stroke={stroke} strokeWidth={strokeWidth} {...line}>
      {look !== 'point' && <circle r={r} strokeDasharray={dash} {...line} />}
      {look === 'hand' && <path d={`M${-r / 2} 0H${r / 2}M0 ${-r / 2}V${r / 2}`} {...line} />}
      {(look === 'aim' || look === 'point') && <path d={cross} transform="scale(1.6)" {...line} />}
    </g>
  )
  return (
    <>
      {shape('#fff', 5)}
      {shape(colours[look], 2.5, look === 'unsure' ? '4 3' : undefined)}
    </>
  )
}

/** The drawing of a look on its own, for a legend. */
export const PhotoMarkIcon = ({ look }: { look: PhotoMarkLook }): ReactElement => (
  <svg width="24" height="24" viewBox="-12 -12 24 24" aria-hidden="true">
    <MarkShape look={look} r={7} />
  </svg>
)

const arrows: Readonly<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** How many marks on a key takes the focus; undefined for another key. */
function goneBy(key: string): number | undefined {
  if (key === 'Home') return Number.NEGATIVE_INFINITY
  if (key === 'End') return Number.POSITIVE_INFINITY
  return arrows[key] && Math.sign(arrows[key][0] + arrows[key][1])
}

/** A pointer on the photo, client px. */
interface Pointer {
  x: number
  y: number
}

interface Gesture extends Held {
  pointers: Map<number, Pointer>
  start: Pointer
  /** The points under the finger as it came down and now. */
  from: PhotoPoint
  to: PhotoPoint
  /** The mark under the first pointer that a drag moves, and where it was: the selected one, or in Move the nearest. */
  grab?: PhotoMark | undefined
  /** Where a drag in Delete starts its box, until a second finger comes. */
  corner?: PhotoPoint | undefined
  /** No longer a tap: it moved, or a second finger came. */
  moved: boolean
}

interface GestureProps {
  svg: RefObject<SVGSVGElement | null>
  size: PhotoSize
  marks: readonly PhotoMark[]
  mode: Exclude<EditMode, 'aim'>
  selected: string | undefined
  beside?: PhotoPoint | undefined
  tapMoves?: boolean | undefined
  /** The main pointer of the device is a finger. */
  coarse: boolean
  view: PhotoWindow
  setView: (change: (v: PhotoWindow) => PhotoWindow) => void
  /** The nearest point on the photo. */
  onPhoto: (p: PhotoPoint) => PhotoPoint
  onSelect: PhotoViewProps['onSelect']
  onPlace: PhotoViewProps['onPlace']
  onMove: PhotoViewProps['onMove']
  onDelete: (ids: readonly string[]) => void
}

const moved = (p: PhotoPoint, dx: number, dy: number): PhotoPoint => ({ x: p.x + dx, y: p.y + dy })

const midOf = (ps: readonly Pointer[]) => ({
  x: ps.reduce((a, p) => a + p.x, 0) / ps.length,
  y: ps.reduce((a, p) => a + p.y, 0) / ps.length,
})
const apart = ([a, b]: readonly Pointer[]) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0)

/** The mark gets the focus, so that the keys go on with it. */
const focusMark = (svg: SVGSVGElement | null, id: string) =>
  svg?.querySelector<SVGGElement>(`[data-mark="${CSS.escape(id)}"]`)?.focus({ preventScroll: true })

/** Photo px per screen px, and the photo point under a client point. */
function pointIn(svg: SVGSVGElement | null, view: PhotoWindow, p: Pointer): { k: number; point: PhotoPoint } {
  const area = svg?.getBoundingClientRect()
  const k = area && area.width > 0 ? view.w / area.width : 1
  return { k, point: { x: view.x + (p.x - (area?.left ?? 0)) * k, y: view.y + (p.y - (area?.top ?? 0)) * k } }
}

/** The marks that a pointer can take: the selected one always, as a tap on it lets go of it. */
const takable = ({ marks, mode, selected }: Pick<GestureProps, 'marks' | 'mode' | 'selected'>) =>
  mode === 'add' ? marks.filter((m) => !m.through || m.id === selected) : marks

function markNear(props: GestureProps, { k, point }: ReturnType<typeof pointIn>): PhotoMark | undefined {
  const marks = takable(props)
  const i = nearest(marks, point, reach * k)
  return i === undefined ? undefined : marks[i]
}

/** A tap at `p`, on `mark` or beside every mark. */
function tapped(props: GestureProps, mark: PhotoMark | undefined, p: PhotoPoint, beside?: PhotoPoint): void {
  const { mode, selected } = props
  if (mark && mark.id !== selected) focusMark(props.svg.current, mark.id)
  else props.svg.current?.focus({ preventScroll: true })
  if (mode === 'delete') {
    if (mark) props.onDelete([mark.id])
  } else if (mark) props.onSelect(mark.id === selected ? undefined : mark.id, beside)
  else if (selected !== undefined) {
    if (mode === 'move' || props.tapMoves) props.onMove(selected, p)
    props.onSelect(undefined)
  } else if (mode === 'add') props.onPlace(p)
}

/** What a finger covers: where it is, and the point it sets or the mark it moves; undefined while a lift would change nothing. */
interface Covered extends Pick<Gesture, 'from' | 'to'> {
  finger: Finger
  of: PhotoPoint | undefined
}

/** A pen counts as a finger on a screen made for fingers. */
const isFinger = ({ pointerType }: PointerEvent, { coarse }: Pick<GestureProps, 'coarse'>) =>
  pointerType === 'touch' || (pointerType === 'pen' && coarse)

/** Whether a finger at `point` is back where it tapped beside the selected mark `own`: nearer to that place than to the mark, and not on the mark. */
const isBeside = ({ beside, view }: GestureProps, own: PhotoMark, { k, point }: ReturnType<typeof pointIn>) =>
  beside !== undefined &&
  nearest([beside, own], point, addReach * k) === 0 &&
  nearest([own], point, drawnR(own, view)) === undefined

/** What the first pointer begins. */
function begin(e: PointerEvent<SVGSVGElement>, props: GestureProps): Gesture {
  const { svg, marks, mode, selected, view } = props
  const start = { x: e.clientX, y: e.clientY }
  const under = pointIn(svg.current, view, start)
  const { k, point } = under
  const own = marks.find((m) => m.id === selected)
  const onOwn = own && Math.hypot(own.x - point.x, own.y - point.y) <= Math.max(reach * k, own.r)
  const other = mode === 'move' ? markNear(props, under) : undefined
  const finger = isFinger(e, props) ? fingerAt(e, k) : undefined
  return {
    pointers: new Map([[e.pointerId, start]]),
    start,
    from: point,
    to: point,
    grab: other ?? (onOwn && !(finger && isBeside(props, own, under)) ? own : undefined),
    corner: mode === 'delete' ? point : undefined,
    // a second finger of the page, the first beside the photo
    moved: !e.isPrimary,
    held: false,
    finger,
  }
}

/** The view after the fingers went from `before` to `after`; `k` and `point` are those of the middle before. */
function followed(
  view: PhotoWindow,
  size: PhotoSize,
  { k, point }: ReturnType<typeof pointIn>,
  [before, after]: readonly [readonly Pointer[], readonly Pointer[]],
): PhotoWindow {
  const [from, to] = [midOf(before), midOf(after)]
  const by = after.length > 1 && apart(before) > 0 ? apart(after) / apart(before) : 1
  return panned(zoomed(view, size, by, point), size, (from.x - to.x) * (k / by), (from.y - to.y) * (k / by))
}

/** What is down on the photo and what it shows, until it ends or is dropped. */
function useGesture(svg: GestureProps['svg']) {
  const gesture = useRef<Gesture>(undefined)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const noTap = useRef(false)
  const [dragged, setDragged] = useState<PhotoMark>()
  const [box, setBox] = useState<DragBox>()
  const [covered, setCovered] = useState<Covered>()
  const end = useCallback((next?: Gesture) => {
    const g = next ?? gesture.current
    clearTimeout(timer.current)
    noTap.current = g !== undefined && (g.moved || g.held)
    gesture.current = next
    setDragged(undefined)
    setBox(undefined)
    setCovered(undefined)
  }, [])
  /** What the first finger began is over; the fingers that are down still pan and zoom. */
  const drop = useCallback(() => {
    const g = gesture.current
    if (g) end({ ...g, grab: undefined, corner: undefined, held: false, moved: true })
  }, [end])
  useHeldPage(svg, gesture)
  useNoClick(svg, noTap)
  useDropped(svg, gesture, drop)
  const cover = ({ finger, from, to }: Gesture, of: PhotoPoint | undefined) =>
    finger && setCovered({ finger, from, to, of })
  /** Calls `then` once the finger has rested. */
  const rest = (then: () => void) => {
    timer.current = setTimeout(then, holdTime)
  }
  const stir = () => clearTimeout(timer.current)
  return { gesture, rest, stir, dragged, setDragged, box, setBox, covered, cover, end, drop }
}

/** `p` where a mark can be set: on the part of the photo in view, as a finger that left it changed its mind. */
function settableIn({ view, size, onPhoto }: GestureProps, p: PhotoPoint): PhotoPoint | undefined {
  const seen = onPhoto(inView(p, view, size))
  return Math.hypot(seen.x - p.x, seen.y - p.y) < 1e-6 ? p : undefined
}

/** The mark that `p` lies on, each as large as `r` says. */
function crossedMark(
  props: GestureProps,
  p: PhotoPoint,
  r: (m: PhotoMark, view: PhotoWindow) => number,
): PhotoMark | undefined {
  const marks = takable(props)
  const holes = marks.map((m) => ({ ...m, r: r(m, props.view) }))
  const i = crossed(holes, p)
  return i === undefined ? undefined : marks[i]
}

const idsIn = (marks: readonly PhotoMark[], box: Parameters<typeof inBox>[1]) =>
  inBox(marks, box).flatMap((i) => marks[i]?.id ?? [])

/** A tap at `under`, on the photo or beside it. */
function tappedAt(props: GestureProps, under: ReturnType<typeof pointIn>, byFinger: boolean): void {
  const { k, point } = under
  const p = onPhotoArea(point, props.size)
  if (props.mode !== 'add') return tapped(props, markNear(props, under), p)
  const on = crossedMark(props, point, drawnR)
  if (on || !byFinger || props.tapMoves) return tapped(props, on, p)
  tapped(
    props,
    crossedMark(props, point, () => addReach * k),
    p,
    p,
  )
}

/** A finger that rested lifted with the cross of the loupe at `p`; `from`: where it came down, if it only rested. */
function rested(props: GestureProps, p: PhotoPoint, from: PhotoPoint | undefined): void {
  // a slow tap, which may drift off a small mark
  const on = from && crossedMark(props, from, drawnR)
  if (on || props.mode !== 'add' || props.tapMoves) return tapped(props, on, p)
  // also with a mark selected: only a tap lets go of it
  props.svg.current?.focus({ preventScroll: true })
  if (props.selected !== undefined) props.onSelect(undefined)
  props.onPlace(p)
}

/** Taps, drags and pinches on the photo; `dragged` is where the mark being dragged is now, `box` the box of Delete, `covered` what the loupe shows. A finger that rests looks for the place where a tap would set a mark; before that its drag pans. */
function useGestures(props: GestureProps) {
  const { svg, size, marks, mode, selected, view, setView, onPhoto } = props
  const begun = useGesture(svg)
  const { gesture: gestureRef, dragged, cover, end } = begun
  const lastTap = useRef<Tap>(undefined)
  const at = (p: Pointer) => pointIn(svg.current, view, p)
  const settable = (p: PhotoPoint) => settableIn(props, p)
  /** A tap at `under`; the second one of a double tap is none. */
  const tap = (e: PointerEvent, under: ReturnType<typeof at>) => {
    const now = { x: e.clientX, y: e.clientY, time: e.timeStamp }
    // a mouse stays where it is
    if (isDouble(now, lastTap.current, e.pointerType === 'mouse' ? still : undefined)) return
    lastTap.current = now
    tappedAt(props, under, isFinger(e, props))
  }
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    // a first finger starts anew: the end of the one before is not told where the photo moved in the page, as when the phone is turned
    if (gestureRef.current && !e.isPrimary) {
      begun.drop()
      gestureRef.current.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      return
    }
    const g = begin(e, props)
    end(g)
    const sets = mode === 'add' || (mode === 'move' && selected !== undefined)
    if (!g.finger || g.moved || g.grab || !sets) return
    begun.rest(() => {
      g.held = true
      cover(g, settable(g.to))
    })
  }
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const g = gestureRef.current
    if (!g?.pointers.has(e.pointerId)) return
    const before = [...g.pointers.values()]
    const now = { x: e.clientX, y: e.clientY }
    g.pointers.set(e.pointerId, now)
    g.moved ||= Math.hypot(now.x - g.start.x, now.y - g.start.y) > still
    const { k, point: here } = at(now)
    g.to = here
    if (g.held) return cover(g, settable(here))
    if (!g.moved) return
    begun.stir()
    if (g.corner) return begun.setBox({ from: g.corner, to: inView(here, view, size) })
    if (g.grab) {
      const to = onPhoto(moved(g.grab, (now.x - g.start.x) * k, (now.y - g.start.y) * k))
      begun.setDragged({ ...g.grab, ...to })
      return cover(g, to)
    }
    const after = [...g.pointers.values()]
    setView((v) => followed(v, size, at(midOf(before)), [before, after]))
  }
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const g = gestureRef.current
    if (!g?.pointers.delete(e.pointerId) || g.pointers.size > 0) return
    const p = at({ x: e.clientX, y: e.clientY })
    if (g.held) {
      const to = settable(g.to)
      if (to) rested(props, to, g.moved ? undefined : g.from)
    } else if (!g.moved) tap(e, p)
    else if (g.corner) {
      // a box still open when the mode changes deletes nothing
      const ids = mode === 'delete' ? idsIn(marks, { from: g.corner, to: inView(p.point, view, size) }) : []
      if (ids.length > 0) props.onDelete(ids)
    } else if (dragged) {
      props.onMove(dragged.id, { x: dragged.x, y: dragged.y })
      focusMark(svg.current, dragged.id)
    }
    end()
  }
  return {
    dragged,
    box: mode === 'delete' ? begun.box : undefined,
    covered: begun.covered,
    /** The browser would give the focus to the mark on top; after a touch this press comes last, when `tapped` has given it. */
    press: (e: MouseEvent) => {
      e.preventDefault()
      if (gestureRef.current) svg.current?.focus({ preventScroll: true })
    },
    handlers: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: () => end() },
  }
}

const pathOf = (ps: readonly PhotoPoint[]) => ps.map((p) => `${p.x},${p.y}`).join(' ')

/** Lines and dashed areas over the photo; `unit` is a photo px size that is readable in the view. */
function Drawings({ outlines, regions, unit }: Pick<PhotoViewProps, 'outlines' | 'regions'> & { unit: number }) {
  const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <>
      {outlines?.map((o) => (
        <g key={pathOf(o.slice(0, 2))} aria-hidden="true">
          <polygon points={pathOf(o)} stroke="#fff" strokeWidth={4} {...line} />
          <polygon points={pathOf(o)} stroke="var(--mantine-color-blue-7)" strokeWidth={1.5} {...line} />
        </g>
      ))}
      {regions?.map((r) => (
        <g key={pathOf(r.outline)} role="img" aria-label={r.text}>
          <polygon points={pathOf(r.outline)} stroke="#fff" strokeWidth={5} {...line} />
          <polygon
            points={pathOf(r.outline)}
            stroke={colours.unsure}
            strokeWidth={2.5}
            strokeDasharray="10 5"
            {...line}
          />
          <text
            x={Math.min(...r.outline.map((p) => p.x))}
            y={Math.min(...r.outline.map((p) => p.y)) - unit / 2}
            fontSize={unit}
            fontWeight={700}
            fill={colours.unsure}
            stroke="#fff"
            strokeWidth={unit / 4}
            paintOrder="stroke"
            aria-hidden="true"
          >
            {r.text}
          </text>
        </g>
      ))}
    </>
  )
}

/** The least radius of a mark, so that it shows in a view of the whole photo. */
const markSize = (view: PhotoWindow) => view.w * 0.012
/** The radius of a mark as the photo draws it. */
const drawnR = (m: PhotoMark, view: PhotoWindow) => Math.max(m.r, markSize(view))
/** The radius of the ring around a small selected mark on a screen for fingers, which may have come down beside it: holes that touch it stay in view, screen px. */
const ringR = 22
/** The radius of a mark in the loupe: nearly always that of its hole. */
const loupeR = (m: PhotoMark, view: PhotoWindow) => Math.max(m.r, markSize(view) / loupeZoom)

/** What shows a mark of radius `r` as selected: its frame, and a ring around that where it is small. */
function Selected({ r, ring }: { r: number; ring: number }): ReactElement {
  const half = r * 1.7
  const box = { x: -half, y: -half, width: 2 * half, height: 2 * half }
  const white = { stroke: '#fff', strokeWidth: 5, vectorEffect: 'non-scaling-stroke' as const }
  const black = { stroke: '#000', strokeWidth: 2, vectorEffect: 'non-scaling-stroke' as const }
  return (
    <>
      <rect {...box} fill="rgb(255 255 255 / 25%)" {...white} />
      <rect {...box} fill="none" {...black} />
      {/* clear of the corners of the frame */}
      {ring > r * 2.6 && (
        <>
          <circle r={ring} fill="none" {...white} />
          <circle r={ring} fill="none" {...black} />
        </>
      )}
    </>
  )
}

/** One mark: a focusable button with the keys of a shot on the target: the arrows, Home and End go to another, Alt and an arrow moves it (Shift: ten steps), Delete removes it, Enter selects it. */
function Mark(props: {
  mark: PhotoMark
  view: PhotoWindow
  selected: boolean
  /** The radius of a ring around the frame of a small selected mark, photo px; 0 for none. */
  ring: number
  onSelect: () => void
  /** The focus goes `by` so many marks on. */
  onGo: (by: number) => void
  onMove: (p: PhotoPoint) => void
  onDelete: () => void
  onFocus: () => void
  /** The mark that Tab goes to. */
  tabStop: boolean
  /** The id of the text that says what the keys do. */
  hint: string
}): ReactElement {
  const { mark: m, view, selected } = props
  const r = drawnR(m, view)
  const keys = (e: KeyboardEvent) => {
    const step = (view.w / 400) * (e.shiftKey ? 10 : 1)
    const arrow = arrows[e.key]
    const by = goneBy(e.key)
    // also keeps Alt+Left from going back a page
    if (arrow && e.altKey && !e.ctrlKey && !e.metaKey)
      props.onMove({ x: m.x + arrow[0] * step, y: m.y + arrow[1] * step })
    else if (isBrowserKey(e)) return
    else if (by !== undefined) props.onGo(by)
    else if (['Delete', 'Backspace', 'Enter', ' '].includes(e.key)) {
      // a held key acts once
      if (!e.repeat) (e.key === 'Enter' || e.key === ' ' ? props.onSelect : props.onDelete)()
    } else return
    e.preventDefault()
    e.stopPropagation()
  }
  return (
    <g
      className="photo-mark"
      data-mark={m.id}
      role="button"
      tabIndex={props.tabStop ? 0 : -1}
      aria-label={m.label}
      aria-describedby={props.hint}
      aria-pressed={selected}
      transform={`translate(${m.x} ${m.y})`}
      onKeyDown={keys}
      onFocus={props.onFocus}
      // a screen reader clicks without a pointer; a pointer's tap is read by the photo
      onClick={(e) => e.detail === 0 && props.onSelect()}
    >
      {selected && <Selected r={r} ring={props.ring} />}
      <circle r={r} fill="transparent" />
      <MarkShape look={m.look} r={r} />
    </g>
  )
}

/** Out of sight, but with its size and its place in the tab order, also for a screen reader. */
const unseen: CSSProperties = { position: 'absolute', top: 0, left: 0, opacity: 0, pointerEvents: 'none' }

/** Zoom, the whole photo, and a mark in the middle of the view: the photo without gestures. The last shows for the keyboard only, as a tap sets a mark where it is wanted. */
function Tools(props: {
  zoom: (by: number) => void
  whole: () => void
  isWhole: boolean
  placeLabel: string
  onPlace: () => void
  /** The photo is used by keyboard. */
  byKey: boolean
  children: ReactNode
}): ReactElement {
  const t = useText()
  return (
    <Group gap="xs" mt="xs" pos="relative">
      <Button
        variant="default"
        px="sm"
        aria-label={t('photo.zoomOut')}
        disabled={props.isWhole}
        onClick={() => props.zoom(0.5)}
      >
        −
      </Button>
      <Button variant="default" px="sm" aria-label={t('photo.zoomIn')} onClick={() => props.zoom(2)}>
        +
      </Button>
      <Button variant="default" px="sm" aria-label={t('photo.fitPhoto')} disabled={props.isWhole} onClick={props.whole}>
        {t('photo.fit')}
      </Button>
      <Button variant="default" px="sm" style={props.byKey ? undefined : unseen} onClick={props.onPlace}>
        {props.placeLabel}
      </Button>
      {props.children}
    </Group>
  )
}

/** The photo's own keys: arrows pan, + and - zoom, Delete deletes the selected mark. */
const viewKeys = (e: KeyboardEvent, size: PhotoSize, setView: GestureProps['setView'], onDelete: () => void) => {
  if (isBrowserKey(e)) return
  const arrow = arrows[e.key]
  if (arrow) setView((v) => panned(v, size, (arrow[0] * v.w) / 10, (arrow[1] * v.w) / 10))
  else if (e.key === '+' || e.key === '=') setView((v) => zoomed(v, size, 2, middleOf(v, size)))
  else if (e.key === '-') setView((v) => zoomed(v, size, 0.5, middleOf(v, size)))
  else if (e.key === 'Delete' || e.key === 'Backspace') {
    if (!e.repeat) onDelete()
  } else return
  e.preventDefault()
}

/** What the place button does: a mark at `middle` that gets the focus, or the focus for the one already there, never two on one spot. */
function usePlacing(
  svg: RefObject<SVGSVGElement | null>,
  marks: readonly PhotoMark[],
  { onPlace, onTaken }: Pick<PhotoViewProps, 'onPlace' | 'onTaken'>,
): (middle: PhotoPoint) => void {
  const before = useRef<ReadonlySet<string>>(undefined)
  useEffect(() => {
    const placed = before.current && marks.findLast((m) => !before.current?.has(m.id))
    if (!placed) return
    before.current = undefined
    focusMark(svg.current, placed.id)
  }, [svg, marks])
  return (middle) => {
    // a hole may lie on the point of aim
    const there = marks.find((m) => m.look !== 'aim' && Math.hypot(m.x - middle.x, m.y - middle.y) < m.r / 2)
    if (there) {
      onTaken?.()
      return focusMark(svg.current, there.id)
    }
    before.current = new Set(marks.map((m) => m.id))
    onPlace(middle)
  }
}

/** The part in view, which starts at `fitTo`; what the user moved it to is kept as a place on the photo, as the frame changes with the screen. */
function usePhotoWindow(frame: PhotoFrame, fitTo: readonly PhotoPoint[] | undefined) {
  const { left, top } = frame
  const [own, setOwn] = useState<{ middle: PhotoPoint; w: number }>()
  const viewOf = (place: typeof own): PhotoWindow => {
    if (place) return centred(moved(place.middle, left, top), place.w, frame)
    return fitTo?.length
      ? around(
          fitTo.map((p) => moved(p, left, top)),
          frame,
        )
      : wholePhoto(frame)
  }
  const setView = (change: (v: PhotoWindow) => PhotoWindow) =>
    setOwn((place) => {
      const now = viewOf(place)
      const next = change(now)
      if (next === now) return place
      return { middle: moved(middleOf(next, frame), -left, -top), w: next.w }
    })
  return { view: viewOf(own), setView }
}

/** The photo and its marks around the point that a finger covers, only where they can be seen: a bar of the page may lie on the photo. */
function PhotoLoupe(props: {
  covered: Covered
  photo: ReactElement
  marks: readonly PhotoMark[]
  view: PhotoWindow
}): ReactElement | null {
  const { covered, photo, marks, view } = props
  const { finger, from, to, of } = covered
  if (!of) return null
  const { k, above, below } = finger
  return (
    <Loupe finger={to} of={of} k={k} view={{ x: view.x, w: view.w, y: from.y - above * k, h: (above + below) * k }}>
      {photo}
      {marks.map((m) => (
        <g key={m.id} transform={`translate(${m.x} ${m.y})`}>
          <MarkShape look={m.look} r={loupeR(m, view)} />
        </g>
      ))}
    </Loupe>
  )
}

/** The style of the photo's area: as large as its place, or by the photo's own shape. */
const areaStyle = (size: PhotoSize, fills: boolean, mode: EditMode): CSSProperties => ({
  ...(fills
    ? { position: 'absolute', inset: 0, width: '100%', height: '100%' }
    : {
        display: 'block',
        margin: '0 auto',
        width: `min(100%, 60dvh * ${size.width / size.height})`,
        aspectRatio: `${size.width} / ${size.height}`,
      }),
  borderRadius: 8,
  cursor: mode === 'move' ? 'grab' : 'crosshair',
  userSelect: 'none',
  WebkitUserSelect: 'none',
})

/** A photo with marks: tap to place one, drag a mark (or tap it, then the photo) to move it, by `mode` and `tapMoves`; pinch or the buttons zoom, a drag pans. */
export function PhotoView(props: PhotoViewProps): ReactElement {
  const { size: photo, fills = false } = props
  const { ref, width, height } = useElementSize()
  const coarse = useMediaQuery('(pointer: coarse)')
  const frame = framed(photo, fills ? { width, height } : undefined)
  const { left, top } = frame
  const onPhoto = (p: PhotoPoint) => onPhotoArea(moved(p, -left, -top), photo)
  /** Beside the photo there is nothing to mark. */
  const markable = (p: PhotoPoint) => {
    const at = onPhoto(p)
    return at.x === p.x - left && at.y === p.y - top ? at : undefined
  }
  // inside, every point counts from the corner of the frame
  return (
    <InFrame
      {...props}
      frame={frame}
      area={ref}
      coarse={coarse}
      ring={coarse && width > 0 ? ringR / width : 0}
      marks={props.marks.map((m) => ({ ...m, ...moved(m, left, top) }))}
      beside={props.beside && moved(props.beside, left, top)}
      onSelect={(id, beside) => props.onSelect(id, beside && markable(beside))}
      onPlace={(p) => {
        const at = markable(p)
        if (at) props.onPlace(at)
      }}
      onMove={(id, p, ...byKey) => props.onMove(id, onPhoto(p), ...byKey)}
    />
  )
}

interface MarksProps extends Pick<GestureProps, 'size' | 'marks' | 'mode' | 'selected' | 'view' | 'setView'> {
  box: DragBox | undefined
  ring: number
  onSelect: PhotoViewProps['onSelect']
  onMove: PhotoViewProps['onMove']
  onDelete: (ids: readonly string[]) => void
  /** Gives the mark the focus. */
  onGo: (id: string) => void
  hint: string
}

/** The marks as buttons on the photo, one of them in the tab order: the last one that had the focus; and the box of Delete. */
function Marks(props: MarksProps): ReactElement {
  const { size, marks, mode, selected, view, setView, box, onSelect, onMove, onDelete, onGo } = props
  const boxed = new Set(box && inBox(marks, box))
  const [last, setLast] = useState<string>()
  const stop = marks.find((m) => m.id === last) ?? marks[0]
  return (
    <>
      {marks.map((m, i) => (
        <Mark
          key={m.id}
          mark={m}
          view={view}
          selected={m.id === selected || boxed.has(i)}
          ring={m.id === selected ? props.ring * view.w : 0}
          onSelect={() => (mode === 'delete' ? onDelete([m.id]) : onSelect(m.id === selected ? undefined : m.id))}
          onGo={(by) => {
            const to = marks[Math.min(Math.max(i + by, 0), marks.length - 1)]
            if (to) onGo(to.id)
          }}
          onMove={(p) => {
            const to = onPhotoArea(p, size)
            onMove(m.id, to, true)
            setView((v) => showing(v, size, to))
          }}
          onDelete={() => onDelete([m.id])}
          onFocus={() => {
            setLast(m.id)
            setView((v) => showing(v, size, m))
          }}
          tabStop={m === stop}
          hint={props.hint}
        />
      ))}
      {box && <BoxShape box={box} />}
    </>
  )
}

interface FrameProps extends PhotoViewProps, Pick<GestureProps, 'coarse'> {
  frame: PhotoFrame
  area: Ref<HTMLDivElement>
  /** The radius of the ring of the selected mark, as a share of the width in view. */
  ring: number
}

function InFrame(props: FrameProps): ReactElement {
  const { label, src, size: photo, frame: size, marks, mode = 'add', fills = false, onSelect, onPlace, onMove } = props
  // a tap moves the selected mark or lets go of it, so one that is gone must not stay selected
  const selected = marks.find((m) => m.id === props.selected)?.id
  const t = useText()
  const svg = useRef<SVGSVGElement>(null)
  const { view, setView } = usePhotoWindow(size, props.fitTo)
  const place = usePlacing(svg, marks, { onPlace, onTaken: props.onTaken })
  const onDelete = (ids: readonly string[]) => {
    if (!props.onDelete) return
    // a mark that had the focus goes
    svg.current?.focus({ preventScroll: true })
    props.onDelete(ids)
  }
  const { left, top } = size
  const { dragged, box, covered, press, handlers } = useGestures({
    ...props,
    svg,
    size,
    mode,
    selected,
    view,
    setView,
    onPhoto: (p) => moved(onPhotoArea(moved(p, -left, -top), photo), left, top),
    onDelete,
  })
  const [byKey, setByKey] = useState(false)
  const hint = useId()
  const isWhole = view.w >= size.width
  const shown = marks.map((m) => (dragged?.id === m.id ? dragged : m))
  const picture = <image href={src} x={left} y={top} width={photo.width} height={photo.height} />
  return (
    <Box
      style={fills ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } : undefined}
      // the key that brings the focus here is let go here
      onKeyUp={() => setByKey(true)}
    >
      <Box ref={props.area} style={{ position: 'relative', ...(fills && { flex: 1, minHeight: 0 }) }}>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrows pan a zoomed photo; each mark is a button, and the button under the photo places one */}
        <svg
          ref={svg}
          // the first focus of a window it is in
          data-autofocus
          role="group"
          aria-label={label}
          aria-describedby={marks.length > 0 ? hint : undefined}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable to pan by keyboard
          tabIndex={0}
          viewBox={`${view.x} ${view.y} ${view.w} ${windowHeight(view, size)}`}
          style={{
            ...areaStyle(photo, fills, mode),
            // the page scrolls from the whole photo in Add; zoomed in, or with a mark selected, a drag is the photo's
            touchAction: mode === 'add' && isWhole && selected === undefined ? 'pan-y' : 'none',
          }}
          onKeyDown={(e) => viewKeys(e, size, setView, () => selected !== undefined && onDelete([selected]))}
          onMouseDown={press}
          {...handlers}
          // not as it comes down: the photo may take the room of the button, and another size drops the gesture
          onPointerUpCapture={() => setByKey(false)}
        >
          <g transform={`translate(${left} ${top})`}>
            <image href={src} width={photo.width} height={photo.height} />
            <Drawings outlines={props.outlines} regions={props.regions} unit={view.w / 26} />
          </g>
          <Marks
            {...{ size, marks: shown, mode, selected, view, setView, box, onSelect, onMove, onDelete, hint }}
            ring={props.ring}
            onGo={(id) => focusMark(svg.current, id)}
          />
          {covered && <PhotoLoupe covered={covered} photo={picture} marks={shown} view={view} />}
        </svg>
        {props.over}
      </Box>
      <VisuallyHidden id={hint}>{t('photo.keys')}</VisuallyHidden>
      <Tools
        zoom={(by) => setView((v) => zoomed(v, size, by, marks.find((m) => m.id === selected) ?? middleOf(v, size)))}
        whole={() => setView(() => wholePhoto(size))}
        isWhole={isWhole}
        placeLabel={props.placeLabel}
        onPlace={() => place(middleOf(view, size))}
        byKey={byKey}
      >
        {props.children}
      </Tools>
    </Box>
  )
}
