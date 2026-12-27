/** A target for a printer in black and white: every sign tells itself by its shape, and all sizes are those on the paper. */
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Point, Shot } from '@rangefoundry/session-model'
import { type GroupStats, timesAt } from '@rangefoundry/session-stats'
import { printOf, type View, viewAt, viewOf } from '@rangefoundry/svg-drawings/target'
import { si } from '@rangefoundry/units'
import { type ReactElement, useCallback, useEffect, useRef } from 'react'
import type { Display } from './format.ts'
import { withTimes } from './GroupOverlay.tsx'
import { around, type Label, linesOf, type Mark, placed } from './label-places.ts'
import { drawn, Face, Grid, hasBulls, Lettering, onSheet, photoArea, type TargetPhoto } from './TargetView.tsx'

export interface PaperTargetProps {
  /** Accessible name of the target. */
  label: string
  display: Display
  face?: TargetFace | undefined
  /** In place of the face, with thin rings and numbers alone, so that the holes stay in view. */
  photo?: TargetPhoto | undefined
  shots: readonly Shot[]
  /** With them the extreme spread, the point of aim and the centre are drawn, and its two ends numbered among many shots. */
  stats?: GroupStats | undefined
  /** Without the signs, which would hide the shots of a small target. */
  plain?: boolean
  /** The diameter of a hole that does not say its own, m. */
  hole?: number | undefined
  /** The part to show, as {@link paperView} gives it. */
  view: View
  /** How wide it gets on paper, mm; a part that is higher than wide gets as high. */
  size: number
}

/** The least height of letters on paper, mm: 7.5 pt. */
const letters = 2.65
/** Up to so many shots all have their number; of more only those that say something. */
const mostNumbers = 20
/** The least radius of a shot, and from which on its number has room in it, mm on paper. */
const [leastRadius, roomy] = [0.8, 4]

const radiusOf = (s: Shot, hole = 0) => ((s.holeDiameter ?? hole) * 1000) / 2

/** The part of the target that shows all shots of `groups` and where they were aimed, whole holes of the diameter `hole`, m, with some room; the whole sheet where it has several bulls, unless a `photo` shows one of them. */
export function paperView(
  groups: readonly { shots: readonly Shot[]; aim: Point }[],
  { face, hole, photo }: Pick<PaperTargetProps, 'face' | 'hole' | 'photo'>,
): View {
  if (face && hasBulls(face) && !photo) {
    const area = printOf(face)
    return viewAt(area, area.cx, area.cy)
  }
  const points = groups.flatMap(({ shots, aim }) =>
    shots.length === 0
      ? []
      : [
          aim,
          ...shots.flatMap((s) => {
            const r = radiusOf(s, hole) / 1000
            return [-r, r].map((d) => ({ x: si<'length'>(s.x + d), y: si<'length'>(s.y + d) }))
          }),
        ],
  )
  return viewOf(photo && points.length === 0 ? photoArea(photo) : undefined, onSheet(points), true)
}

/** The value of each ring that has room for it, where it may stand; none on a sheet of several bulls. */
function ringValues(face: TargetFace, size: number): Label[] {
  if (hasBulls(face)) return []
  return face.rings.flatMap(({ value, diameter, shape = 'circle' }, i) => {
    const inner = face.rings[i + 1]?.diameter.value
    if (inner === undefined || shape !== 'circle' || (diameter.value - inner) / 2 < size * 1.2) return []
    const at = (diameter.value + inner) / 4
    const spots = [
      { x: -at, y: 0 },
      { x: at, y: 0 },
      { x: 0, y: at },
      { x: 0, y: -at },
    ]
    return [{ key: `ring ${value}`, text: `${value}`, size, spots }]
  })
}

/** The shots with a number: all of a few, else the two farthest apart and those that are no usual ones. */
const numbered = (shots: readonly Shot[], ends: readonly Point[]) => {
  const times = timesAt(shots)
  const isSaid = (s: Shot, n: number) =>
    shots.length <= mostNumbers || n > 1 || s.excluded || s.coldBore || ends.some((p) => p.x === s.x && p.y === s.y)
  return shots.flatMap((s, i) => {
    const n = times[i] ?? 0
    return n > 0 && isSaid(s, n) ? [{ i, text: withTimes(`${i + 1}`, n) }] : []
  })
}

/** A shot: a ring as large as its hole with a dot, dashed and empty when it does not count, double for a cold bore; on a photo the ring alone, with a white edge. */
function Ring(props: { shot: Shot; r: number; mm: number; onPhoto: boolean }): ReactElement {
  const { shot, r, mm, onPhoto } = props
  const { x, y } = drawn(shot)
  const line = (onPhoto ? 0.2 : 0.3) * mm
  const rings = shot.coldBore ? [r, r + 0.7 * mm] : [r]
  return (
    <g data-shot fill="none">
      {rings.map((radius) => (
        <g key={radius}>
          {onPhoto && <circle cx={x} cy={y} r={radius} stroke="#fff" strokeWidth={3 * line} />}
          <circle
            cx={x}
            cy={y}
            r={radius}
            stroke="#000"
            strokeWidth={line}
            strokeDasharray={shot.excluded ? `${0.9 * mm} ${0.6 * mm}` : undefined}
          />
        </g>
      ))}
      {!onPhoto && !shot.excluded && <circle cx={x} cy={y} r={0.4 * mm} fill="#000" />}
    </g>
  )
}

/** A rectangle of the drawing, mm, y down. */
interface Area {
  x: number
  y: number
  w: number
  h: number
}

type Shape = NonNullable<GroupStats['shape']>

interface Stroke {
  key: string
  d: string
  dash?: string
}

/** Dashed from one end of the spread to the other. */
function spreadStrokes({ spread }: Shape, mm: number): Stroke[] {
  const [from, to] = (spread ?? []).map(drawn)
  if (!from || !to) return []
  return [{ d: `M${from.x} ${from.y}L${to.x} ${to.y}`, dash: `${1.8 * mm} ${1.1 * mm}`, key: 'extremeSpread' }]
}

/** + for the point of aim and × for the centre. */
function pointStrokes({ aim, centre }: Shape, mm: number): Stroke[] {
  const [a, c] = [drawn(aim), drawn(centre)]
  const [arm, slant] = [2.2 * mm, 1.6 * mm]
  return [
    { d: `M${a.x - arm} ${a.y}h${2 * arm}M${a.x} ${a.y - arm}v${2 * arm}`, key: 'aim' },
    {
      d: `M${c.x - slant} ${c.y - slant}l${2 * slant} ${2 * slant}m0 ${-2 * slant}l${-2 * slant} ${2 * slant}`,
      key: 'centre',
    },
  ]
}

/** Signs, each first with a white edge. */
const Signs = ({ of, mm }: { of: readonly Stroke[]; mm: number }): ReactElement => (
  <>
    {of.map(({ d, dash, key }) => (
      <g key={key} data-overlay={key} fill="none">
        <path d={d} stroke="#fff" strokeWidth={1.1 * mm} strokeOpacity={0.8} />
        <path d={d} stroke="#000" strokeWidth={0.35 * mm} strokeDasharray={dash} />
      </g>
    ))}
  </>
)

const part = (of: number, whole: number) => `${(of / whole) * 100}%`

/** Px per mm on paper of a photo: about 250 dpi. */
const sharpness = 10

/** The part `area` of the photo, as wide as what is around it, with `mm` of it on 1 mm of the paper. A printer makes blocks of px that are too few: drawn anew over them they are smooth. */
function PhotoPart({ of, area, mm }: { of: TargetPhoto; area: Area; mm: number }): ReactElement {
  const { x, y, w, h } = area
  const [left, top, width, height] = [of.left * 1000, -of.top * 1000, of.width * 1000, of.height * 1000]
  const photo = useRef<HTMLImageElement>(null)
  const paper = useRef<HTMLCanvasElement>(null)
  const k = sharpness / mm
  const draw = useCallback(() => {
    const [img, canvas] = [photo.current, paper.current]
    if (!img?.complete || img.naturalWidth === 0 || !canvas) return
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)
    const context = canvas.getContext('2d')
    if (!context) return
    context.imageSmoothingQuality = 'high'
    context.drawImage(img, (left - x) * k, (top - y) * k, width * k, height * k)
  }, [x, y, w, h, k, left, top, width, height])
  useEffect(draw, [draw])
  return (
    <>
      <img
        ref={photo}
        src={of.src}
        alt=""
        onLoad={draw}
        style={{
          position: 'absolute',
          maxWidth: 'none',
          left: part(left - x, w),
          top: part(top - y, h),
          width: part(width, w),
          height: part(height, h),
        }}
      />
      <canvas ref={paper} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
    </>
  )
}

/** The numbers of the shots and the values of the rings, each where it covers none of `marks`, the shots, nor a sign. */
function textsOf(
  props: Pick<PaperTargetProps, 'face' | 'photo' | 'shots'> & {
    shape: Shape | undefined
    /** Those of it that are drawn. */
    signs: Shape | undefined
    marks: readonly Mark[]
    area: Area
    mm: number
  },
) {
  const { face, photo, shots, shape, signs, marks, area, mm } = props
  const size = letters * mm
  /** What a number stays clear of: the ring, or where that is large the dot in it. */
  const places = marks.map((m) => ({ ...m, r: (m.r > roomy * mm ? leastRadius : m.r / mm + 0.3) * mm }))
  const numbers = numbered(shots, shape?.spread ?? []).flatMap(({ i, text }): Label[] => {
    const from = places[i]
    if (!from) return []
    const spots = around(from, { text, size }, [0.05, 0.5, 1.2, 2, 3, 4, 6, 8, 11, 15])
    return [{ key: `n${i}`, text, size, from, spots, always: true }]
  })
  // what a square of the grid is stands there
  const corner = [0, 9 * size].map((x) => ({ x: area.x + x, y: area.y + area.h - size }))
  const taken: Mark[] = [
    ...places,
    ...(signs ? [signs.aim, signs.centre].map((p) => ({ ...drawn(p), r: 2.2 * mm })) : []),
    ...(signs?.spread ? linesOf(signs.spread.map(drawn), 0.3 * mm) : []),
    ...(face || photo ? [] : linesOf(corner, size)),
  ]
  return placed([...numbers, ...(face && !photo ? ringValues(face, size) : [])], taken, area)
}

/** The numbers with a line to their shot where they stand off, and the values of the rings. */
function Texts({ of, mm }: { of: ReturnType<typeof textsOf>; mm: number }): ReactElement {
  const size = letters * mm
  const groups = [
    { name: { 'data-numbers': true }, texts: of.filter((l) => l.from) },
    { name: { 'data-rings': true }, texts: of.filter((l) => !l.from) },
  ]
  return (
    <>
      {of.map(
        ({ key, line }) =>
          line && (
            <line
              key={key}
              x1={line.x}
              y1={line.y}
              x2={line.to.x}
              y2={line.to.y}
              stroke="#000"
              strokeWidth={0.15 * mm}
            />
          ),
      )}
      {groups.map(({ name, texts }) => (
        <g key={Object.keys(name)[0]} {...name}>
          {texts.map(({ key, text, at }) => (
            <Lettering key={key} anchor="middle" x={at.x} y={at.y + size * 0.36} size={size}>
              {text}
            </Lettering>
          ))}
        </g>
      ))}
    </>
  )
}

/** The target itself, and light where a shot lies, so that its ring stands out. */
function Ground(props: Pick<PaperTargetProps, 'face' | 'view' | 'display'> & { marks: readonly Mark[]; mm: number }) {
  const { face, view, display, marks, mm } = props
  return (
    <>
      {face ? <Face face={face} thin /> : <Grid view={view} display={display} leastSize={letters * mm} />}
      {marks.map((m, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
        <circle key={i} cx={m.x} cy={m.y} r={m.r} fill="#fff" fillOpacity={0.7} />
      ))}
    </>
  )
}

export function PaperTarget(props: PaperTargetProps): ReactElement {
  const { label, display, face, photo, shots, stats, plain = false, hole, view, size } = props
  const { w, h, cx, cy } = view
  /** What 1 mm on paper is on the target, mm. */
  const mm = Math.max(w, h) / size
  const area: Area = { x: cx - w / 2, y: -cy - h / 2, w, h }
  // on a sheet of several bulls the values are counted from one of them: there is no place for them
  const shape = hasBulls(face) ? undefined : stats?.shape
  const signs = photo || plain ? undefined : shape
  const marks = shots.map((s) => ({ ...drawn(s), r: Math.max(radiusOf(s, hole), leastRadius * mm) }))
  return (
    <div
      className="paper-target"
      style={{ position: 'relative', overflow: 'hidden', width: `${w / mm}mm`, height: `${h / mm}mm` }}
    >
      {photo && <PhotoPart of={photo} area={area} mm={mm} />}
      <svg
        role="img"
        aria-label={label}
        viewBox={`${area.x} ${area.y} ${w} ${h}`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        {!photo && <Ground {...{ face, view, display, marks, mm }} />}
        {signs && <Signs of={spreadStrokes(signs, mm)} mm={mm} />}
        {shots.map((shot, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
          <Ring key={i} shot={shot} r={marks[i]?.r ?? 0} mm={mm} onPhoto={photo !== undefined} />
        ))}
        {/* the centre lies where the most shots are */}
        {signs && <Signs of={pointStrokes(signs, mm)} mm={mm} />}
        <Texts of={textsOf({ face, photo, shots, shape, signs, marks, area, mm })} mm={mm} />
      </svg>
    </div>
  )
}
