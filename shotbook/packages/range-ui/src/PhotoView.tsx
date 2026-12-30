import { ActionIcon, Box, Button, Group, VisuallyHidden } from '@mantine/core'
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
import { isBrowserKey } from './keys.ts'
import { LineIcon } from './LineIcon.tsx'
import { Loupe } from './Loupe.tsx'
import {
  around,
  centred,
  crossed,
  framed,
  freeSpot,
  inView,
  middleOf,
  onPhotoArea,
  type PhotoFrame,
  type PhotoPoint,
  type PhotoSize,
  type PhotoWindow,
  panned,
  showing,
  still,
  type ToolStyle,
  toolSize,
  wholePhoto,
  windowHeight,
  zoomed,
} from './photo-window.ts'
import { isDouble, type Tap } from './second-tap.ts'
import { useText } from './text.ts'
import { type Held, holdTime, useDropped, useHeldPage, useNoClick } from './use-drag.ts'

/** How a mark looks: a hole found for sure, one to check, one placed by hand, an end of a known distance, the point of aim, a place suggested for one. */
export type PhotoMarkLook = 'sure' | 'unsure' | 'hand' | 'point' | 'aim' | 'offer'

/** A mark on the photo, in photo px; `r` is the radius of the hole. */
export interface PhotoMark extends PhotoPoint {
  id: string
  r: number
  look: PhotoMarkLook
  /** Accessible name. */
  label: string
  /** So many marks lie on this place, at the first of them. */
  times?: number | undefined
  /** A pointer goes through it to the photo, unless it is selected: a hole may lie under it. */
  through?: boolean
  /** Its number, on a sign up left of it that a pointer can take too, and drags at once. */
  badge?: string
}

/** A place suggested for a mark, in photo px: a dashed circle, no mark yet. */
export type PhotoOffer = Omit<PhotoMark, 'look' | 'times' | 'through' | 'badge'>

export interface PhotoViewProps {
  /** Accessible name of the photo. */
  label: string
  /** What the keys do, where the marks are called something else. */
  keys?: string
  src?: string
  /** What the marks lie on in place of the photo `src`, drawn in the same px. */
  picture?: ReactElement
  size: PhotoSize
  /** How far Alt and an arrow move a mark, px; else by the part in view. */
  step?: number | undefined
  marks: readonly PhotoMark[]
  /** Under the marks: a tap near the middle of one, but on no mark, places one right there. */
  offers?: readonly PhotoOffer[] | undefined
  selected?: string | undefined
  /** A tap on a free place moves the selected mark there; else it only lets go of it: a hole marked right stays where it is. A finger then takes a mark as a mouse does. */
  tapMoves?: boolean | undefined
  /** `beside`: where a finger tapped that took the mark without being on it; a hole may be there. */
  onSelect: (id: string | undefined, beside?: PhotoPoint) => void
  /** A tap on no mark while none is selected, a finger that rested, or the place button: a new mark at `p`. */
  onPlace: (p: PhotoPoint) => void
  /** `byKey`: one press of an arrow, of which a run is one change. */
  onMove: (id: string, p: PhotoPoint, byKey?: boolean) => void
  onDelete?: ((ids: readonly string[]) => void) | undefined
  /** That button was pressed where a mark is already, which got the focus. */
  onTaken?: (() => void) | undefined
  /** Name of the button that places a mark in the middle of the view; seen only while keys are used. None where nothing is to place. */
  placeLabel: string | undefined
  /** The diameter of a hole, px: what a finger covers is shown as large as that needs. */
  hole: number
  /** What a tap on a free place sets; else a hole. */
  places?: PhotoMarkLook | undefined
  /** Closed lines on the photo, such as the rings of the face found. */
  outlines?: readonly (readonly PhotoPoint[])[] | undefined
  /** Dashed areas, with a text or without. */
  regions?: readonly { outline: readonly PhotoPoint[]; text?: string }[] | undefined
  /** What the view shows until the user moves it, with a little room around, such as the outline of the target; else the whole photo. */
  fitTo?: readonly PhotoPoint[] | undefined
  /** What the button beside the zoom shows, and its words, such as the whole target; else the whole photo. */
  whole?: { points: readonly PhotoPoint[]; label: string } | undefined
  /** Takes the room of its parent, a flex column, and shows more than the photo where the shapes differ; else as tall as the photo's shape gives. */
  fills?: boolean
  /** The buttons of the view are small ones on the photo, in a corner without a mark, or in a row under it where every corner has one. They get their place once, when the marks are there: not while it `waits` for them. */
  toolsOver?: 'waits' | 'placed' | undefined
  /** What lies over the photo, such as a sign that it is being searched; it must let taps through. */
  over?: ReactNode
  /** More buttons beside those of the view. */
  children?: ReactNode
}

/** A press within this many screen px of the selected mark takes it, to drag it: a 44 px target. Not a tap: holes that touch are normal, so one beside a hole is the next hole. */
const reach = 22
/** So near a mark the tap of a finger selects it. Half the marks have the next one within 14 px on a phone: a longer reach hits no more marks and takes more taps that were meant for a hole beside one. */
const addReach = 13

const colours: Readonly<Record<PhotoMarkLook, string>> = {
  sure: 'var(--mantine-color-blue-7)',
  // 4.5:1 on white, for the text of an area
  unsure: '#c9430c',
  hand: 'var(--mantine-color-teal-8)',
  point: 'var(--mantine-color-grape-7)',
  aim: 'var(--mantine-color-red-7)',
  offer: '#212529',
}

const dashes: Partial<Record<PhotoMarkLook, string>> = { unsure: '4 3', offer: '6 5' }

/** A mark's drawing about 0, 0: each look has its own shape, on a white edge that shows on any photo. A `thin` one leaves the edge of the hole to be seen. */
function MarkShape({ look, r, thin = false }: { look: PhotoMarkLook; r: number; thin?: boolean }): ReactElement {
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
      {shape('#fff', thin ? 3 : 5)}
      {shape(colours[look], thin ? 1.5 : 2.5, dashes[look])}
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
  /** Photo px per screen px. */
  k: number
  /** The points under the finger as it came down and now. */
  from: PhotoPoint
  to: PhotoPoint
  /** The selected mark, where the first pointer came down on it or near it, and on no other: a drag moves it. */
  grab?: PhotoMark | undefined
  /** The drag has gone far enough to be none by mistake: the mark follows it, also back. */
  follows?: boolean
  /** No longer a tap: it moved, or a second finger came. */
  moved: boolean
}

interface GestureProps {
  svg: RefObject<SVGSVGElement | null>
  size: PhotoSize
  marks: readonly PhotoMark[]
  offers: readonly PhotoMark[]
  selected: string | undefined
  tapMoves?: boolean | undefined
  /** The main pointer of the device is a finger. */
  coarse: boolean
  /** The radius of the ring around a selected mark, screen px; 0 for none. */
  ring: number
  view: PhotoWindow
  setView: (change: (v: PhotoWindow) => PhotoWindow) => void
  /** The nearest point on the photo. */
  onPhoto: (p: PhotoPoint) => PhotoPoint
  onSelect: PhotoViewProps['onSelect']
  onPlace: PhotoViewProps['onPlace']
  onMove: PhotoViewProps['onMove']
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

/** How large the sign of a mark's number is, the usual size first, how far its edge stands from the mark, the usual way first, and how near a pointer takes it: a 44 px target. Screen px. */
const badge = { sizes: [12, 10, 8], gaps: [14, 40], reach: 22 }
/** The ways the sign can stand, the usual one first: up left, then around the mark. */
const badgeWays = [5, 7, 3, 1, 4, 6, 0, 2].map((eighth) => (eighth * Math.PI) / 4)

/** The sign of a mark's number on the photo; `r` in screen px. */
interface Sign {
  at: PhotoPoint
  r: number
  /** It stands up left of the mark, where nothing else is. */
  isUsual: boolean
}

/** Where the signs of the numbers stand, by the id of the mark, one placed after the other: up left of it, or where it covers no other mark or sign and stays on the photo, smaller or farther off where it is tight; at worst over a hole, or where the most room is. */
function signsOf(
  { marks, size, selected, ring }: Pick<GestureProps, 'marks' | 'size' | 'selected' | 'ring'>,
  k: number,
): ReadonlyMap<string, Sign> {
  const signs = new Map<string, Sign>()
  const places = badge.gaps.flatMap((gap) => badge.sizes.flatMap((r) => badgeWays.map((way) => ({ gap, r, way }))))
  // the ring around a hole; a point that is taken must not push the signs of the others about
  const holes = marks
    .filter((o) => o.badge === undefined)
    .map((o) => ({ ...o, r: o.id === selected && o.look !== 'aim' ? Math.max(o.r, ring * k) : o.r }))
  for (const m of marks) {
    if (m.badge === undefined) continue
    const numbered = [
      ...marks.filter((o) => o.badge !== undefined && o.id !== m.id),
      ...[...signs.values()].map(({ at, r }) => ({ ...at, r: r * k })),
    ]
    const spots = places.map(({ gap, r, way }, i) => {
      const at = moved(m, (gap + r) * k * Math.cos(way), (gap + r) * k * Math.sin(way))
      const roomBy = (others: readonly (PhotoPoint & { r: number })[]) =>
        Math.min(...others.map((o) => Math.hypot(o.x - at.x, o.y - at.y) - o.r)) - (r + 1) * k
      const onPhoto = Math.min(at.x, at.y, size.width - at.x, size.height - at.y) - (r + 1) * k
      const room = Math.min(roomBy(numbered), onPhoto)
      return { at, r, isUsual: i === 0, room, all: Math.min(room, roomBy(holes)) }
    })
    const free = spots.find(({ all }) => all >= 0) ?? spots.findLast(({ room }) => room >= 0)
    signs.set(m.id, free ?? spots.reduce((best, spot) => (spot.room > best.room ? spot : best)))
  }
  return signs
}

/** The marks that a pointer can take: the selected one always, as a tap on it lets go of it. */
const takable = ({ marks, selected }: Pick<GestureProps, 'marks' | 'selected'>) =>
  marks.filter((m) => !m.through || m.id === selected)

/** The mark whose number lies at `p`, the nearest one; for a tap only on the sign itself where it was put out of the way, as there the next point may be to set right beside it. */
function badgeAt(props: GestureProps, p: PhotoPoint, k: number, isTap = false): PhotoMark | undefined {
  const signs = signsOf(props, k)
  return takable(props)
    .flatMap((m) => {
      const sign = signs.get(m.id)
      if (!sign) return []
      const reaches = isTap && !sign.isUsual ? sign.r : badge.reach
      return [{ m, far: Math.hypot(sign.at.x - p.x, sign.at.y - p.y), reaches }]
    })
    .filter(({ far, reaches }) => far <= reaches * k)
    .toSorted((a, b) => a.far - b.far)[0]?.m
}

/** A tap at `p`, on `mark` or beside every mark. */
function tapped(props: GestureProps, mark: PhotoMark | undefined, p: PhotoPoint, beside?: PhotoPoint): void {
  const { selected } = props
  if (mark && mark.id !== selected) focusMark(props.svg.current, mark.id)
  else props.svg.current?.focus({ preventScroll: true })
  if (mark && mark.id !== selected) props.onSelect(mark.id, beside)
  else if (mark) props.onSelect(undefined)
  else if (selected !== undefined) {
    if (props.tapMoves) props.onMove(selected, p)
    props.onSelect(undefined)
  } else props.onPlace(p)
}

/** What a finger covers: where it is, and the point it sets or the mark it moves; `of` is undefined while a lift would change nothing. */
interface Covered extends Pick<Gesture, 'k'> {
  finger: Pointer
  of: PhotoPoint | undefined
  /** The mark it moves; undefined for a new one. */
  id: string | undefined
}

/** A pen counts as a finger on a screen made for fingers. */
const isFinger = ({ pointerType }: PointerEvent, { coarse }: Pick<GestureProps, 'coarse'>) =>
  pointerType === 'touch' || (pointerType === 'pen' && coarse)

/** What the first pointer begins. */
function begin(e: PointerEvent<SVGSVGElement>, props: GestureProps): Gesture {
  const { svg, marks, selected, view } = props
  const start = { x: e.clientX, y: e.clientY }
  const { k, point } = pointIn(svg.current, view, start)
  const own = marks.find((m) => m.id === selected)
  const onOwn = own && Math.hypot(own.x - point.x, own.y - point.y) <= Math.max(reach * k, own.r)
  // also one that a tap goes through; the cross of the aim lies over the holes
  const holes = marks.filter((m) => m.look !== 'aim' || m.id === selected)
  const on = crossedMark(props, point, drawnR, holes)
  return {
    pointers: new Map([[e.pointerId, start]]),
    start,
    k,
    from: point,
    to: point,
    grab: badgeAt(props, point, k) ?? (onOwn && (!on || on.id === selected) ? own : undefined),
    // a second finger of the page, the first beside the photo
    moved: !e.isPrimary,
    held: false,
    isFinger: isFinger(e, props),
  }
}

/** Whether a finger may only have slipped as it tapped, however slowly: the mark it is on stays where it is. */
const slips = ({ isFinger: isTouch, start }: Gesture, now: Pointer) =>
  isTouch && Math.hypot(now.x - start.x, now.y - start.y) < addReach

/** The point `by` px from `from` on the way to `to`. */
const towards = (from: Pointer, to: Pointer, by: number): Pointer => {
  const part = by / Math.hypot(to.x - from.x, to.y - from.y)
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part }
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
  const [covered, setCovered] = useState<Covered>()
  const end = useCallback((next?: Gesture) => {
    const g = next ?? gesture.current
    clearTimeout(timer.current)
    noTap.current = g !== undefined && (g.moved || g.held)
    gesture.current = next
    setDragged(undefined)
    setCovered(undefined)
  }, [])
  /** What the first finger began is over; the fingers that are down still pan and zoom. */
  const drop = useCallback(() => {
    const g = gesture.current
    if (g) end({ ...g, grab: undefined, held: false, moved: true })
  }, [end])
  useHeldPage(svg, gesture)
  useNoClick(svg, noTap)
  useDropped(svg, gesture, drop)
  const cover = ({ isFinger: isTouch, pointers, grab, k }: Gesture, of: PhotoPoint | undefined) => {
    const [finger] = pointers.values()
    if (isTouch && finger) setCovered({ finger, k, of, id: grab?.id })
  }
  /** Calls `then` once the finger has rested. */
  const rest = (then: () => void) => {
    timer.current = setTimeout(then, holdTime)
  }
  const stir = () => clearTimeout(timer.current)
  return { gesture, rest, stir, dragged, setDragged, covered, cover, end, drop }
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
  marks: readonly PhotoMark[] = takable(props),
): PhotoMark | undefined {
  const holes = marks.map((m) => ({ ...m, r: r(m, props.view) }))
  const i = crossed(holes, p)
  return i === undefined ? undefined : marks[i]
}

/** A tap at `under`, on the photo or beside it. */
function tappedAt(props: GestureProps, under: ReturnType<typeof pointIn>, byFinger: boolean): void {
  const { k, point } = under
  const p = onPhotoArea(point, props.size)
  const on = badgeAt(props, point, k, true) ?? crossedMark(props, point, drawnR)
  const beside = on || !byFinger || props.tapMoves ? undefined : p
  const mark = on ?? (beside && crossedMark(props, point, () => addReach * k))
  // also a hole that a tap goes through: the user aims at that
  const isOnMark = mark !== undefined || crossedMark(props, point, drawnR, props.marks) !== undefined
  // farther out in a large one the user means the place itself
  const reaches = ({ r }: PhotoMark) => Math.max(r / 2, byFinger ? addReach * k : 0)
  const offer = isOnMark ? undefined : crossedMark(props, point, reaches, props.offers)
  if (!offer) return tapped(props, mark, p, beside)
  props.svg.current?.focus({ preventScroll: true })
  if (props.selected !== undefined) props.onSelect(undefined)
  props.onPlace(offer)
}

/** A finger that rested lifted with the cross of the loupe at `p`; `from`: where it came down, if it only rested. */
function rested(props: GestureProps, p: PhotoPoint, from: PhotoPoint | undefined): void {
  // a slow tap, which may drift off a small mark
  const on = from && crossedMark(props, from, drawnR)
  if (on || props.tapMoves) return tapped(props, on, p)
  // also with a mark selected: only a tap lets go of it
  props.svg.current?.focus({ preventScroll: true })
  if (props.selected !== undefined) props.onSelect(undefined)
  props.onPlace(p)
}

/** Taps, drags and pinches on the photo; `dragged` is where the mark being dragged is now, `covered` what the loupe shows: at once for the selected mark, elsewhere once a finger rests, which then looks for the place where a tap would set a mark; before that its drag pans. */
function useGestures(props: GestureProps) {
  const { svg, size, view, setView, onPhoto } = props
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
    if (!g.isFinger || g.moved) return
    if (g.grab) return cover(g, g.grab)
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
    if (g.grab) {
      if (!g.follows) {
        if (slips(g, now)) return
        g.follows = true
        // what it may have slipped does not count: the mark starts from where it is, and does not jump
        if (g.isFinger) g.start = towards(g.start, now, addReach)
      }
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
    else if (dragged) {
      props.onMove(dragged.id, { x: dragged.x, y: dragged.y })
      focusMark(svg.current, dragged.id)
    }
    end()
  }
  return {
    dragged,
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
        <g key={pathOf(r.outline)} {...(r.text ? { role: 'img', 'aria-label': r.text } : { 'aria-hidden': true })}>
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

/** Where the sign of how many lie at `m` stands: beside all marks and in the view, away from the middle of the marks if it can. */
function besideMarks(m: PhotoMark, marks: readonly PhotoMark[], view: PhotoWindow, height: number): PhotoPoint {
  const unit = view.w / 22
  const middle = midOf(marks)
  const [dx, dy] = [m.x - middle.x, m.y - middle.y]
  const out = Math.hypot(dx, dy) < m.r / 4 ? -Math.PI / 4 : Math.atan2(dy, dx)
  const [w, h] = [unit * 0.9, unit * 0.7]
  const kept = ({ x, y }: PhotoPoint) => ({
    x: Math.min(Math.max(x, view.x + w), view.x + view.w - w),
    y: Math.min(Math.max(y, view.y + h), view.y + height - h),
  })
  const isIn = (p: PhotoPoint) => kept(p).x === p.x && kept(p).y === p.y
  const isTaken = ({ x, y }: PhotoPoint) =>
    marks.some((o) => o.look !== 'aim' && Math.hypot(o.x - x, o.y - y) < drawnR(o, view) + unit * 0.9)
  const from = drawnR(m, view) + unit
  const at = (far: number, turn: number) => ({
    x: m.x + far * Math.cos(out + turn),
    y: m.y + far * Math.sin(out + turn),
  })
  for (const turn of [0, 1, -1, 2, -2, 3, -3, 4].map((k) => (k * Math.PI) / 4))
    for (let far = from; isIn(at(far, turn)); far += unit / 4) if (!isTaken(at(far, turn))) return at(far, turn)
  // marks all over the view
  return kept(at(from, 0))
}

/** How many marks lie on one place, beside all marks, as they are what the user looks at; a line leads there. */
function Times(props: { marks: readonly PhotoMark[]; view: PhotoWindow; size: PhotoSize }): ReactElement {
  const { marks, view, size } = props
  const height = windowHeight(view, size)
  const unit = view.w / 22
  const line = { vectorEffect: 'non-scaling-stroke' as const }
  const isShown = (m: PhotoMark) => m.x >= view.x && m.x <= view.x + view.w && m.y >= view.y && m.y <= view.y + height
  return (
    <g aria-hidden="true" pointerEvents="none">
      {marks.map((m) => {
        if (!m.times || m.times < 2 || !isShown(m)) return null
        const { x, y } = besideMarks(m, marks, view, height)
        return (
          <g key={m.id} data-times={m.times}>
            <line x1={m.x} y1={m.y} x2={x} y2={y} stroke="#fff" strokeWidth={4} {...line} />
            <line x1={m.x} y1={m.y} x2={x} y2={y} stroke="#212529" strokeWidth={1.5} {...line} />
            <rect
              x={x - unit * 0.8}
              y={y - unit * 0.62}
              width={unit * 1.6}
              height={unit * 1.24}
              rx={unit * 0.3}
              fill="#fff"
              stroke="#212529"
              strokeWidth={1.5}
              {...line}
            />
            <text x={x} y={y + unit * 0.36} textAnchor="middle" fontSize={unit} fontWeight={700} fill="#212529">
              ×{m.times}
            </text>
          </g>
        )
      })}
    </g>
  )
}

/** The least radius of a mark, so that it shows in a view of the whole photo. */
const markSize = (view: PhotoWindow) => view.w * 0.012
/** The radius of a mark as the photo draws it. */
const drawnR = (m: PhotoMark, view: PhotoWindow) => Math.max(m.r, markSize(view))
/** The radius of the ring around a small selected mark on a screen for fingers, which may have come down beside it: holes that touch it stay in view, screen px. */
const ringR = 22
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

/** The number of a mark `m`, with a line to it: the sign may stand as near to another one. */
function Badge({ m, sign: { at, r }, k }: { m: PhotoMark; sign: Sign; k: number }): ReactElement {
  const [x, y] = [at.x - m.x, at.y - m.y]
  // from the edge of its cross
  const from = (8 * k) / Math.hypot(x, y)
  const line = { x1: x * from, y1: y * from, x2: x, y2: y, vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-sign={m.badge}>
      <line {...line} stroke="#fff" strokeWidth={5} />
      <line {...line} stroke="var(--mantine-color-blue-7)" strokeWidth={2.5} />
      <g transform={`translate(${x} ${y}) scale(${(k * r) / 12})`}>
        <circle r={12} fill="var(--mantine-color-blue-7)" stroke="#fff" strokeWidth={2} />
        <text y={5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#fff">
          {m.badge}
        </text>
      </g>
    </g>
  )
}

/** The ring of the keyboard focus, `r` around a mark: the browser's own would grow with the zoom and hide the marks beside it. */
function FocusRing({ r }: { r: number }): ReactElement {
  const ring = { r, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-key-focus pointerEvents="none">
      <circle {...ring} stroke="#fff" strokeWidth={5} />
      <circle {...ring} stroke="#212529" strokeWidth={2} />
    </g>
  )
}

/** One mark: a focusable button with the keys of a shot on the target: the arrows, Home and End go to another, Alt and an arrow moves it (Shift: ten steps), Delete removes it, Enter selects it. */
function Mark(props: {
  mark: PhotoMark
  view: PhotoWindow
  step: number
  selected: boolean
  /** The radius of a ring around the frame of a small selected mark, photo px; 0 for none. */
  ring: number
  /** Photo px per screen px. */
  k: number
  /** The sign of its number. */
  sign: Sign | undefined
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
  const [byKey, setByKey] = useState(false)
  const r = drawnR(m, view)
  const keys = (e: KeyboardEvent) => {
    const step = props.step * (e.shiftKey ? 10 : 1)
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
      style={{ outline: 'none' }}
      onFocus={(e) => {
        setByKey(e.currentTarget.matches(':focus-visible'))
        props.onFocus()
      }}
      onBlur={() => setByKey(false)}
      // a screen reader clicks without a pointer; a pointer's tap is read by the photo
      onClick={(e) => e.detail === 0 && props.onSelect()}
    >
      {selected && <Selected r={r} ring={props.ring} />}
      <circle r={r} fill="transparent" />
      <MarkShape look={m.look} r={r} thin={m.look === 'offer'} />
      {props.sign && <Badge m={m} sign={props.sign} k={props.k} />}
      {/* clear of the frame of a selected one */}
      {byKey && <FocusRing r={(selected ? r * 2.5 : r) + view.w * 0.015} />}
    </g>
  )
}

const isSame = (a: PhotoWindow, b: PhotoWindow): boolean => a.x === b.x && a.y === b.y && a.w === b.w

/** Out of sight, but with its size and its place in the tab order, also for a screen reader. */
const unseen: CSSProperties = { position: 'absolute', top: 0, left: 0, opacity: 0, pointerEvents: 'none' }

/** In px, as the place for them is measured: a size in rem grows with large text. */
const toolBox: CSSProperties = { width: `${toolSize}px`, height: `${toolSize}px`, minWidth: 0, minHeight: 0 }

const ToolButton = (props: { name: string; path: string; isOff?: boolean; onClick: () => void }): ReactElement => (
  <ActionIcon
    variant="default"
    style={toolBox}
    aria-label={props.name}
    disabled={props.isOff === true}
    onClick={props.onClick}
  >
    <LineIcon path={props.path} size={20} />
  </ActionIcon>
)

/** What the buttons of the view do. */
interface ViewTools {
  zoom: (by: number) => void
  /** The whole photo is in view. */
  isWhole: boolean
  whole: PhotoViewProps['whole']
  /** What it shows. */
  onWhole: PhotoWindow
  view: PhotoWindow
  setView: GestureProps['setView']
}

/** The buttons of the view as small ones. */
function SmallTools({ style, ...props }: ViewTools & { style: CSSProperties }): ReactElement {
  const { view, setView, zoom, onWhole } = props
  const t = useText()
  return (
    <div className="photo-tools" style={{ display: 'flex', ...style }}>
      <ToolButton name={t('photo.zoomOut')} path="M5 12h14" isOff={props.isWhole} onClick={() => zoom(0.5)} />
      <ToolButton name={t('photo.zoomIn')} path="M5 12h14M12 5v14" onClick={() => zoom(2)} />
      <ToolButton
        name={props.whole?.label ?? t('photo.fitPhoto')}
        path="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"
        isOff={isSame(view, onWhole)}
        onClick={() => setView(() => onWhole)}
      />
    </div>
  )
}

/** Where the small buttons stand: a corner without a mark, or `under` the photo. It is chosen again only when the photo gets another size, as the marks lie elsewhere then: while the view moves they stay under the finger. Once under it they stay there, as their row makes the photo smaller itself. */
function useToolSpot(
  { toolsOver, area }: Pick<FrameProps, 'toolsOver' | 'area'>,
  marks: readonly PhotoMark[],
  view: PhotoWindow,
): ToolStyle | 'under' | undefined {
  const [at, setAt] = useState<{ spot: ToolStyle | 'under'; area: PhotoSize }>()
  const isSettled = at && (at.spot === 'under' || (at.area.width === area.width && at.area.height === area.height))
  if (isSettled || toolsOver !== 'placed' || !(area.width > 0 && area.height > 0)) return at?.spot
  const k = area.width / view.w
  // as large as it is drawn, with its edge
  const onScreen = marks.map((m) => ({ x: (m.x - view.x) * k, y: (m.y - view.y) * k, r: drawnR(m, view) * k + 3 }))
  const spot = freeSpot(onScreen, area) ?? 'under'
  setAt({ spot, area })
  return spot
}

/** The buttons of the view under the photo, the last with its words. */
function LargeTools({ view, setView, zoom, onWhole, ...props }: ViewTools): ReactElement {
  const t = useText()
  return (
    <>
      <Button
        variant="default"
        px="sm"
        aria-label={t('photo.zoomOut')}
        disabled={props.isWhole}
        onClick={() => zoom(0.5)}
      >
        −
      </Button>
      <Button variant="default" px="sm" aria-label={t('photo.zoomIn')} onClick={() => zoom(2)}>
        +
      </Button>
      <Button variant="default" px="sm" disabled={isSame(view, onWhole)} onClick={() => setView(() => onWhole)}>
        {props.whole?.label ?? t('photo.fitPhoto')}
      </Button>
    </>
  )
}

/** Zoom, the whole target or photo, and a mark in the middle of the view: the photo without gestures. The last shows for the keyboard only, as a tap sets a mark where it is wanted. */
function Tools(props: {
  /** The buttons of the view; none where they stand on the photo, or will. */
  buttons: ReactElement | undefined
  placeLabel: string | undefined
  onPlace: () => void
  /** The photo is used by keyboard. */
  byKey: boolean
  children: ReactNode
}): ReactElement {
  return (
    <Group gap="xs" pos="relative" mt={props.buttons || props.byKey ? 'xs' : 0}>
      {props.buttons}
      {props.placeLabel !== undefined && (
        <Button variant="default" px="sm" style={props.byKey ? undefined : unseen} onClick={props.onPlace}>
          {props.placeLabel}
        </Button>
      )}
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
): (middle: PhotoPoint, isOffer?: boolean) => void {
  const before = useRef<ReadonlySet<string>>(undefined)
  useEffect(() => {
    const placed = before.current && marks.findLast((m) => !before.current?.has(m.id))
    if (!placed) return
    before.current = undefined
    focusMark(svg.current, placed.id)
  }, [svg, marks])
  return (middle, isOffer = false) => {
    // a hole may lie on the point of aim
    const there =
      !isOffer && marks.find((m) => m.look !== 'aim' && Math.hypot(m.x - middle.x, m.y - middle.y) < m.r / 2)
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
  const viewOn = (points: readonly PhotoPoint[]) =>
    around(
      points.map((p) => moved(p, left, top)),
      frame,
    )
  const viewOf = (place: typeof own): PhotoWindow => {
    if (place) return centred(moved(place.middle, left, top), place.w, frame)
    return fitTo?.length ? viewOn(fitTo) : wholePhoto(frame)
  }
  const setView = (change: (v: PhotoWindow) => PhotoWindow) =>
    setOwn((place) => {
      const now = viewOf(place)
      const next = change(now)
      if (next === now) return place
      return { middle: moved(middleOf(next, frame), -left, -top), w: next.w }
    })
  return { view: viewOf(own), setView, viewOn }
}

/** The photo and its marks around the point that a finger covers, with a small cross there. */
function PhotoLoupe(props: {
  covered: Covered
  photo: ReactElement
  marks: readonly PhotoMark[]
  hole: number
  /** What a finger that moves no mark sets. */
  places: PhotoMarkLook | undefined
}): ReactElement | null {
  const { covered, photo, marks, hole, places = 'hand' } = props
  const { finger, k, of, id } = covered
  if (!of) return null
  const shown = id === undefined ? [...marks, { id: 'new', ...of, r: hole / 2, look: places }] : marks
  return (
    <Loupe {...{ finger, of, k, hole }}>
      {(unit) => (
        <>
          {photo}
          {shown.map((m) => (
            <g key={m.id} transform={`translate(${m.x} ${m.y})`}>
              <MarkShape look={m.look} r={Math.max(m.r, 3 * unit)} thin />
            </g>
          ))}
          <g transform={`translate(${of.x} ${of.y}) scale(${unit})`} fill="none">
            <path d="M-5 0H5M0 -5V5" stroke="#fff" strokeWidth={3} />
            <path d="M-5 0H5M0 -5V5" stroke="var(--mantine-color-red-7)" strokeWidth={1.5} />
          </g>
        </>
      )}
    </Loupe>
  )
}

/** The style of the photo's area: as large as its place, or by the photo's own shape. */
const areaStyle = (size: PhotoSize, fills: boolean): CSSProperties => ({
  ...(fills
    ? { position: 'absolute', inset: 0, width: '100%', height: '100%' }
    : {
        display: 'block',
        margin: '0 auto',
        width: `min(100%, 60svh * ${size.width / size.height})`,
        aspectRatio: `${size.width} / ${size.height}`,
      }),
  borderRadius: 8,
  cursor: 'crosshair',
  userSelect: 'none',
  WebkitUserSelect: 'none',
})

const noOffers: readonly PhotoMark[] = []

/** A photo with marks: a tap on it places one, a tap on a mark selects it, and a drag moves the selected one, or with `tapMoves` a tap; pinch or the buttons zoom, a drag elsewhere pans. */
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
      areaRef={ref}
      area={{ width, height }}
      coarse={coarse}
      ring={coarse ? ringR : 0}
      pixel={1 / (width || 360)}
      marks={props.marks.map((m) => ({ ...m, ...moved(m, left, top) }))}
      offers={props.offers?.map((o) => ({ ...o, look: 'offer', ...moved(o, left, top) })) ?? noOffers}
      onSelect={(id, beside) => props.onSelect(id, beside && markable(beside))}
      onPlace={(p) => {
        const at = markable(p)
        if (at) props.onPlace(at)
      }}
      onMove={(id, p, ...byKey) => props.onMove(id, onPhoto(p), ...byKey)}
    />
  )
}

interface MarksProps
  extends Pick<GestureProps, 'size' | 'marks' | 'offers' | 'selected' | 'view' | 'setView' | 'ring'> {
  pixel: number
  step: number | undefined
  onSelect: PhotoViewProps['onSelect']
  onOffer: (offer: PhotoMark) => void
  onMove: PhotoViewProps['onMove']
  onDelete: (ids: readonly string[]) => void
  /** Gives the mark the focus. */
  onGo: (id: string) => void
  hint: string
}

/** The marks as buttons on the photo, the offers before them, one of all in the tab order: the last one that had the focus. */
function Marks(props: MarksProps): ReactElement {
  const { size, offers, selected, view, setView, onSelect, onMove, onDelete, onGo } = props
  const all = [...offers, ...props.marks]
  const [last, setLast] = useState<string>()
  const stop = all.find((m) => m.id === last) ?? all[0]
  const k = props.pixel * view.w
  const signs = signsOf(props, k)
  return (
    <>
      {all.map((m, i) => (
        <Mark
          key={m.id}
          mark={m}
          view={view}
          step={props.step ?? view.w / 400}
          selected={m.id === selected}
          ring={m.id === selected ? props.ring * k : 0}
          k={k}
          sign={signs.get(m.id)}
          onSelect={() => (m.look === 'offer' ? props.onOffer(m) : onSelect(m.id === selected ? undefined : m.id))}
          onGo={(by) => {
            const to = all[Math.min(Math.max(i + by, 0), all.length - 1)]
            if (to) onGo(to.id)
          }}
          onMove={(p) => {
            if (m.look === 'offer') return
            const to = onPhotoArea(p, size)
            onMove(m.id, to, true)
            setView((v) => showing(v, size, to))
          }}
          onDelete={() => m.look !== 'offer' && onDelete([m.id])}
          onFocus={() => {
            setLast(m.id)
            setView((v) => showing(v, size, m))
          }}
          tabStop={m === stop}
          hint={props.hint}
        />
      ))}
    </>
  )
}

interface FrameProps extends Omit<PhotoViewProps, 'offers'>, Pick<GestureProps, 'offers' | 'coarse' | 'ring'> {
  frame: PhotoFrame
  areaRef: Ref<HTMLDivElement>
  /** Its size on the screen. */
  area: PhotoSize
  /** A screen px, as a share of the width in view. */
  pixel: number
}

/** Deletes marks, and takes the focus of one that goes. */
const useDelete =
  (svg: RefObject<SVGSVGElement | null>, onDelete: PhotoViewProps['onDelete']) => (ids: readonly string[]) => {
    if (!onDelete) return
    svg.current?.focus({ preventScroll: true })
    onDelete(ids)
  }

/** The photo, or what is drawn in its place, where it lies in the frame. */
const pictureOf = ({ frame, src, size, picture }: FrameProps) => (
  <g transform={`translate(${frame.left} ${frame.top})`}>
    {picture ?? <image href={src} width={size.width} height={size.height} />}
  </g>
)

/** The page scrolls from the whole photo; zoomed in, or with a mark selected, a drag is the photo's. */
const touchOf = (scrolls: boolean) => (scrolls ? 'pan-y' : 'none')

function InFrame(props: FrameProps): ReactElement {
  const { label, size: photo, frame: size, marks, offers, fills = false, onSelect, onPlace, onMove } = props
  // a tap moves the selected mark or lets go of it, so one that is gone must not stay selected
  const selected = marks.find((m) => m.id === props.selected)?.id
  const t = useText()
  const svg = useRef<SVGSVGElement>(null)
  const { view, setView, viewOn } = usePhotoWindow(size, props.fitTo)
  const place = usePlacing(svg, marks, { onPlace, onTaken: props.onTaken })
  const onDelete = useDelete(svg, props.onDelete)
  const { left, top } = size
  const { dragged, covered, press, handlers } = useGestures({
    ...props,
    svg,
    size,
    selected,
    view,
    setView,
    onPhoto: (p) => moved(onPhotoArea(moved(p, -left, -top), photo), left, top),
  })
  const [byKey, setByKey] = useState(false)
  const hint = useId()
  const isWhole = view.w >= size.width
  const shown = marks.map((m) => (dragged?.id === m.id ? dragged : m))
  const picture = pictureOf(props)
  const onWhole = props.whole ? viewOn(props.whole.points) : wholePhoto(size)
  const zoom = (by: number) =>
    setView((v) => zoomed(v, size, by, marks.find((m) => m.id === selected) ?? middleOf(v, size)))
  const shows: ViewTools = { view, setView, zoom, isWhole, onWhole, whole: props.whole }
  const spot = useToolSpot(props, [...shown, ...offers], view)
  let buttons = props.toolsOver ? undefined : <LargeTools {...shows} />
  if (spot === 'under') buttons = <SmallTools {...shows} style={{ gap: 4 }} />
  return (
    <Box
      style={fills ? { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } : undefined}
      // the key that brings the focus here is let go here
      onKeyUp={() => setByKey(true)}
    >
      <Box ref={props.areaRef} style={{ position: 'relative', ...(fills && { flex: 1, minHeight: 0 }) }}>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the arrows pan a zoomed photo; each mark is a button, and the button under the photo places one */}
        <svg
          ref={svg}
          // the first focus of a window it is in
          data-autofocus
          role="group"
          aria-label={label}
          aria-describedby={marks.length + offers.length > 0 ? hint : undefined}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- focusable to pan by keyboard
          tabIndex={0}
          viewBox={`${view.x} ${view.y} ${view.w} ${windowHeight(view, size)}`}
          style={{ ...areaStyle(photo, fills), touchAction: touchOf(isWhole && selected === undefined) }}
          onKeyDown={(e) => viewKeys(e, size, setView, () => selected !== undefined && onDelete([selected]))}
          onMouseDown={press}
          {...handlers}
          // not as it comes down: the photo may take the room of the button, and another size drops the gesture
          onPointerUpCapture={() => setByKey(false)}
        >
          {picture}
          <g transform={`translate(${left} ${top})`}>
            <Drawings outlines={props.outlines} regions={props.regions} unit={view.w / 26} />
          </g>
          <Marks
            {...{ size, marks: shown, offers, selected, view, setView, onSelect, onMove, onDelete, hint }}
            onOffer={(offer) => place(offer, true)}
            ring={props.ring}
            pixel={props.pixel}
            step={props.step}
            onGo={(id) => focusMark(svg.current, id)}
          />
          <Times marks={shown} view={view} size={size} />
        </svg>
        {covered && (
          <PhotoLoupe {...{ covered, photo: picture, marks: shown, hole: props.hole, places: props.places }} />
        )}
        {spot && spot !== 'under' && <SmallTools {...shows} style={spot} />}
        {props.over}
      </Box>
      <VisuallyHidden id={hint}>{props.keys ?? t('photo.keys')}</VisuallyHidden>
      <Tools buttons={buttons} {...{ byKey, placeLabel: props.placeLabel }} onPlace={() => place(middleOf(view, size))}>
        {props.children}
      </Tools>
    </Box>
  )
}
