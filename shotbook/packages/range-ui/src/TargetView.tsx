import { Box, Button, Group, Text, VisuallyHidden } from '@mantine/core'
import { useMergedRef, useResizeObserver } from '@mantine/hooks'
import { formatNumber } from '@rangefoundry/locale-format'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { farthestTyped, type Point, type Shot } from '@rangefoundry/session-model'
import { bullOf, type GroupStats, type NamedBull, type RingScore, timesAt } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import {
  type Area,
  areaOf,
  type BullShape,
  bullShapes,
  centresOf,
  markShapes,
  printOf,
  sheetOf,
  type View,
  viewAt,
  viewOf,
} from '@rangefoundry/svg-drawings/target'
import { si } from '@rangefoundry/units'
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type RefObject,
  useId,
  useRef,
  useState,
} from 'react'
import { type Overlay, OverlayCircles, OverlayValues, overlayColours, reachOf } from './CompareOverlay.tsx'
import { BoxShape, type EditMode } from './EditMode.tsx'
import { bullName, type Display, ringTexts, scoreTexts, shownPlace } from './format.ts'
import { GroupLines, GroupTexts, type OverlayKey } from './GroupOverlay.tsx'
import { isBrowserKey } from './keys.ts'
import { Loupe, loupeZoom } from './Loupe.tsx'
import {
  crossed,
  type DragBox,
  inBox,
  nearest,
  type PhotoWindow,
  panned,
  pinched,
  showing,
  windowHeight,
} from './photo-window.ts'
import { useTaps } from './second-tap.ts'
import { useText } from './text.ts'
import { type Drag, type Dragging, useDrag } from './use-drag.ts'
import { type Pinch, usePinch } from './use-pinch.ts'

/** A photo of the target taken square on, and where it lies, m: x right, y up. */
export interface TargetPhoto {
  src: string
  left: number
  top: number
  width: number
  height: number
}

export interface TargetViewProps {
  /** Accessible name of the target. */
  label: string
  display: Display
  face?: TargetFace | undefined
  /** Drawn behind the shots in place of the face. */
  photo?: TargetPhoto | undefined
  shots?: readonly Shot[]
  aim?: Point | undefined
  /** `add`: a tap places a shot, also on one that is there: two bullets go through one hole. `move`: a drag moves the nearest shot, a tap opens it. `delete`: a tap deletes the nearest shot, a dragged box those inside. `aim`: a tap sets the aim point. `look`: a tap picks out a shot, or none, and one more opens it. `view`: nothing. */
  mode?: TargetMode
  onAddShot?: (point: Point) => void
  /** A shot was chosen, by keyboard or by a tap; in `look` by a tap on the one that is picked out. */
  onOpenShot?: (index: number) => void
  /** `byKey`: one press of an arrow, of which a run is one change. */
  onMoveShot?: (index: number, point: Point, byKey?: boolean) => void
  onDeleteShots?: (indexes: readonly number[]) => void
  /** `byKey`: as for a shot; Enter on the point of aim gives it as it is. */
  onSetAim?: (point: Point, byKey?: boolean) => void
  /** Up to four subjects, each in its own colour and marker shape. */
  overlays?: readonly Overlay[]
  /** No legend below: the marks of the overlays stand beside their names elsewhere on the screen. */
  noLegend?: boolean
  /** The overlays are of several distances: every length is as large as its angle is at this one, m, and the grid says so. */
  angleAt?: number | undefined
  /** The values of the group; those in `show` are drawn. */
  stats?: GroupStats | undefined
  /** At first the numbers of the shots and the point of aim. */
  show?: readonly OverlayKey[]
  /** The ring score of each shot, which the one that is picked out shows, and with `values` in `show` each; `countsTenths` as its discipline counts. */
  scores?: readonly RingScore[] | undefined
  countsTenths?: boolean
  /** The shot that is picked out. */
  selected?: number | undefined
  /** A tap in `look`, or the keys, picked out a shot; none after a tap beside all. */
  onSelectShot?: (index: number | undefined) => void
  /** Stands under the target. */
  tools?: ReactNode
  /** What part shows, where the screen has a {@link WholeTargetButton} for it; without one the whole target. */
  zoom?: TargetZoom
}

export type TargetMode = EditMode | 'look' | 'view'

const plain: readonly OverlayKey[] = ['numbers', 'aim']

const mm = (p: Point) => ({ x: p.x * 1000, y: p.y * 1000 })
const ink = 'var(--mantine-color-dark-9)'

/** The whole photo in a square, the shape of the grid it takes the place of: a photo that comes later moves nothing below. */
export const photoArea = ({ left, top, width, height }: TargetPhoto): Area => {
  const side = Math.max(width, height) * 1000
  return { w: side, h: side, cx: (left + width / 2) * 1000, cy: (top - height / 2) * 1000 }
}

/** On paper `--face-black` and `--face-line` stand in: little toner, and lines that a black and white printer draws. */
const fills = {
  black: `var(--face-black, ${ink})`,
  white: '#fff',
  green: 'var(--face-black, var(--mantine-color-green-8))',
}
const lines = {
  black: `var(--face-line, ${ink})`,
  white: 'var(--face-line, #fff)',
  green: 'var(--face-line, var(--mantine-color-green-8))',
}

/** A filled zone or a line of a bull; `thin` lines for a small picture. */
function ZoneShape({ shape, thin }: { shape: BullShape; thin?: boolean | undefined }): ReactElement {
  const { w, h, corner, arch, triangle, x = 0, y, fill, line } = shape
  const common = {
    fill: fill ? fills[fill] : 'none',
    stroke: line ? lines[line] : 'none',
    strokeWidth: line && thin ? 0.5 : 1,
    vectorEffect: 'non-scaling-stroke' as const,
  }
  let zone = <ellipse rx={w / 2} ry={h / 2} {...common} />
  if (corner !== undefined) zone = <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={corner} {...common} />
  if (arch) zone = <path d={`M${-w / 2} ${h / 2}v${w / 2 - h}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${h / 2}z`} {...common} />
  if (triangle) zone = <path d={`M${-w / 2} ${-h / 2}h${w}L0 ${h / 2}z`} {...common} />
  return y === undefined ? zone : <g transform={`translate(${x} ${-y})`}>{zone}</g>
}

/** The printed sheet, white, with every bull of the face on it and nothing beyond its edge; `thin` lines for a small picture. */
export function Face({ face, thin }: { face: TargetFace; thin?: boolean }): ReactElement {
  const { w, h, cx, cy } = sheetOf(face)
  const area = { x: cx - w / 2, y: -cy - h / 2, width: w, height: h }
  const shapes = bullShapes(face)
  return (
    <svg {...area} viewBox={`${area.x} ${area.y} ${w} ${h}`} aria-hidden="true">
      <rect {...area} fill="#fff" />
      {centresOf(face).map((c) => (
        <g key={`${c.x} ${c.y}`} transform={`translate(${c.x} ${-c.y})`}>
          {shapes.map((shape) => (
            <ZoneShape key={shape.key} shape={shape} thin={thin} />
          ))}
        </g>
      ))}
      {markShapes(face).map((shape) => (
        <ZoneShape key={shape.key} shape={shape} />
      ))}
    </svg>
  )
}

/** The part to show, as {@link areaOf}, or the whole photo of a group without a face; none for a plain grid. */
const partOf = ({ face, photo }: TargetViewProps, bull: NamedBull | undefined, interactive: boolean) =>
  face ? areaOf(face, bull, interactive) : photo && photoArea(photo)

/** How many of `points` lie outside the view, where nothing shows them. */
const outsideOf = ({ w, h, cx, cy }: View, points: readonly Point[]) =>
  points.map(mm).filter((p) => Math.abs(p.x - cx) > w / 2 || Math.abs(p.y - cy) > h / 2).length

/** The photo at its place on the target, hidden until it is `loaded`. */
const Photo = (props: {
  photo: TargetPhoto
  loaded: boolean
  onLoad: () => void
  onError?: () => void
}): ReactElement => {
  const { photo, loaded, onLoad, onError } = props
  return (
    <image
      href={photo.src}
      onLoad={onLoad}
      onError={onError}
      visibility={loaded ? undefined : 'hidden'}
      x={photo.left * 1000}
      y={-photo.top * 1000}
      width={photo.width * 1000}
      height={photo.height * 1000}
      preserveAspectRatio="none"
      aria-hidden="true"
    />
  )
}

/** Marker of overlay `i`: circle, square, triangle or diamond, so the subjects differ by more than colour. */
function Marker({ i, x, y, r }: { i: number; x: number; y: number; r: number }): ReactElement {
  const fill = overlayColours[i % 4]
  const shape = i % 4
  if (shape === 1) return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={fill} />
  if (shape === 2)
    return (
      <polygon points={`${x},${y - r * 1.2} ${x + r * 1.1},${y + r * 0.8} ${x - r * 1.1},${y + r * 0.8}`} fill={fill} />
    )
  if (shape === 3)
    return (
      <polygon points={`${x},${y - r * 1.3} ${x + r * 1.3},${y} ${x},${y + r * 1.3} ${x - r * 1.3},${y}`} fill={fill} />
    )
  return <circle cx={x} cy={y} r={r} fill={fill} />
}

/** The marker of overlay `index` beside its name. */
export const SubjectMark = ({ index }: { index: number }): ReactElement => (
  <svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true" style={{ flex: 'none' }}>
    <Marker i={index} x={0} y={0} r={5} />
  </svg>
)

/** Text of a shot for a screen reader: its number and where it is from the centre, on a sheet of several bulls from its own, by name. */
function shotName(i: number, p: Point, bull: NamedBull | undefined, { d, t }: { d: Display; t: Translate }): string {
  if (!bull) return t('shot.at', { n: i + 1, place: shownPlace(p, d, t) })
  const { x, y } = bull.centre
  return t('shot.onBull', { n: i + 1, bull: bullName(bull, t), place: shownPlace({ x: p.x - x, y: p.y - y }, d, t) })
}

/** What else to say of a shot. */
const flagsOf = (s: Shot, bull: NamedBull | undefined, t: Translate) => [
  bull?.sighter && t('shots.sighter'),
  s.excluded && t('shots.excluded'),
  s.coldBore && t('shots.coldBore'),
]

/** The point of the face under a click, m; undefined when the target has no layout. */
function pointAt(e: MouseEvent<SVGSVGElement>, view: View): Point | undefined {
  const box = e.currentTarget.getBoundingClientRect()
  if (box.width === 0) return undefined
  const fx = (e.clientX - box.left) / box.width
  const fy = (e.clientY - box.top) / box.height
  return { x: si((view.cx + (fx - 0.5) * view.w) / 1000), y: si((view.cy - (fy - 0.5) * view.h) / 1000) }
}

const arrows: Readonly<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
}

/** `p` one step further by an arrow: 0.1 mm, with Shift 1 mm, on every face; undefined for another key. */
function stepped(p: Point, e: KeyboardEvent): Point | undefined {
  const [dx, dy] = arrows[e.key] ?? []
  const step = e.shiftKey ? 1e-3 : 1e-4
  return dx === undefined || dy === undefined ? undefined : { x: si(p.x + dx * step), y: si(p.y + dy * step) }
}

/** How far from a shot a tap still takes it, px: wide to edit, a 44 px target to delete. None in Add, where every tap is the next shot. */
const touchReach = { add: 0, move: 44, delete: 22, aim: 0, look: 44, view: 0 } as const
/** The same for a drag: a swipe beside a shot is none. */
const dragReach = 22

/** The least radius of the mark of `s` in the loupe, as `ShotShape` takes it: a hole of known size shows as it is, another as large as its mark. */
const loupeR = (s: Shot, r: number) => (s.holeDiameter === undefined ? r : r / loupeZoom)

/** A point of the face as the drawing has it: mm, y down. */
export const drawn = (p: Point): { x: number; y: number } => ({ x: p.x * 1000, y: p.y * -1000 })

/** `v` m within half of `size` mm of the `middle`. */
const within = (v: number, middle: number, size: number) =>
  Math.min(Math.max(v, (middle - size / 2) / 1000), (middle + size / 2) / 1000)

/** `p` moved into the view. */
const inView = (p: Point, { w, h, cx, cy }: View): Point => ({ x: si(within(p.x, cx, w)), y: si(within(p.y, cy, h)) })

const isIn = (p: Point, view: View) => {
  const seen = inView(p, view)
  return seen.x === si(p.x) && seen.y === si(p.y)
}

/** Where the drag has its shot, or the place of a point, now; undefined while the pointer or the shot is off the target, where it changes nothing. */
function draggedTo({ shot, from, to }: Drag, view: View): Point | undefined {
  const p = shot ? { x: si<'length'>(shot.x + to.x - from.x), y: si<'length'>(shot.y + to.y - from.y) } : to
  return isIn(to, view) && isIn(p, view) ? p : undefined
}

/** The box of the drag, which ends at the edge: nobody sees the shots beyond. */
const boxOf = ({ from, to }: Drag, view: View): DragBox => ({ from: drawn(from), to: drawn(inView(to, view)) })

interface ShotMarkProps {
  shot: Shot
  index: number
  /** The bull it is on, on a sheet of several. */
  bull: NamedBull | undefined
  view: View
  display: Display
  interactive: boolean
  selected: boolean
  /** Picked out. */
  picked: boolean
  /** Its score in words, where it has one. */
  score: string | undefined
  /** How many shots lie on its place, at the first of them. */
  times: number
  /** A pointer drags, this shot or another. */
  dragging: boolean
  /** Whether a tap or a drag gives the focus right now; the browser can take it for a key. */
  byPointer: () => boolean
  /** On a photo the mark is a ring, so that the hole shows. */
  ring: boolean
  /** The shot that Tab goes to. */
  tabStop: boolean
  onFocus: (by: Focus) => void
  /** The focus goes to another shot. */
  onGo: (index: number) => void
  onOpen: () => void
  onMove?: ((index: number, point: Point) => void) | undefined
  /** Without it, as in the result, the keys delete nothing. */
  onDelete?: (() => void) | undefined
}

/** The mark on a photo: a ring with a white edge around the hole of radius `r`, which stays free; `line`, mm, is thin where the ring is small. */
function PhotoRing(props: { x: number; y: number; r: number; line: number; shot: Shot; colour: string }): ReactElement {
  const { x, y, r, line, shot, colour } = props
  const ring = { cx: x, cy: y, r: r + line, fill: 'none' }
  return (
    <>
      <circle {...ring} stroke="#fff" strokeWidth={2 * line} />
      <circle
        {...ring}
        stroke={colour}
        strokeWidth={line}
        strokeDasharray={shot.excluded ? `${3 * line} ${2 * line}` : undefined}
      />
    </>
  )
}

/** So many holes wide is the part of a {@link ShotCut}: lines and numbers of the rings show too. */
const cutHoles = 5

/** The part of the `photo` around `shot` with its mark, small, for the eye alone; nothing where the photo does not show the place, or cannot be read. `hole`: the diameter of one that does not say its own, m. */
export function ShotCut(props: { photo: TargetPhoto; shot: Shot; hole: number }): ReactElement | null {
  const { photo, shot, hole } = props
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading')
  const { left, top, width, height } = photo
  const isBeside = shot.x < left || shot.x > left + width || shot.y > top || shot.y < top - height
  if (isBeside || state === 'failed') return null
  const { x, y } = drawn(shot)
  const r = ((shot.holeDiameter ?? hole) * 1000) / 2
  const side = 2 * r * cutHoles
  return (
    <svg
      className="shot-cut"
      viewBox={`${x - side / 2} ${y - side / 2} ${side} ${side}`}
      visibility={state === 'loaded' ? undefined : 'hidden'}
      aria-hidden="true"
    >
      <Photo
        photo={photo}
        loaded={state === 'loaded'}
        onLoad={() => setState('loaded')}
        onError={() => setState('failed')}
      />
      <PhotoRing x={x} y={y} r={r} line={side * 0.02} shot={shot} colour="var(--mantine-color-blue-filled)" />
    </svg>
  )
}

/** For the paper, where a small drawing makes its letters larger. */
const sized = (size: number): CSSProperties & { '--size': string } => ({ '--size': `${size}px` })

/** Text on the drawing with an edge that keeps it readable on black and on white. */
export const Lettering = (props: {
  x: number
  y: number
  size: number
  /** Of the letters; ink without one. */
  colour?: string | undefined
  /** Around the letters; white, as paper is, without one. */
  edge?: string | undefined
  /** Where `x` is in the text. */
  anchor?: 'start' | 'middle'
  children: ReactNode
}): ReactElement => (
  <text
    textAnchor={props.anchor}
    x={props.x}
    y={props.y}
    fontSize={props.size}
    style={sized(props.size)}
    fontWeight={700}
    fill={props.colour ?? ink}
    stroke={props.edge ?? '#fff'}
    strokeWidth={props.size / 4}
    paintOrder="stroke"
    aria-hidden="true"
    pointerEvents="none"
  >
    {props.children}
  </text>
)

/** The radius of the mark of a shot in a view with half its side `r`, mm. */
const markOf = (s: Shot, r: number) => Math.max(r * 0.025, ((s.holeDiameter ?? 0) * 1000) / 2)

/** The drawing of a shot in a view with half its side `r`, mm. */
function ShotShape(props: { shot: Shot; r: number; ring: boolean; on: boolean }): ReactElement {
  const { shot: s, r, ring, on } = props
  const p = mm(s)
  const mark = markOf(s, r)
  const colour = `var(--mantine-color-${on ? 'orange' : 'blue'}-filled)`
  return (
    <>
      {ring ? (
        <PhotoRing x={p.x} y={-p.y} r={mark} line={Math.min(mark * 0.25, r * 0.015)} shot={s} colour={colour} />
      ) : (
        <circle
          cx={p.x}
          cy={-p.y}
          r={mark}
          fill={s.excluded ? 'none' : 'var(--mantine-color-blue-filled)'}
          stroke={colour}
          strokeWidth={on ? 3 : 1.5}
          strokeDasharray={s.excluded ? '3 2' : undefined}
          vectorEffect="non-scaling-stroke"
        />
      )}
      {s.coldBore && (
        <circle cx={p.x} cy={-p.y} r={mark * 0.4} fill={ring ? 'var(--mantine-color-blue-filled)' : '#fff'} />
      )}
    </>
  )
}

/** What the focus came by: a pointer needs no ring. */
type Focus = 'key' | 'pointer' | undefined
const focusOf = (e: { currentTarget: Element }): Focus =>
  e.currentTarget.matches(':focus-visible') ? 'key' : 'pointer'

/** The ring of the keyboard focus, around a mark of radius `mark` and clear of it, mm: the browser's own would scale with the drawing and hide the mark. */
function FocusRing({ x, y, mark, r }: { x: number; y: number; mark: number; r: number }): ReactElement {
  const ring = { cx: x, cy: y, r: mark + r * 0.04, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-key-focus pointerEvents="none">
      <circle {...ring} stroke="#fff" strokeWidth={5} />
      <circle {...ring} stroke={ink} strokeWidth={2} />
    </g>
  )
}

/** The ring around the shot that is picked out: larger than any other, so that its colour is not needed. */
function PickedRing({ x, y, mark, r }: { x: number; y: number; mark: number; r: number }): ReactElement {
  const ring = { cx: x, cy: y, r: mark + r * 0.045, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-picked pointerEvents="none">
      <circle {...ring} stroke="#fff" strokeWidth={7} />
      <circle {...ring} stroke="var(--mantine-color-orange-9)" strokeWidth={3.5} />
    </g>
  )
}

/** The shot or the bull that a key takes the focus to from the one at `i`; undefined for another key. */
function goneTo(key: string, i: number): number | undefined {
  if (key === 'Home') return 0
  if (key === 'End') return Number.POSITIVE_INFINITY
  if (!arrows[key]) return undefined
  return key === 'ArrowRight' || key === 'ArrowDown' ? i + 1 : i - 1
}

/** One shot: a focusable button when the target is interactive, drawn as selected while it has the focus; arrows, Home and End go to another shot, Alt and an arrow moves this one, Delete removes it, Enter opens it; taps are the target's, which picks the nearest shot. */
function ShotMark(props: ShotMarkProps): ReactElement {
  const { shot: s, index: i, bull, view, display, interactive, selected, dragging, ring } = props
  const tabIndex = props.tabStop ? 0 : -1
  const t = useText()
  const [focused, setFocused] = useState<Focus>()
  // the pointer has taken over
  if (dragging && focused === 'key') setFocused('pointer')
  const keys = (e: KeyboardEvent) => {
    setFocused('key')
    const moved = e.altKey && !e.ctrlKey && !e.metaKey ? stepped(s, e) : undefined
    // also keeps Alt+Left from going back a page
    if (moved) props.onMove?.(i, moved)
    else if (isBrowserKey(e)) return
    else {
      const to = goneTo(e.key, i)
      if (to !== undefined) props.onGo(to)
      else if (e.key === 'Enter' || e.key === ' ') {
        if (!e.repeat) props.onOpen()
      } else if (props.onDelete && ['Delete', 'Backspace'].includes(e.key)) {
        // a held key deletes one shot, not the one after it too
        if (!e.repeat) props.onDelete()
      } else return
    }
    e.preventDefault()
  }
  return (
    <g
      role={interactive ? 'button' : 'img'}
      tabIndex={interactive ? tabIndex : undefined}
      aria-label={[
        shotName(i, s, bull, { d: display, t }),
        props.times > 1 && `×${props.times}`,
        props.score,
        ...flagsOf(s, bull, t),
      ]
        .filter(Boolean)
        .join(', ')}
      data-shot={i}
      style={{ outline: 'none' }}
      onKeyDown={(e) => interactive && keys(e)}
      onFocus={(e) => {
        const by = props.byPointer() ? 'pointer' : focusOf(e)
        setFocused(by)
        props.onFocus(by)
      }}
      onBlur={() => setFocused(undefined)}
    >
      <ShotShape shot={s} r={view.r} ring={ring} on={selected || focused !== undefined} />
      {props.picked && focused !== 'key' && <PickedRing x={mm(s).x} y={-mm(s).y} mark={markOf(s, view.r)} r={view.r} />}
      {focused === 'key' && <FocusRing x={mm(s).x} y={-mm(s).y} mark={markOf(s, view.r)} r={view.r} />}
    </g>
  )
}

/** The bulls of a sheet as buttons for the keys, one of them in the tab order: Enter shows the bull, and once more the whole sheet; the arrows, Home and End go to another. A pointer goes through them to the target. */
function Bulls(props: {
  face: TargetFace
  view: View
  /** The one that shows, if any. */
  shown: NamedBull | undefined
  /** Shows a bull, or without one the whole sheet. */
  onShow: (bull: NamedBull | undefined) => void
}): ReactElement {
  const { face, view, shown, onShow } = props
  const t = useText()
  const [last, setLast] = useState(0)
  const [focused, setFocused] = useState(false)
  const marks = useRef<(SVGGElement | null)[]>([])
  const bulls = centresOf(face)
    .flatMap((c) => bullOf(face, { x: si(c.x / 1000), y: si(c.y / 1000) }) ?? [])
    // as they are numbered
    .toSorted((a, b) => b.centre.y - a.centre.y || a.centre.x - b.centre.x)
  const shows = (b: NamedBull | undefined) => !!b && isIn({ x: si(b.centre.x), y: si(b.centre.y) }, view)
  // Tab goes to one that shows, and moves no view
  const stop = shows(bulls[last]) ? last : Math.max(bulls.findIndex(shows), 0)
  const press = (bull: NamedBull) => onShow(bull.index === shown?.index ? undefined : bull)
  const keys = (e: KeyboardEvent, bull: NamedBull, i: number) => {
    if (isBrowserKey(e)) return
    const to = goneTo(e.key, i)
    if (to !== undefined) {
      const at = Math.min(Math.max(to, 0), bulls.length - 1)
      marks.current[at]?.focus({ preventScroll: true })
      if (shown) onShow(bulls[at])
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) press(bull)
    } else return
    e.preventDefault()
  }
  return (
    <>
      {bulls.map((bull, i) => {
        const { w, h, cx, cy } = areaOf(face, bull, true)
        // a little inside the view, which may cut a bull at the edge of the sheet
        const x = Math.max(cx - w * 0.48, view.cx - view.w * 0.48)
        const y = Math.max(-cy - h * 0.48, -view.cy - view.h * 0.48)
        const width = Math.min(cx + w * 0.48, view.cx + view.w * 0.48) - x
        const height = Math.min(-cy + h * 0.48, -view.cy + view.h * 0.48) - y
        // another bull while one shows
        const box = { x, y, width: Math.max(width, 0), height: Math.max(height, 0) }
        const ring = { ...box, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
        return (
          <g
            key={bull.index}
            ref={(mark) => {
              marks.current[i] = mark
            }}
            role="button"
            tabIndex={i === stop ? 0 : -1}
            aria-label={bullName(bull, t)}
            aria-pressed={bull.index === shown?.index}
            data-bull={bull.index}
            pointerEvents="none"
            style={{ outline: 'none' }}
            onKeyDown={(e) => keys(e, bull, i)}
            // a screen reader clicks without a pointer
            onClick={(e) => {
              if (e.detail > 0) return
              e.stopPropagation()
              press(bull)
            }}
            onFocus={() => {
              setLast(i)
              setFocused(true)
              if (!shows(bull)) onShow(undefined)
            }}
            onBlur={() => setFocused(false)}
          >
            <rect {...box} fill="transparent" />
            {focused && i === last && (
              <g data-key-focus>
                <rect {...ring} stroke="#fff" strokeWidth={5} />
                <rect {...ring} stroke={ink} strokeWidth={2} />
              </g>
            )}
          </g>
        )
      })}
    </>
  )
}

/** Under the target: how many shots are outside the view, how to get to a bull, and the overlay legend. */
function Controls(props: {
  outside: number
  onShowAll: () => void
  /** The whole sheet of several bulls shows, and a tap goes to one. */
  tapZooms: boolean
  overlays: readonly Overlay[]
  noLegend: boolean | undefined
  tools: ReactNode
}): ReactElement {
  const { outside, tapZooms } = props
  const overlays = props.noLegend ? [] : props.overlays
  const t = useText()
  const isEmpty = outside === 0 && !tapZooms && overlays.length === 0 && !props.tools
  return (
    <Group gap="xs" {...(!isEmpty && { mt: 'xs', mih: 44 })}>
      <Text size="sm" role="status">
        {outside > 0 && t('target.outside', { n: outside })}
      </Text>
      {outside > 0 && (
        <Button variant="default" onClick={props.onShowAll}>
          {t('target.fitAll')}
        </Button>
      )}
      {tapZooms && <Text size="sm">{t('target.tapBull')}</Text>}
      {props.tools}
      {drawnOf(overlays).map(({ o, i }) => (
        <Group key={o.label} gap={4} wrap="nowrap" align="start">
          <span style={{ display: 'flex', flexShrink: 0, marginTop: 3 }}>
            <SubjectMark index={i} />
          </span>
          <Text size="sm">{o.label}</Text>
        </Group>
      ))}
    </Group>
  )
}

/** In Move and Delete a drag is the target's, not the page's; a pinch is always the target's. */
const gestureStyles = {
  add: { cursor: 'crosshair', touchAction: 'pan-x pan-y' },
  move: { cursor: 'grab', touchAction: 'none' },
  delete: { cursor: 'crosshair', touchAction: 'none' },
  aim: { cursor: 'crosshair', touchAction: 'pan-x pan-y' },
  look: { cursor: 'pointer', touchAction: 'pan-x pan-y' },
  view: { cursor: 'default', touchAction: 'manipulation' },
} as const

/** What a drag does: a finger that rested looks for the place of a point where a tap would set one. */
function dragModeOf({ mode = 'view' }: TargetViewProps, tapZooms: boolean): Drag['mode'] | undefined {
  if (mode === 'move' || mode === 'delete') return mode
  return mode === 'view' || mode === 'look' || tapZooms ? undefined : 'place'
}

/** Gives a shot the focus, so that the keys go on with it, and tells whether a pointer does it right now. */
function useSelect(svg: RefObject<SVGSVGElement | null>) {
  const pointer = useRef(false)
  const select = (index: number) =>
    svg.current?.querySelector<SVGGElement>(`[data-shot="${index}"]`)?.focus({ preventScroll: true })
  const selectByPointer = (index: number) => {
    pointer.current = true
    select(index)
    pointer.current = false
  }
  return { select, selectByPointer, byPointer: () => pointer.current }
}

/** The taps, drags and keys that change the shots, and the shots, the box and the loupe as the drag that is going on has them. `tapZooms`: the next tap only shows a bull. */
function useEditing(props: TargetViewProps, view: View, zoom: { tapZooms: boolean; toBull: (p: Point) => boolean }) {
  const { shots = [], mode = 'view' } = props
  const svg = useRef<SVGSVGElement>(null)
  const { select, selectByPointer, byPointer } = useSelect(svg)
  const remove = (indexes: readonly number[]) => {
    if (indexes.length === 0) return
    // the marks go by index: a focus left on one would select the next shot, or be lost with the last
    svg.current?.focus({ preventScroll: true })
    props.onDeleteShots?.(indexes)
  }
  /** By key the focus goes on to the next shot, while there is one. */
  const removeByKey = (index: number) => (index < shots.length - 1 ? props.onDeleteShots?.([index]) : remove([index]))
  /** The shot that a pointer takes at `at`, with `k` mm per screen px. */
  const shotAt = (at: Point, k: number, reach: number = touchReach[mode]) => nearest(shots.map(mm), mm(at), reach * k)
  /** The point under a pointer. */
  const pointed = (e: MouseEvent<SVGSVGElement>) => {
    const at = pointAt(e, view)
    return at && { at, k: view.w / e.currentTarget.getBoundingClientRect().width }
  }
  /** Sets the point that the mode asks for. */
  const place = (at: Point) => (mode === 'aim' ? props.onSetAim : props.onAddShot)?.(at)
  const open = (index: number) => {
    selectByPointer(index)
    props.onOpenShot?.(index)
  }
  /** The shot that a screen reader clicks at `at`, which it names, to open it. */
  const namedAt = (at: Point) =>
    crossed(
      shots.map((s) => ({ ...mm(s), r: markOf(s, view.r) })),
      mm(at),
    )
  /** One more tap on the shot that is picked out opens it. */
  const pickOut = (index: number | undefined) => {
    if (index !== undefined && index === props.selected) return open(index)
    if (index !== undefined) selectByPointer(index)
    props.onSelectShot?.(index)
  }
  const tapAt = (at: Point, k: number, isPressed: boolean) => {
    if (zoom.toBull(at)) return
    const adds = mode === 'add'
    const index = adds && !isPressed ? namedAt(at) : shotAt(at, k)
    if (mode === 'aim' || (adds && (isPressed || index === undefined))) return place(at)
    if (mode === 'look') return pickOut(index)
    if (mode === 'delete') remove(index === undefined ? [] : [index])
    else if (index !== undefined) open(index)
  }
  const taps = useTaps(pointed, ({ at, k }, isPressed) => mode !== 'view' && tapAt(at, k, isPressed))
  const { drag, noTap, handlers } = useDrag({
    svg,
    mode: dragModeOf(props, zoom.tapZooms),
    pointed: (e) => {
      const under = pointed(e)
      const index = under && shotAt(under.at, under.k, dragReach)
      return under && { ...under, shot: index === undefined ? undefined : shots[index] }
    },
    onEnd: (d) => {
      if (d.mode === 'delete') return remove(inBox(shots.map(drawn), boxOf(d, view)))
      const to = draggedTo(d, view)
      // a finger that left the target changed its mind
      if (!to) return
      if (d.mode === 'place') return place(to)
      // Undo can take the shot away during the drag
      const index = d.shot ? shots.indexOf(d.shot) : -1
      if (index >= 0) {
        props.onMoveShot?.(index, to)
        selectByPointer(index)
      }
    },
  })
  const box = drag?.mode === 'delete' ? boxOf(drag, view) : undefined
  return {
    svg,
    select,
    box,
    boxed: box ? inBox(shots.map(drawn), box) : [],
    dragging: drag !== undefined,
    byPointer,
    shown: shots.map((s) => (drag?.shot === s ? { ...s, ...draggedTo(drag, view) } : s)),
    loupe: loupeOf(drag, view),
    onOpen: (index: number) => (mode === 'delete' ? removeByKey(index) : props.onOpenShot?.(index)),
    removeByKey,
    handlers: tapping(handlers, taps, noTap),
  }
}

/** `drags`, with the taps told to `taps`: the click that follows a drag is none. */
const tapping = (
  drags: Dragging['handlers'],
  taps: ReturnType<typeof useTaps<SVGSVGElement, unknown>>,
  noTap: Dragging['noTap'],
): Dragging['handlers'] & { onClick: (e: MouseEvent<SVGSVGElement>) => void } => ({
  ...drags,
  onPointerDown: (e) => {
    taps.down()
    drags.onPointerDown(e)
  },
  onPointerUp: (e) => {
    taps.up(e)
    drags.onPointerUp(e)
  },
  onClick: (e) => {
    if (!noTap.current) taps.click(e)
  },
})

/** Where the loupe is and what it enlarges, while a finger moves a shot or looks for a place. */
function loupeOf(drag: Drag | undefined, view: View) {
  if (!drag?.finger || !(drag.shot || drag.mode === 'place')) return null
  const { k, above, below } = drag.finger
  const of = draggedTo(drag, view)
  // only where the target can be seen: a bar of the page may lie on it
  const seen = { ...windowOf(view), y: drawn(drag.from).y - above * k, h: (above + below) * k }
  return of && { finger: drawn(drag.to), of: drawn(of), k, view: seen }
}

/** The subjects with shots to draw, each with its index, which gives its colour and marker. */
const drawnOf = (overlays: readonly Overlay[]) =>
  overlays.map((o, i) => ({ o, i })).filter(({ o }) => o.shots.length > 0)

/** The CEP and the shots of each subject, and nothing to tap. */
function Overlays({ overlays, r }: { overlays: readonly Overlay[]; r: number }): ReactElement {
  const t = useText()
  return (
    <>
      <OverlayCircles overlays={overlays} />
      {drawnOf(overlays).map(({ o, i }) => (
        <g key={o.label} aria-label={t('target.overlay', { name: o.label, n: o.shots.length })} role="img">
          {o.shots.map(drawn).map((p, j) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
            <Marker key={j} i={i} x={p.x} y={p.y} r={r} />
          ))}
        </g>
      ))}
    </>
  )
}

/** The part of the drawing in `view`, mm, y down. */
const windowOf = ({ w, h, cx, cy }: Area): PhotoWindow & { h: number } => ({ x: cx - w / 2, y: -cy - h / 2, w, h })

/** `change` made to `part` as a window of `base`, both mm, y down. */
function partIn(
  base: View,
  part: PhotoWindow,
  change: (part: PhotoWindow, size: { width: number; height: number }) => PhotoWindow,
) {
  const { x, y, w: width, h: height } = windowOf(base)
  const changed = change({ x: part.x - x, y: part.y - y, w: part.w }, { width, height })
  return { x: changed.x + x, y: changed.y + y, w: changed.w }
}

/** The view of `part`, kept in `base`; `base` itself when there is no part, or it is as large. */
function viewOfPart(base: View, part: PhotoWindow | undefined): View {
  if (!part || part.w > base.w * 0.999) return base
  const { x, y, w } = partIn(base, part, (own, size) => panned(own, size, 0, 0))
  const h = windowHeight({ x, y, w }, { width: base.w, height: base.h })
  return viewAt({ w, h }, x + w / 2, -y - h / 2)
}

/** Whether `face` is a sheet of several bulls. */
export const hasBulls = (face: TargetFace | undefined): boolean => (face?.bulls?.length ?? 0) > 1

/** What part of the target shows: the shots as they were when the view went to them, so that a new one moves nothing (`fit`), or one bull (`near`); with none of these the whole target. Two fingers enlarge a `part` of it. */
interface Zoomed {
  fit?: readonly Point[] | undefined
  near?: { face: TargetFace; bull: NamedBull } | undefined
  part?: { face: TargetFace | undefined; at: PhotoWindow } | undefined
}

export interface TargetZoom {
  zoomed: Zoomed
  zoom: (to: Zoomed) => void
  isWhole: boolean
  toWhole: () => void
  /** Goes to all of `points`; without any, to the whole target. */
  toShots: (points: readonly Point[]) => void
}

const zoomedTo = (points: readonly Point[]): Zoomed => (points.length > 0 ? { fit: points } : {})

/** What part of the target of `face` shows, for the screen that has its button; it starts at the shots `points`. */
export function useTargetZoom(points: readonly Point[], face: TargetFace | undefined): TargetZoom {
  const [zoomed, zoom] = useState(() => zoomedTo(points))
  const { fit, near, part } = zoomed
  return {
    zoomed,
    zoom,
    isWhole: !fit && (!near || near.face !== face) && (!part || part.face !== face),
    toWhole: () => zoom({}),
    toShots: (all) => zoom(zoomedTo(all)),
  }
}

/** Shows the whole target, and once it does, the shots again; it says which comes next. */
export function WholeTargetButton({ zoom, points }: { zoom: TargetZoom; points: readonly Point[] }): ReactElement {
  const t = useText()
  return (
    <Button variant="default" onClick={() => (zoom.isWhole ? zoom.toShots(points) : zoom.toWhole())}>
      {t(zoom.isWhole ? 'target.toShots' : 'target.whole')}
    </Button>
  )
}

/** The view of what shows of the target; only a sheet of several bulls that a tap serves zooms to one. */
function useZoom(
  { face, mode = 'view' }: TargetViewProps,
  { zoomed, zoom }: TargetZoom,
  baseWith: (fit: Zoomed['fit'], bull?: NamedBull) => View,
) {
  const { fit, near, part } = zoomed
  const interactive = mode !== 'view'
  // a tap in the result places no shot: it goes to a bull from all the shots too
  const isSheet = interactive && (!fit || mode === 'look') && hasBulls(face)
  const bull = isSheet && !fit && near?.face === face ? near?.bull : undefined
  const tapZooms = isSheet && !bull
  const base = baseWith(fit, bull)
  const view = interactive && part?.face === face ? viewOfPart(base, part?.at) : base
  const begun = useRef({ base, view })
  const show = (p: Point) => {
    const own = face && bullOf(face, p)
    if (own) zoom({ near: { face, bull: own } })
  }
  return {
    base,
    view,
    bull,
    onStart: () => {
      begun.current = { base, view }
    },
    onPinch: ({ by, from, to }: Pinch, box: DOMRect) => {
      const { base: whole, view: before } = begun.current
      const inDrawing = (p: { x: number; y: number }) => ({ x: p.x - box.left, y: p.y - box.top })
      const fingers = { by, from: inDrawing(from), to: inDrawing(to) }
      const at = partIn(whole, windowOf(before), (v, size) => pinched(v, size, fingers, box.width))
      // back at all of it, no part is left
      zoom({ ...zoomed, part: at.w > whole.w * 0.999 ? undefined : { face, at } })
    },
    tapZooms,
    isSheet,
    showBull: (to: NamedBull | undefined) => zoom(face && to ? { near: { face, bull: to } } : {}),
    /** On the whole sheet a tap at `p` shows its bull, and does no more: true. */
    toBull: (p: Point) => {
      if (tapZooms) show(p)
      return tapZooms
    },
    /** Keeps the point that the keys are on in the view; one that is there moves nothing, least of all during a drag. */
    follow: (p: Point) => {
      if (isIn(p, view)) return
      if (!isIn(p, base)) return bull && show(p)
      const { x, y } = windowOf(base)
      const own = { x: drawn(p).x - x, y: drawn(p).y - y }
      zoom({ ...zoomed, part: { face, at: partIn(base, windowOf(view), (v, size) => showing(v, size, own)) } })
    },
  }
}

/** Tells a screen reader at the target what the keys do, and where a shot is typed. */
function KeysHint(props: { id: string; mode: TargetMode; hasShots: boolean; isSheet: boolean }): ReactElement {
  const { id, mode, hasShots, isSheet } = props
  const t = useText()
  return (
    <VisuallyHidden component="div" id={id}>
      {mode === 'add' && <p>{t('target.byKeyboard')}</p>}
      {mode === 'aim' && <p>{t('target.aimKeys')}</p>}
      {isSheet && <p>{t('target.bullKeys')}</p>}
      {mode !== 'aim' && hasShots && <p>{t(mode === 'look' ? 'target.keysLook' : 'target.keys')}</p>}
    </VisuallyHidden>
  )
}

/** The score of the shot at `index`, for a screen reader. */
function scoreWords({ scores, countsTenths = false, display }: TargetViewProps, index: number, t: Translate) {
  const score = scores?.[index]
  return score && `${t('stat.score')} ${ringTexts(score, countsTenths, display).counted}`
}

/** The shots as buttons, one of them in the tab order: the last one that had the focus. */
function ShotMarks(
  props: TargetViewProps & {
    editing: ReturnType<typeof useEditing>
    view: View
    follow: (p: Point) => void
  },
): ReactElement {
  const { face, photo, display, mode = 'view', editing, view, follow } = props
  const { shown, boxed } = editing
  const t = useText()
  const [last, setLast] = useState(0)
  const times = timesAt(shown)
  return (
    <>
      {shown.map((shot, index) => (
        <ShotMark
          // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
          key={index}
          shot={shot}
          index={index}
          bull={face && bullOf(face, shot)}
          view={view}
          display={display}
          interactive={mode !== 'view'}
          selected={boxed.includes(index)}
          picked={props.selected === index}
          score={scoreWords(props, index, t)}
          times={times[index] ?? 0}
          dragging={editing.dragging}
          byPointer={editing.byPointer}
          ring={photo !== undefined}
          tabStop={mode !== 'aim' && index === Math.min(last, shown.length - 1)}
          onFocus={(by) => {
            setLast(index)
            follow(shot)
            // a pointer selects by its tap, which comes after the focus: it would open the shot at once
            if (mode === 'look' && by === 'key') props.onSelectShot?.(index)
          }}
          onGo={(to) => editing.select(Math.min(Math.max(to, 0), shown.length - 1))}
          onOpen={() => editing.onOpen(index)}
          {...(mode !== 'look' && {
            onMove: (i, p) => {
              follow(p)
              props.onMoveShot?.(i, p, true)
            },
            onDelete: () => editing.removeByKey(index),
          })}
        />
      ))}
    </>
  )
}

/** The shots as the loupe has them, in a view with half its side `r`, mm. */
const LoupeShots = ({ shots, r, ring }: { shots: readonly Shot[]; r: number; ring: boolean }): ReactElement => (
  <>
    {shots.map((shot, i) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
      <ShotShape key={i} shot={shot} r={loupeR(shot, r)} ring={ring} on={false} />
    ))}
  </>
)

/** The least height of the letters of the values and the numbers, px. */
const leastLetters = 11

/** That height in mm of the `view`, as large as `svg` is on the screen now. */
function useLeastSize(svg: RefObject<SVGSVGElement | null>, view: View) {
  const [measured, { width }] = useResizeObserver()
  const ref = useMergedRef<SVGSVGElement>(svg, measured)
  return { ref, leastSize: width > 0 ? (leastLetters * view.w) / width : 0 }
}

const middle: Point = { x: si(0), y: si(0) }

/** `points` without those of a damaged file so far off that a view of them all would show none. */
export const onSheet = (points: readonly Point[]): Point[] =>
  points.filter((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= farthestTyped)

/** The view before two fingers enlarge a part of it: the face, or with `fit` and in a comparison all that is drawn. */
function baseOf(props: TargetViewProps, bull: NamedBull | undefined, fit: Zoomed['fit']): View {
  const { shots = [], overlays = [], aim, mode = 'view' } = props
  const points = fit ?? [...shots, ...overlays.flatMap((o) => o.shots), ...reachOf(overlays), ...(aim ? [aim] : [])]
  return viewOf(partOf(props, bull, mode !== 'view'), onSheet(points), fit !== undefined || overlays.length > 0)
}

/** How many shots a target with these props does not show, before two fingers enlarge a part of it. */
export const shotsOutside = (props: TargetViewProps): number =>
  outsideOf(baseOf(props, undefined, props.zoom?.zoomed.fit), props.shots ?? [])

/** The number of the shot that is picked out, with its score where it has one. */
function pickedOf({ selected, scores, countsTenths = false, display }: TargetViewProps) {
  const score = selected === undefined ? undefined : scores?.[selected]
  return selected === undefined
    ? undefined
    : { index: selected, score: score && ringTexts(score, countsTenths, display).counted }
}

/** What each shot scored, as its discipline counts. */
const valuesOf = ({ scores, countsTenths = false, display }: TargetViewProps) =>
  scores?.map((s) => scoreTexts({ rings: s.value, tenths: s.decimal, countsTenths }, display).counted)

/** What to draw of the group. On a sheet of several bulls it is laid over the `bull` that is shown: there is no place for it on the whole sheet. */
function groupIn({ show = plain, stats, face, aim, mode }: TargetViewProps, bull: NamedBull | undefined) {
  const isPlaced = !hasBulls(face) || bull !== undefined
  return {
    shownAim: show.includes('aim') || mode === 'aim' ? aim : undefined,
    group: { stats: isPlaced ? stats : undefined, bull: bull?.centre ?? middle, show },
  }
}

/** A target face (or a plain grid) with shots, aim point and compare overlays; tap or drag to add, move or delete shots, by `mode`; two fingers enlarge a part. On a whole sheet of several bulls a tap first zooms to the bull it is on. */
export function TargetView(props: TargetViewProps): ReactElement {
  const { label, face, photo, shots = [], aim, mode = 'view', overlays = [], angleAt } = props
  const all = [...shots, ...overlays.flatMap((o) => o.shots)]
  const [hint, interactive] = [useId(), mode !== 'view']
  const baseWith = (fit: Zoomed['fit'], bull?: NamedBull) => baseOf(props, bull, fit)
  const own = useTargetZoom([], face)
  const held = props.zoom ?? own
  const zoom = useZoom(props, held, baseWith)
  const { view, follow } = zoom
  const editing = useEditing(props, view, zoom)
  const { svg, box, loupe } = editing
  const [loaded, onLoad] = useState<string>()
  const { ref, leastSize } = useLeastSize(svg, view)
  const { shownAim, group } = groupIn(props, zoom.bull)
  const behind = { face, photo, view, loaded, onLoad, display: props.display, angleAt, leastSize }
  usePinch(svg, interactive, {
    onStart: zoom.onStart,
    onPinch: (pinch) => svg.current && zoom.onPinch(pinch, svg.current.getBoundingClientRect()),
  })
  return (
    <Box>
      {/* a tap places a point or takes a shot; Add by X and Y types it, and each shot is a focusable button */}
      <svg
        ref={ref}
        role="group"
        aria-label={label}
        aria-describedby={interactive ? hint : undefined}
        tabIndex={interactive ? -1 : undefined}
        viewBox={`${view.cx - view.w / 2} ${-view.cy - view.h / 2} ${view.w} ${view.h}`}
        style={{
          display: 'block',
          margin: '0 auto',
          width: `min(100%, var(--target-height, 60dvh) * ${view.w / view.h})`,
          aspectRatio: `${view.w} / ${view.h}`,
          background: 'var(--mantine-color-gray-light)',
          // the edge of a white sheet on a white page
          outline: '1px solid var(--mantine-color-default-border)',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          ...gestureStyles[mode],
        }}
        {...editing.handlers}
      >
        <Behind {...behind} />
        <Overlays overlays={overlays} r={view.r * 0.025} />
        <OverlayValues {...{ overlays, view, angleAt, leastSize }} display={props.display} letters={Lettering} />
        <GroupLines {...group} view={view} shots={editing.shown} />
        {face && zoom.isSheet && <Bulls face={face} view={view} shown={zoom.bull} onShow={zoom.showBull} />}
        {shownAim && <Aim {...props} aim={shownAim} r={view.r} follow={follow} />}
        <ShotMarks {...props} editing={editing} view={view} follow={follow} />
        <GroupTexts
          {...group}
          view={view}
          display={props.display}
          leastSize={leastSize}
          marks={editing.shown.map((shot) => ({ ...drawn(shot), r: markOf(shot, view.r) + view.r * 0.015 }))}
          aim={shownAim && { ...drawn(shownAim), r: view.r * 0.05 }}
          values={valuesOf(props)}
          picked={pickedOf(props)}
          letters={Lettering}
        />
        {box && <BoxShape box={box} />}
        {loupe && (
          <Loupe {...loupe}>
            <Behind {...behind} />
            {shownAim && <Cross p={mm(shownAim)} r={view.r / loupeZoom} />}
            <LoupeShots shots={editing.shown} r={view.r} ring={photo !== undefined} />
          </Loupe>
        )}
      </svg>
      {interactive && <KeysHint id={hint} mode={mode} hasShots={shots.length > 0} isSheet={zoom.isSheet} />}
      <Controls
        // the other bulls of a sheet are one tap away, and so is what a pinch left out
        outside={outsideOf(baseWith(held.zoomed.fit), all)}
        onShowAll={() => held.toShots([...all, ...(aim ? [aim] : [])])}
        tapZooms={zoom.tapZooms}
        {...{ overlays, noLegend: props.noLegend }}
        tools={props.tools}
      />
    </Box>
  )
}

interface BehindProps extends Pick<TargetViewProps, 'face' | 'photo' | 'display' | 'angleAt'> {
  view: View
  /** The least height of the letters that can be read, mm. */
  leastSize: number
  /** The `src` of the photo that has loaded: the loupe shows it at once. */
  loaded: string | undefined
  onLoad: (src: string) => void
}

/** What lies behind the shots: the photo, the drawn face or a plain grid. These two also stay while the photo loads, and when it cannot be read. */
function Behind(props: BehindProps): ReactElement {
  const { face, photo, loaded, onLoad } = props
  const ready = photo !== undefined && loaded === photo.src
  return (
    <>
      {!ready && (face ? <Face face={face} /> : <Grid {...props} />)}
      {photo && <Photo photo={photo} loaded={ready} onLoad={() => onLoad(photo.src)} />}
    </>
  )
}

/** A small picture of `shots`, zoomed to them, on their face; hidden from a screen reader. */
export function TargetThumb({ face, shots }: { face?: TargetFace | undefined; shots: readonly Point[] }): ReactElement {
  const print = face && printOf(face)
  // square, whatever the shape of the paper
  const view = viewOf(print && shots.length === 0 ? viewAt(print, print.cx, print.cy) : undefined, onSheet(shots), true)
  return (
    <svg
      aria-hidden="true"
      width="44"
      height="44"
      viewBox={`${view.cx - view.r} ${-view.cy - view.r} ${2 * view.r} ${2 * view.r}`}
      style={{ flex: 'none', background: 'var(--mantine-color-gray-light)', borderRadius: 6 }}
    >
      {face && <Face face={face} thin />}
      {shots.map(mm).map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
        <Marker key={i} i={0} x={p.x} y={-p.y} r={view.r * 0.08} />
      ))}
    </svg>
  )
}

/** The cross of the point of aim. */
function Cross({ p, r, on = false }: { p: { x: number; y: number }; r: number; on?: boolean }): ReactElement {
  const a = r * 0.08
  const stroke = {
    stroke: 'var(--mantine-color-red-filled)',
    strokeWidth: on ? 4 : 2,
    vectorEffect: 'non-scaling-stroke' as const,
  }
  return (
    <>
      <line x1={p.x - a} y1={-p.y} x2={p.x + a} y2={-p.y} {...stroke} />
      <line x1={p.x} y1={-p.y - a} x2={p.x} y2={-p.y + a} {...stroke} />
      <circle cx={p.x} cy={-p.y} r={a / 2} fill="none" {...stroke} />
    </>
  )
}

/** The point of aim. In its mode it is the tab stop of the target: the arrows move it, Enter leaves it there. */
function Aim(
  props: Pick<TargetViewProps, 'display' | 'mode' | 'onSetAim'> & { aim: Point; r: number; follow: (p: Point) => void },
): ReactElement {
  const { aim, r, display, mode = 'view', onSetAim, follow } = props
  const tabStop = mode === 'view' ? undefined : -1
  const t = useText()
  const [focused, setFocused] = useState<Focus>()
  const isOn = mode === 'aim'
  const keys = (e: KeyboardEvent) => {
    setFocused('key')
    if (e.ctrlKey || e.metaKey) return
    const moved = stepped(aim, e)
    if (moved) {
      follow(moved)
      onSetAim?.(moved, true)
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) onSetAim?.(aim)
    } else return
    e.preventDefault()
  }
  return (
    <g
      role={isOn ? 'button' : 'img'}
      // it keeps the focus when Enter ends the mode
      tabIndex={isOn ? 0 : tabStop}
      aria-label={isOn ? `${t('target.aim')}: ${shownPlace(aim, display, t)}` : t('target.aim')}
      style={{ outline: 'none' }}
      onKeyDown={(e) => isOn && keys(e)}
      onFocus={(e) => {
        setFocused(focusOf(e))
        if (isOn) follow(aim)
      }}
      onBlur={() => setFocused(undefined)}
    >
      <Cross p={mm(aim)} r={r} on={focused !== undefined && isOn} />
      {focused === 'key' && <FocusRing x={mm(aim).x} y={-mm(aim).y} mark={r * 0.08} r={r} />}
    </g>
  )
}

/** Plain grid when no face is chosen, in squares of a power of ten of the unit, said in a corner; the axes through the centre. */
export function Grid(props: Pick<BehindProps, 'view' | 'display' | 'angleAt' | 'leastSize'>): ReactElement {
  const { view, display, angleAt, leastSize } = props
  const { length, correction } = display.units
  const { symbol } = angleAt === undefined ? length : correction
  /** mm */
  const unit = (angleAt === undefined ? length.toSi(1) : correction.toSi(1) * angleAt) * 1000
  const step = unit * 10 ** Math.floor(Math.log10(view.r / 2 / unit))
  const from = (c: number) => Math.ceil((c - view.r) / step) * step
  const steps: number[] = []
  for (let v = 0; v <= (2 * view.r) / step; v++) steps.push(v * step)
  // on paper what lies beyond the edge is not cut off
  const hasRoom = (at: number, centre: number) => at <= centre + view.r
  const line = {
    stroke: 'var(--mantine-color-default-border)',
    strokeWidth: 1,
    vectorEffect: 'non-scaling-stroke' as const,
  }
  return (
    <g aria-hidden="true">
      {steps.map((d) => (
        <g key={d} data-grid>
          {hasRoom(from(view.cx) + d, view.cx) && (
            <line
              x1={from(view.cx) + d}
              x2={from(view.cx) + d}
              y1={-view.cy - view.r}
              y2={-view.cy + view.r}
              {...line}
            />
          )}
          {hasRoom(from(-view.cy) + d, -view.cy) && (
            <line
              y1={from(-view.cy) + d}
              y2={from(-view.cy) + d}
              x1={view.cx - view.r}
              x2={view.cx + view.r}
              {...line}
            />
          )}
        </g>
      ))}
      <line x1={view.cx - view.r} x2={view.cx + view.r} y1={0} y2={0} {...line} stroke="var(--mantine-color-dimmed)" />
      <line
        y1={-view.cy - view.r}
        y2={-view.cy + view.r}
        x1={0}
        x2={0}
        {...line}
        stroke="var(--mantine-color-dimmed)"
      />
      <Lettering
        x={view.cx - view.w / 2 + view.r * 0.04}
        y={-view.cy + view.h / 2 - view.r * 0.05}
        size={Math.max(view.r * 0.08, leastSize)}
        // it lies on the page itself, dark in the dark theme
        colour="var(--mantine-color-text)"
        edge="var(--mantine-color-body)"
      >
        □ = {formatNumber(step / unit, step < unit * 0.99 ? Math.round(Math.log10(unit / step)) : 0, display.language)}{' '}
        {symbol}
      </Lettering>
    </g>
  )
}
