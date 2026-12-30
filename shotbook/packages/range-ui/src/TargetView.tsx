import { Box, Button, Group, Text, VisuallyHidden } from '@mantine/core'
import { useMergedRef, useResizeObserver } from '@mantine/hooks'
import { formatNumber } from '@rangefoundry/locale-format'
import type { TargetFace } from '@rangefoundry/range-catalog'
import { farthestTyped, type Point, type Shot } from '@rangefoundry/session-model'
import {
  bullOf,
  type GroupStats,
  type HitMap,
  mostOnMap,
  type NamedBull,
  type RingScore,
  timesAt,
} from '@rangefoundry/session-stats'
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
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { type Overlay, OverlayCircles, OverlayValues, overlayColours, reachOf } from './CompareOverlay.tsx'
import { bullName, type Display, isX, type RingCount, ringTexts, scoreText, shownPlace } from './format.ts'
import { GroupLines, GroupTexts, type OverlayKey } from './GroupOverlay.tsx'
import { HeatMap } from './HeatMap.tsx'
import { goneTo, isBrowserKey } from './keys.ts'
import { isOnPlace, markOf, type Plate, PlateShape, photoLine, type Room, ringValues, usePlates } from './Plates.tsx'
import { nearest, type PhotoWindow, panned, pinched, showing, windowHeight } from './photo-window.ts'
import { leastOf } from './plate-places.ts'
import { useTaps } from './second-tap.ts'
import { Trail } from './Trail.tsx'
import { useText } from './text.ts'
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
  /** `look`: a tap picks out a shot, or none, and one more opens it. `view`: nothing. */
  mode?: TargetMode
  /** The shot that is picked out was tapped once more, or Enter pressed on one. */
  onOpenShot?: (index: number) => void
  /** Up to four subjects, each in its own colour and marker shape. */
  overlays?: readonly Overlay[]
  /** The shots are those of one step of time, on a pale face: the centres `before` it, the oldest first, and the hits of `all` steps, for which the view is. One of many small targets has dots without an edge, and only the drawing. */
  step?: { before: readonly Point[]; all: readonly Point[]; isSmall: boolean } | undefined
  /** No legend below: the marks of the overlays stand beside their names elsewhere on the screen. */
  noLegend?: boolean
  /** The overlays are of several distances: every length is as large as its angle is at this one, m, and the grid says so. */
  angleAt?: number | undefined
  /** The values of the group; those in `show` are drawn. */
  stats?: GroupStats | undefined
  /** At first the numbers of the shots and the point of aim. */
  show?: readonly OverlayKey[]
  /** With `density` in `show` it stands in for the curve of that: the hits of `stats`, which on a drawing makes the face pale. */
  heat?: HitMap | undefined
  /** The ring score of each shot, which the one that is picked out shows, and with `values` in `show` each; `countsTenths` as its discipline counts. */
  scores?: readonly RingScore[] | undefined
  countsTenths?: boolean
  /** The diameter of a hole that does not say its own, m. */
  hole?: number | undefined
  /** The ring whose shots stand out. */
  lit?: Pick<RingCount, 'value' | 'x'> | undefined
  /** How many scores or numbers have room: none where none are wanted, and `sheet` while a tap goes to a bull. */
  onRoom?: (room: Room | 'sheet' | undefined) => void
  /** Without the scores or numbers unless all have room. */
  allOrNone?: boolean
  /** The shot that is picked out. */
  selected?: number | undefined
  /** A tap in `look`, or the keys, picked out a shot; none after a tap beside all. */
  onSelectShot?: (index: number | undefined) => void
  /** Stands under the target. */
  tools?: ReactNode
  /** What part shows, where the screen has a {@link WholeTargetButton} for it; without one the whole target. */
  zoom?: TargetZoom
}

export type TargetMode = 'look' | 'view'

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

/** The face under a heat map or a step of time: paper on a dark page too. */
const paleFace: CSSProperties & Record<'--face-black' | '--face-line', string> = {
  '--face-black': '#e9ecef',
  '--face-line': 'var(--heat-line, #868e96)',
}

/** A filled zone or a line of a bull; `thin` lines for a small picture. */
function ZoneShape({ shape, thin }: { shape: BullShape; thin?: boolean | undefined }): ReactElement {
  const { w, h, corner, arch, triangle, x = 0, y, fill, line } = shape
  // the edge of the black is a line only where the black is pale
  const lineWidth = shape.key === 'black' ? 2 : 1
  const common = {
    fill: fill ? fills[fill] : 'none',
    stroke: line ? lines[line] : 'none',
    strokeWidth: line && thin ? 0.5 : lineWidth,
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

/** The lines of the face alone, with one around the black. */
const FaceLines = ({ face }: { face: TargetFace }): ReactElement => (
  <g aria-hidden="true" pointerEvents="none">
    {centresOf(face).map((c) => (
      <g key={`${c.x} ${c.y}`} transform={`translate(${c.x} ${-c.y})`}>
        {bullShapes(face)
          .map(({ fill: _, ...shape }) => (shape.key === 'black' ? { ...shape, line: 'black' as const } : shape))
          .filter((shape) => shape.line)
          .map((shape) => (
            <ZoneShape key={shape.key} shape={shape} />
          ))}
      </g>
    ))}
  </g>
)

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
  const image = useRef<SVGImageElement>(null)
  // one the browser has already can load before React listens to it, which React makes good for <img> only: asked for again. WebKit does that only once the `href` was gone
  const askAgain = useEffectEvent((src: string) => {
    if (loaded) return
    image.current?.removeAttribute('href')
    image.current?.setAttribute('href', src)
  })
  useLayoutEffect(() => askAgain(photo.src), [photo.src])
  return (
    <image
      ref={image}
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
export function Marker(props: { i: number; x: number; y: number; r: number; edged?: boolean }): ReactElement {
  const { i, x, y, r, edged = false } = props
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
  const edge = edged && { stroke: '#fff', strokeWidth: 1, vectorEffect: 'non-scaling-stroke' as const }
  return <circle cx={x} cy={y} r={r} fill={fill} {...edge} />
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

/** How far from a shot a tap still takes it, px. */
const touchReach = 44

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

interface ShotMarkProps {
  shot: Shot
  index: number
  /** The bull it is on, on a sheet of several. */
  bull: NamedBull | undefined
  view: View
  display: Display
  interactive: boolean
  /** Picked out. */
  picked: boolean
  /** Its score in words, where it has one. */
  score: string | undefined
  /** How many shots lie on its place, at the first of them. */
  times: number
  /** Whether a tap gives the focus right now; the browser can take it for a key. */
  byPointer: () => boolean
  /** On a photo the mark is a ring, so that the hole shows. */
  ring: boolean
  /** The radius of its mark, mm. */
  mark: number
  /** What one px of the screen is on the target, mm. */
  px: number
  /** Its plate, where that lies over the hole. */
  plate: Plate | undefined
  /** Whether it stands out among the others, or they do; without it none does. */
  lit: boolean | undefined
  /** Seen only while it is picked out or has the focus. */
  hidden: boolean
  /** The shot that Tab goes to. */
  tabStop: boolean
  onFocus: (by: Focus) => void
  /** The focus goes to another shot. */
  onGo: (index: number) => void
  onOpen: () => void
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

/** The same on a light page and on a dark one: the target is paper. */
const holeBlue = '#1971c2'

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

type ShotShapeProps = Pick<ShotMarkProps, 'shot' | 'mark' | 'ring' | 'plate' | 'lit' | 'px'> & {
  /** Half the side of the view, mm. */
  r: number
  on: boolean
}

/** A hole larger than its plate, or without one: with a white edge, so that one over the other shows; dashed where it does not count, and with a ring where it is lit. */
function OpenHole({ shot: s, mark, plate, lit, px, on }: ShotShapeProps): ReactElement {
  const { x, y } = drawn(s)
  const at = { cx: x, cy: y }
  const edge = s.excluded
    ? { fill: '#fff', stroke: holeBlue, strokeWidth: 1.6, strokeDasharray: '3 2' }
    : { fill: holeBlue, stroke: '#fff', strokeWidth: 1 }
  return (
    <>
      {lit && !plate && (
        <>
          <circle {...at} r={mark + 3.1 * px} fill="#fff" />
          <circle {...at} r={mark + 2.1 * px} fill="var(--mantine-color-orange-8)" data-lit />
        </>
      )}
      <circle
        {...at}
        r={mark}
        {...edge}
        {...(on && { stroke: 'var(--mantine-color-orange-filled)', strokeWidth: 3 })}
        vectorEffect="non-scaling-stroke"
      />
    </>
  )
}

/** The drawing of a shot: under its digits a hole smaller than its plate is a lighter core of that. */
function ShotShape(props: ShotShapeProps): ReactElement {
  const { shot: s, r, mark, ring, plate, lit = false, on } = props
  const { x, y } = drawn(s)
  if (plate?.r !== undefined && plate.r >= mark)
    return <circle cx={x} cy={y} r={mark} fill={s.excluded ? '#6c757d' : holeBlue} data-core />
  const colour = `var(--mantine-color-${on || lit ? 'orange' : 'blue'}-filled)`
  const dot = ring || s.excluded ? 'var(--mantine-color-blue-filled)' : '#fff'
  return (
    <>
      {ring ? (
        <PhotoRing x={x} y={y} r={mark} line={photoLine(mark, r)} shot={s} colour={colour} />
      ) : (
        <OpenHole {...props} />
      )}
      {s.coldBore && !plate && <circle cx={x} cy={y} r={mark * 0.4} fill={dot} />}
    </>
  )
}

/** What the focus came by: a pointer needs no ring. */
type Focus = 'key' | 'pointer' | undefined
const focusOf = (e: { currentTarget: Element }): Focus =>
  e.currentTarget.matches(':focus-visible') ? 'key' : 'pointer'

/** The circle around the mark of a shot or its plate, clear of it, mm. */
function aroundShot(shot: Shot, mark: number, plate: Plate | undefined, px: number) {
  const { x, y } = plate?.r !== undefined && plate.r >= mark ? plate : drawn(shot)
  return { x, y, r: Math.max(mark, plate?.r ?? 0) + 5 * px }
}

/** The ring of the keyboard focus, the browser's own would scale with the drawing and hide the mark. */
function FocusRing({ x, y, r }: { x: number; y: number; r: number }): ReactElement {
  const ring = { cx: x, cy: y, r, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-key-focus pointerEvents="none">
      <circle {...ring} stroke="#fff" strokeWidth={5} />
      <circle {...ring} stroke={ink} strokeWidth={2} />
    </g>
  )
}

/** The ring around the shot that is picked out: larger than any other, so that its colour is not needed. */
function PickedRing({ x, y, r }: { x: number; y: number; r: number }): ReactElement {
  const ring = { cx: x, cy: y, r, fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-picked pointerEvents="none">
      <circle {...ring} stroke="#fff" strokeWidth={7} />
      <circle {...ring} stroke="var(--mantine-color-orange-9)" strokeWidth={3.5} />
    </g>
  )
}

/** What to say of a shot at `i`: its place, how many lie there, its score and its flags. */
export function shotLabel(
  {
    shot: s,
    index: i,
    bull,
    display,
    times,
    score,
  }: Pick<ShotMarkProps, 'shot' | 'index' | 'bull' | 'display' | 'times' | 'score'>,
  t: Translate,
): string {
  return [shotName(i, s, bull, { d: display, t }), times > 1 && `×${times}`, score, ...flagsOf(s, bull, t)]
    .filter(Boolean)
    .join(', ')
}

/** One shot: a focusable button when the target is interactive, drawn as selected while it has the focus; arrows, Home and End go to another shot, Enter opens it; taps are the target's, which picks the nearest shot. */
function ShotMark(props: ShotMarkProps): ReactElement {
  const { shot: s, index: i, view, interactive, mark, plate, lit, px } = props
  const tabIndex = props.tabStop ? 0 : -1
  const t = useText()
  const [focused, setFocused] = useState<Focus>()
  const keys = (e: KeyboardEvent) => {
    setFocused('key')
    if (isBrowserKey(e)) return
    const to = goneTo(e.key, i)
    if (to !== undefined) props.onGo(to)
    else if (e.key === 'Enter' || e.key === ' ') {
      if (!e.repeat) props.onOpen()
    } else return
    e.preventDefault()
  }
  const pale = lit === false ? 0.35 : undefined
  return (
    <g
      role={interactive ? 'button' : 'img'}
      tabIndex={interactive ? tabIndex : undefined}
      aria-label={shotLabel(props, t)}
      data-shot={i}
      style={{ outline: 'none' }}
      opacity={props.hidden && !props.picked && !focused ? 0 : pale}
      onKeyDown={(e) => interactive && keys(e)}
      onFocus={(e) => {
        const by = props.byPointer() ? 'pointer' : focusOf(e)
        setFocused(by)
        props.onFocus(by)
      }}
      onBlur={() => setFocused(undefined)}
    >
      <ShotShape {...props} r={view.r} on={focused !== undefined} />
      {props.picked && focused !== 'key' && <PickedRing {...aroundShot(s, mark, plate, px)} />}
      {focused === 'key' && <FocusRing {...aroundShot(s, mark, plate, px)} />}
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
  /** The same of all steps of time: from one to the next nothing below moves. */
  outsideAll: number
  onShowAll: () => void
  /** The whole sheet of several bulls shows, and a tap goes to one. */
  tapZooms: boolean
  overlays: readonly Overlay[]
  noLegend: boolean | undefined
  tools: ReactNode
}): ReactElement {
  const { outside, outsideAll, tapZooms } = props
  const overlays = props.noLegend ? [] : props.overlays
  const t = useText()
  const isEmpty = outsideAll === 0 && !tapZooms && overlays.length === 0 && !props.tools
  return (
    <Group gap="xs" {...(!isEmpty && { mt: 'xs', mih: 44 })}>
      <Text size="sm" role="status">
        {outsideAll > 0 && (
          <span style={{ visibility: outside > 0 ? undefined : 'hidden' }}>
            {t('target.outside', { n: outside || outsideAll })}
          </span>
        )}
      </Text>
      {outsideAll > 0 && (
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

const gestureStyles = {
  look: { cursor: 'pointer', touchAction: 'pan-x pan-y' },
  view: { cursor: 'default', touchAction: 'manipulation' },
} as const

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

/** The taps that pick out and open the shots. */
function useShotTaps(props: TargetViewProps, view: View, toBull: (p: Point) => boolean) {
  const { shots = [], mode = 'view' } = props
  const svg = useRef<SVGSVGElement>(null)
  const { select, selectByPointer, byPointer } = useSelect(svg)
  /** The point under a pointer, with the mm per screen px there. */
  const pointed = (e: MouseEvent<SVGSVGElement>) => {
    const at = pointAt(e, view)
    return at && { at, k: view.w / e.currentTarget.getBoundingClientRect().width }
  }
  const handlers = useTaps(pointed, ({ at, k }) => {
    if (mode === 'view' || toBull(at)) return
    const index = nearest(shots.map(mm), mm(at), touchReach * k)
    if (index !== undefined) selectByPointer(index)
    // one more tap on the shot that is picked out opens it
    if (index !== undefined && index === props.selected) props.onOpenShot?.(index)
    else props.onSelectShot?.(index)
  })
  return {
    svg,
    select,
    byPointer,
    handlers: { onPointerDown: handlers.down, onPointerUp: handlers.up, onClick: handlers.click },
  }
}

/** The subjects with shots to draw, each with its index, which gives its colour and marker. */
const drawnOf = (overlays: readonly Overlay[]) =>
  overlays.map((o, i) => ({ o, i })).filter(({ o }) => o.shots.length > 0)

/** From so many shots on those of the first subject are one shape, which a phone draws at once. */
const manyShots = 500

/** `shots` as dots of the radius `r`, mm. */
const Dots = (props: { shots: readonly Point[]; r: number; colour?: string | undefined }): ReactElement => (
  <path
    // Safari draws no dot for a line without a length
    d={props.shots
      .map(drawn)
      .map((p) => `M${p.x.toFixed(2)} ${p.y.toFixed(2)}h.001`)
      .join('')}
    stroke={props.colour ?? overlayColours[0]}
    strokeWidth={2 * props.r}
    strokeLinecap="round"
  />
)

/** The shots of a subject that stand out, each with a ring around it. */
const Lit = ({ shots, r, px }: { shots: readonly Point[]; r: number; px: number }): ReactElement => (
  <g data-lit>
    <Dots shots={shots} r={r + 3 * px} colour="#fff" />
    <Dots shots={shots} r={r + 2 * px} colour="var(--mantine-color-orange-8)" />
    <Dots shots={shots} r={r} />
  </g>
)

/** Whether the map stands for most of the shots, which are too many to be drawn on it. On a photo they stay. */
const isCrowded = (heat: HitMap | undefined, photo: TargetViewProps['photo']): heat is HitMap =>
  heat !== undefined && !photo && heat.hits.length > mostOnMap

/** The hits that are drawn on their map: of many only those outside its areas. */
const onMap = ({ hits, covers }: HitMap) => (hits.length > mostOnMap ? hits.filter((p) => !covers(p)) : hits)

/** The CEP and the shots of each subject, and nothing to tap. Of the first only what its map does not say. */
function Overlays(props: {
  overlays: readonly Overlay[]
  heat: HitMap | undefined
  isPale: boolean
  isSmall: boolean | undefined
  r: number
  px: number
}): ReactElement {
  const { overlays, heat, isPale, isSmall = false, r, px } = props
  const t = useText()
  const shotsOf = (o: Overlay, i: number) => (heat && i === 0 ? onMap(heat) : o.shots)
  return (
    <>
      <OverlayCircles overlays={overlays} />
      {drawnOf(overlays).map(({ o, i }) => (
        <g key={o.label} aria-label={t('target.overlay', { name: o.label, n: o.shots.length })} role="img">
          <g opacity={o.lit && 0.35}>
            {i === 0 && (isSmall || shotsOf(o, i).length > manyShots) ? (
              // smaller, as they lie over each other
              <Dots shots={shotsOf(o, i)} r={r / 2} />
            ) : (
              shotsOf(o, i)
                .map(drawn)
                .map((p, j) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
                  <Marker key={j} i={i} x={p.x} y={p.y} r={isPale ? r / 2 : r} edged={isPale} />
                ))
            )}
          </g>
          {o.lit && <Lit shots={o.lit} r={r / 2} px={px} />}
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
  fit?: readonly (Point & Pick<Shot, 'holeDiameter'>)[] | undefined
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

/** Shows the whole target, and once it does, the shots again. */
export function WholeTargetButton({ zoom, points }: { zoom: TargetZoom; points: readonly Point[] }): ReactElement {
  const t = useText()
  return (
    <Button
      variant="default"
      aria-pressed={zoom.isWhole}
      onClick={() => (zoom.isWhole ? zoom.toShots(points) : zoom.toWhole())}
    >
      {t('look.whole')}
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

/** The view that a target with these props has now. */
export const useShownView = (props: TargetViewProps, zoom: TargetZoom): View =>
  useZoom(props, zoom, (fit, bull) => baseOf(props, bull, fit)).view

/** Tells a screen reader at the target what the keys do. */
function KeysHint(props: { id: string; hasShots: boolean; isSheet: boolean }): ReactElement {
  const { id, hasShots, isSheet } = props
  const t = useText()
  return (
    <VisuallyHidden component="div" id={id}>
      {isSheet && <p>{t('target.bullKeys')}</p>}
      {hasShots && <p>{t('target.keysLook')}</p>}
    </VisuallyHidden>
  )
}

/** The score of the shot at `index`, for a screen reader. */
export function scoreWords(
  { scores, countsTenths = false, display }: Pick<TargetViewProps, 'scores' | 'countsTenths' | 'display'>,
  index: number,
  t: Translate,
): string | undefined {
  const score = scores?.[index]
  return score && `${t('stat.score')} ${ringTexts(score, countsTenths, display).counted}`
}

/** The shots as buttons, one of them in the tab order: the last one that had the focus. */
function ShotMarks(
  props: Omit<TargetViewProps, 'lit'> & {
    /** Whether the heat map stands for the shot at an index. */
    isUnder: (index: number) => boolean
    taps: ReturnType<typeof useShotTaps>
    view: View
    follow: (p: Point) => void
    marks: readonly { r: number }[]
    plates: readonly Plate[]
    lit: (index: number) => boolean | undefined
    px: number
  },
): ReactElement {
  const { face, photo, shots = [], display, mode = 'view', taps, view, follow, marks, plates, px } = props
  const t = useText()
  const [last, setLast] = useState(0)
  const times = timesAt(shots)
  return (
    <>
      {shots.map((shot, index) => (
        <ShotMark
          // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
          key={index}
          shot={shot}
          index={index}
          bull={face && bullOf(face, shot)}
          view={view}
          display={display}
          interactive={mode !== 'view'}
          picked={props.selected === index}
          mark={marks[index]?.r ?? 0}
          px={px}
          plate={photo ? undefined : plates.find((p) => p.r !== undefined && isOnPlace(p.shot, shot))}
          lit={props.lit(index)}
          hidden={props.isUnder(index)}
          score={scoreWords(props, index, t)}
          times={times[index] ?? 0}
          byPointer={taps.byPointer}
          ring={photo !== undefined}
          tabStop={index === Math.min(last, shots.length - 1)}
          onFocus={(by) => {
            setLast(index)
            follow(shot)
            // a pointer selects by its tap, which comes after the focus: it would open the shot at once
            if (mode === 'look' && by === 'key') props.onSelectShot?.(index)
          }}
          onGo={(to) => taps.select(Math.min(Math.max(to, 0), shots.length - 1))}
          onOpen={() => props.onOpenShot?.(index)}
        />
      ))}
    </>
  )
}

/** The least height of the letters of the values, px. */
const leastLetters = 11

/** That height and one px in mm of the `view`, as large as `svg` is on the screen now; before it is laid out a px is that of a phone. */
function useLeastSize(svg: RefObject<SVGSVGElement | null>, view: View) {
  const [measured, { width }] = useResizeObserver()
  const ref = useMergedRef<SVGSVGElement>(svg, measured)
  return { ref, leastSize: width > 0 ? (leastLetters * view.w) / width : 0, px: view.w / (width || 358) }
}

const middle: Point = { x: si(0), y: si(0) }

/** `points` without those of a damaged file so far off that a view of them all would show none. */
export const onSheet = <P extends Point>(points: readonly P[]): P[] =>
  points.filter((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) <= farthestTyped)

/** The ends of the hole of a shot, of the diameter `hole` where it does not say its own, m. */
export const edgesOf = (s: Point & Pick<Shot, 'holeDiameter'>, hole = 0): Point[] => {
  const r = (s.holeDiameter ?? hole) / 2
  return [-r, r].map((d) => ({ x: si(s.x + d), y: si(s.y + d) }))
}

/** How much larger than its shots the view of them is: about 15 px at each edge of a phone, for the plates. */
const roomAround = 1.12

/** The view before two fingers enlarge a part of it: the face, or with `fit` and in a comparison all that is drawn. */
export function baseOf(props: TargetViewProps, bull: NamedBull | undefined, fit: Zoomed['fit']): View {
  const { shots = [], overlays = [], aim, mode = 'view' } = props
  if (fit && overlays.length === 0)
    return viewOf(
      partOf(props, bull, mode !== 'view'),
      onSheet(fit).flatMap((s) => edgesOf(s, props.hole)),
      true,
      roomAround,
    )
  const points = fit ?? [...shots, ...overlays.flatMap((o) => o.shots), ...reachOf(overlays), ...(aim ? [aim] : [])]
  return viewOf(partOf(props, bull, mode !== 'view'), onSheet(points), fit !== undefined || overlays.length > 0)
}

/** How many shots a target with these props does not show, before two fingers enlarge a part of it. */
export const shotsOutside = (props: TargetViewProps): number =>
  outsideOf(baseOf(props, undefined, props.zoom?.zoomed.fit), props.shots ?? [])

/** The number of the shot that is picked out, with its score where it has one, and how many lie there where that is more than itself. */
function pickedText(props: TargetViewProps): string | undefined {
  const { selected = -1, scores, countsTenths = false, display, shots = [] } = props
  const [shot, score] = [shots[selected], scores?.[selected]]
  if (!shot) return undefined
  const text = [selected + 1, score && ringTexts(score, countsTenths, display).counted].filter(Boolean).join(' · ')
  const n = shots.filter((s) => s.x === shot.x && s.y === shot.y).length
  return n > 1 ? `${text} (×${n})` : text
}

interface PlateTexts {
  of: Room['of']
  texts: readonly string[]
}

/** What stands on the plates of the shots, the score or the number; nothing without either. Tenths have room only where none has four signs. */
function textsOn({
  show = plain,
  scores,
  shots = [],
  countsTenths = false,
  display,
}: TargetViewProps): PlateTexts | undefined {
  if (show.includes('values') && scores) {
    const whole = scores.map((s) => (isX(s) ? 'X' : scoreText(s.value, display)))
    const tenths = scores.map((s) => scoreText(s.decimal ?? s.value, display, s.decimal !== undefined))
    const fits = countsTenths && tenths.every((text) => text.length <= 3)
    return { of: 'values', texts: fits ? tenths : whole }
  }
  return show.includes('numbers') ? { of: 'numbers', texts: shots.map((_, i) => `${i + 1}`) } : undefined
}

/** Whether the shot at an index is one of those that `lit` names: those that count and scored that ring. */
function litOf({ lit, shots = [], scores, face }: TargetViewProps): (index: number) => boolean | undefined {
  if (!lit) return () => undefined
  return (i) => {
    const [shot, score] = [shots[i], scores?.[i]]
    if (!shot || !score || shot.excluded || (face && bullOf(face, shot)?.sighter)) return false
    return score.value === lit.value && isX(score) === lit.x
  }
}

const sumOf = (plates: readonly Plate[]) => plates.reduce((n, p) => n + p.times, 0)

/** The plates of the shots with their texts, and what to say of their room. On a whole sheet of several bulls there are none. */
function useShotPlates(
  props: TargetViewProps,
  at: { view: View; base: View; px: number; bull: NamedBull | undefined; heat: HitMap | undefined },
) {
  const { shots = none, hole, face, photo, onRoom, allOrNone = false } = props
  const isSheet = hasBulls(face) && !at.bull
  const wanted = isSheet ? undefined : textsOn(props)
  const { view, base, px, bull } = at
  const stacks = usePlates({
    shots,
    hole,
    face,
    view,
    base,
    px,
    onPhoto: photo !== undefined,
    bull: bull?.index,
    isWanted: wanted !== undefined,
  })
  const [all, shown] = [sumOf(stacks), sumOf(stacks.filter((p) => p.r !== undefined))]
  const isLeft = allOrNone ? shown < all : stacks.filter((p) => p.r !== undefined).length < leastOf(stacks.length)
  const plates = isLeft ? stacks.map((p) => ({ ...p, r: undefined })) : stacks
  // where the map stands for most of them it says nothing how many have room
  const of = isCrowded(at.heat, photo) ? undefined : wanted?.of
  const tell = useEffectEvent(() => {
    if (isSheet) onRoom?.('sheet')
    else onRoom?.(of && { of, shown: isLeft ? 0 : shown, all })
  })
  // oxlint-disable-next-line react/exhaustive-effect-dependencies -- it says it again when one of these changes
  useEffect(() => tell(), [of, isSheet, isLeft, shown, all])
  return {
    plates: isSheet ? [] : plates,
    texts: wanted?.texts ?? [],
    /** No score and no number stands on the target. */
    isBare: !isSheet && all > 0 && !plates.some((p) => p.r !== undefined),
  }
}

const none: readonly Shot[] = []

/** What to draw of the group. On a sheet of several bulls it is laid over the `bull` that is shown: there is no place for it on the whole sheet. */
function groupIn({ show = plain, stats, face, aim, heat, step }: TargetViewProps, bull: NamedBull | undefined) {
  const isPlaced = !hasBulls(face) || bull !== undefined
  const map = isPlaced && show.includes('density') ? heat : undefined
  return {
    heat: map,
    isPale: map !== undefined || step !== undefined,
    shownAim: show.includes('aim') ? aim : undefined,
    group: { stats: isPlaced ? stats : undefined, bull: bull?.centre ?? middle, show },
  }
}

interface ShotsProps {
  of: TargetViewProps
  zoom: ReturnType<typeof useZoom>
  taps: ReturnType<typeof useShotTaps>
  px: number
  leastSize: number
  group: ReturnType<typeof groupIn>['group']
  heat: HitMap | undefined
  isPale: boolean
  shownAim: Point | undefined
}

/** The frame of the shot that is picked out: what it says, and what it stands at. */
function pickedIn(props: ShotsProps, plate: Plate | undefined, mark: number) {
  const { of, px } = props
  const { selected, shots = [], photo } = of
  const [shot, text] = [selected === undefined ? undefined : shots[selected], pickedText(of)]
  return shot && text !== undefined
    ? { text, around: aroundShot(shot, mark, photo ? undefined : plate, px) }
    : undefined
}

/** The heat map on a photo; on a drawn face it lies under the shots. */
const Outlines = (
  props: Pick<TargetViewProps, 'heat' | 'photo' | 'display'> & { bull: ShotsProps['group']['bull'] },
): ReactElement | null =>
  props.heat && props.photo ? <HeatMap of={props.heat} bull={props.bull} display={props.display} onPhoto /> : null

/** The values of the rings, where the target `needs` them; a photo has its own, and a small target no room. */
const ringsOn = ({ face, photo, step }: TargetViewProps, needs: boolean, px: number) =>
  face && !photo && !step?.isSmall && needs ? ringValues(face, 11 * px, 15 * px) : []

/** The shots with their plates and all texts. A hole lies on its plate, or where it is larger under it. */
function Shots(shotsProps: ShotsProps): ReactElement {
  const { of: props, zoom, taps, px, leastSize, group, heat, isPale, shownAim } = shotsProps
  const { shots = [], photo, overlays = [] } = props
  const { view, follow } = zoom
  const { plates, texts, isBare } = useShotPlates(props, { view, base: zoom.base, px, bull: zoom.bull, heat })
  const marks = shots.map((shot) => ({
    ...drawn(shot),
    r: markOf(shot, props.hole, { least: 2.5 * px, unknown: view.r * 0.025 }),
  }))
  const isLit = litOf(props)
  const isUnder = (i: number) => {
    const shot = shots[i]
    // on a photo each hole keeps its ring
    if (!isCrowded(heat, photo) || !shot || shot.excluded) return false
    return heat.covers({ x: si(shot.x - group.bull.x), y: si(shot.y - group.bull.y) })
  }
  const shownPlates = plates.filter((p) => isLit(p.index) !== false && !isUnder(p.index))
  const picked = props.selected === undefined ? undefined : shots[props.selected]
  const pickedOn = picked && plates.find((p) => isOnPlace(p.shot, picked))
  const isOver = (p: Plate) => photo !== undefined || (marks[p.index]?.r ?? 0) > (p.r ?? 0)
  const platesOf = (over: boolean) => (
    <g pointerEvents="none">
      {shownPlates.map(
        (p) =>
          isOver(p) === over && <PlateShape key={p.index} of={p} px={px} lit={!photo && isLit(p.index) === true} />,
      )}
    </g>
  )
  const showShot = useEffectEvent((p: Point) => follow(p))
  // one picked out elsewhere may lie on another bull, or beside the part that shows
  useEffect(() => {
    if (picked) showShot(picked)
  }, [picked])
  return (
    <>
      {platesOf(false)}
      <ShotMarks {...props} {...{ taps, view, follow, marks, plates, px, isUnder }} lit={isLit} />
      {/* over the rings of the holes, which would hide it where the hits are densest */}
      <Outlines {...{ heat, photo }} bull={group.bull} display={props.display} />
      {platesOf(true)}
      <GroupTexts
        {...group}
        // those of a step stand elsewhere: here they would push the values of the rings about
        stats={props.step ? undefined : group.stats}
        {...{ view, px, leastSize }}
        display={props.display}
        marks={marks.map((m) => ({ ...m, r: m.r + view.r * 0.015 }))}
        aim={shownAim && { ...drawn(shownAim), r: view.r * 0.05 }}
        plates={shownPlates
          // the frame says how many lie there
          .map((p) => ({ plate: p === pickedOn ? { ...p, times: 1 } : p, text: texts[p.index] ?? '' }))}
        rings={ringsOn(props, isBare || (isPale && overlays.length > 0), px)}
        picked={pickedIn(shotsProps, pickedOn, marks[props.selected ?? 0]?.r ?? 0)}
        letters={Lettering}
      />
    </>
  )
}

/** The controls under a target, for its shots or for those of all steps of time. */
function Under(props: { of: TargetViewProps; held: TargetZoom; base: View; tapZooms: boolean }): ReactElement | null {
  const { of, held, base, tapZooms } = props
  const { shots = [], overlays = [], aim, step } = of
  const own = [...shots, ...overlays.flatMap((o) => o.shots)]
  const all = step?.all ?? own
  if (step?.isSmall) return null
  return (
    <Controls
      // the other bulls of a sheet are one tap away, and so is what a pinch left out
      outside={outsideOf(base, own)}
      outsideAll={outsideOf(base, all)}
      onShowAll={() => held.toShots([...all, ...(aim ? [aim] : [])])}
      // where the screen has a line for it, that says so
      tapZooms={tapZooms && !of.onRoom}
      {...{ overlays, noLegend: of.noLegend }}
      tools={of.tools}
    />
  )
}

/** A target face (or a plain grid) with shots, aim point and compare overlays; a tap picks out a shot; two fingers enlarge a part. On a whole sheet of several bulls a tap first zooms to the bull it is on. */
export function TargetView(props: TargetViewProps): ReactElement {
  const { label, face, photo, shots = [], mode = 'view', overlays = [], angleAt } = props
  const [hint, interactive] = [useId(), mode !== 'view']
  const baseWith = (fit: Zoomed['fit'], bull?: NamedBull) => baseOf(props, bull, fit)
  const t = useText()
  const own = useTargetZoom([], face)
  const held = props.zoom ?? own
  const zoom = useZoom(props, held, baseWith)
  const { view } = zoom
  const taps = useShotTaps(props, view, zoom.toBull)
  const { svg } = taps
  const [loaded, onLoad] = useState<string>()
  const { ref, leastSize, px } = useLeastSize(svg, view)
  const { shownAim, group, heat, isPale } = groupIn(props, zoom.bull)
  const behind = { face, photo, view, loaded, onLoad, display: props.display, angleAt, leastSize }
  usePinch(svg, interactive, {
    onStart: zoom.onStart,
    onPinch: (pinch) => svg.current && zoom.onPinch(pinch, svg.current.getBoundingClientRect()),
  })
  return (
    <Box>
      {/* a tap takes a shot, which is a focusable button too */}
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
          width: `min(100%, var(--target-height, 60svh) * ${view.w / view.h})`,
          aspectRatio: `${view.w} / ${view.h}`,
          background: 'var(--mantine-color-gray-light)',
          // the edge of a white sheet on a white page
          outline: '1px solid var(--mantine-color-default-border)',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          ...gestureStyles[mode],
        }}
        {...taps.handlers}
      >
        <Ground {...behind} heat={heat} isPale={isPale} bull={group.bull} />
        <Overlays {...{ overlays, heat, isPale, px }} isSmall={props.step?.isSmall} r={view.r * 0.025} />
        <OverlayValues {...{ overlays, view, angleAt, leastSize }} display={props.display} letters={Lettering} />
        {props.step && <Trail centres={props.step.before} r={view.r * 0.016} />}
        <GroupLines
          {...group}
          view={view}
          shots={overlays.length > 0 ? undefined : shots}
          hasMap={heat !== undefined}
        />
        {face && zoom.isSheet && <Bulls face={face} view={view} shown={zoom.bull} onShow={zoom.showBull} />}
        {shownAim && <Cross p={mm(shownAim)} r={view.r} label={t('target.aim')} />}
        <Shots of={props} {...{ zoom, taps, px, leastSize, group, heat, isPale, shownAim }} />
      </svg>
      {interactive && <KeysHint id={hint} hasShots={shots.length > 0} isSheet={zoom.isSheet} />}
      <Under of={props} held={held} base={baseWith(held.zoomed.fit)} tapZooms={zoom.tapZooms} />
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
export function Behind(props: BehindProps): ReactElement {
  const { face, photo, loaded, onLoad } = props
  const ready = photo !== undefined && loaded === photo.src
  return (
    <>
      {!ready && (face ? <Face face={face} /> : <Grid {...props} />)}
      {photo && <Photo photo={photo} loaded={ready} onLoad={() => onLoad(photo.src)} />}
    </>
  )
}

/** What lies behind the shots, with the `heat` map of a drawn face, whose lines lie over it. */
function Ground(
  props: BehindProps & { heat: HitMap | undefined; isPale: boolean; bull: ReturnType<typeof groupIn>['group']['bull'] },
): ReactElement {
  const { heat, isPale, bull, ...behind } = props
  const { face, photo, display } = behind
  if (!isPale || photo) return <Behind {...behind} />
  return (
    <g style={paleFace}>
      <Behind {...behind} />
      {heat && <HeatMap of={heat} bull={bull} display={display} />}
      {face && <FaceLines face={face} />}
    </g>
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
function Cross({ p, r, label }: { p: { x: number; y: number }; r: number; label: string }): ReactElement {
  const a = r * 0.08
  const stroke = {
    stroke: 'var(--mantine-color-red-filled)',
    strokeWidth: 2,
    vectorEffect: 'non-scaling-stroke' as const,
  }
  return (
    <g role="img" aria-label={label}>
      <line x1={p.x - a} y1={-p.y} x2={p.x + a} y2={-p.y} {...stroke} />
      <line x1={p.x} y1={-p.y - a} x2={p.x} y2={-p.y + a} {...stroke} />
      <circle cx={p.x} cy={-p.y} r={a / 2} fill="none" {...stroke} />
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
