/** A target for a printer in black and white: every sign tells itself by its shape, and all sizes are those on the paper. */
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Point, Shot } from '@rangefoundry/session-model'
import type { GroupStats } from '@rangefoundry/session-stats'
import { printOf, type View, viewAt, viewOf } from '@rangefoundry/svg-drawings/target'
import { type ReactElement, useCallback, useEffect, useRef } from 'react'
import type { Display } from './format.ts'
import { type Area, linesOf, type Mark, placed } from './label-places.ts'
import {
  type Badge,
  badgesOf,
  Digits,
  isOnPlace,
  markOfBadge,
  type Plate,
  PlateShape,
  ringValues,
  stacksOf,
  Times,
} from './Plates.tsx'
import { platesBeside, platesOver } from './plate-places.ts'
import { drawn, edgesOf, Face, Grid, hasBulls, Lettering, onSheet, photoArea, type TargetPhoto } from './TargetView.tsx'

export interface PaperTargetProps {
  /** Accessible name of the target. */
  label: string
  display: Display
  face?: TargetFace | undefined
  /** In place of the face, with thin rings and numbers alone, so that the holes stay in view. */
  photo?: TargetPhoto | undefined
  shots: readonly Shot[]
  /** With them the extreme spread, the point of aim and the centre are drawn. */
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
/** The least radius of a shot, mm on paper. */
const leastRadius = 0.8
/** What a px of the screen is on paper, mm: the plates are as large as there. */
const px = 25.4 / 96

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
    shots.length === 0 ? [] : [aim, ...shots.flatMap((s) => edgesOf(s, hole))],
  )
  return viewOf(photo && points.length === 0 ? photoArea(photo) : undefined, onSheet(points), true)
}

/** A shot: a ring as large as its hole with a dot, dashed and empty when it does not count, double for a cold bore; on a photo the ring alone, with a white edge, and thin and grey on its plate. */
function Ring(props: { shot: Shot; r: number; mm: number; onPhoto: boolean; onPlate: boolean }): ReactElement {
  const { shot, r, mm, onPhoto, onPlate } = props
  const { x, y } = drawn(shot)
  if (onPlate && !onPhoto)
    return <circle data-shot cx={x} cy={y} r={r} fill="none" stroke="#999" strokeWidth={0.2 * mm} />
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

/** The plates with the numbers of the shots, as far as they have room: the others are found by their place in the table. */
function platesOf(
  { shots, photo }: Pick<PaperTargetProps, 'photo' | 'shots'>,
  marks: readonly Mark[],
  { x, y, w, h }: Area,
  mm: number,
): Plate[] {
  const k = px * mm
  const stacks = stacksOf(shots)
  const holes = stacks.map(({ index, shot }) => {
    const at = drawn(shot)
    return { x: at.x / k, y: at.y / k, r: ((marks[index]?.r ?? 0) + (photo ? 0.3 * mm : 0)) / k }
  })
  const places = photo
    ? platesBeside(holes, { left: x / k, right: (x + w) / k, top: y / k, bottom: (y + h) / k })
    : platesOver(holes)
  return stacks.map((stack, i) => {
    const at = places?.at[i]
    const own = drawn(stack.shot)
    return at && places ? { ...stack, x: at.x * k, y: at.y * k, r: places.r * k } : { ...stack, ...own, r: undefined }
  })
}

/** The values of the rings, each where it covers none of `marks` nor a sign. */
function ringsOf(props: {
  face: TargetFace
  signs: Shape | undefined
  /** The shots, and how many lie on one place. */
  marks: readonly Mark[]
  area: Area
  mm: number
}) {
  const { face, signs, marks, area, mm } = props
  const size = letters * mm
  const taken: Mark[] = [
    ...marks,
    ...(signs ? [signs.aim, signs.centre].map((p) => ({ ...drawn(p), r: 2.2 * mm })) : []),
    ...(signs?.spread ? linesOf(signs.spread.map(drawn), 0.3 * mm) : []),
  ]
  return placed(ringValues(face, size, size * 1.2), taken, area)
}

/** The plates with their numbers, or where none has room the values of the rings. */
function Texts(props: {
  plates: readonly Plate[]
  badges: readonly Badge[]
  rings: ReturnType<typeof ringsOf>
  mm: number
}) {
  const { plates, badges, rings, mm } = props
  return (
    <>
      <g data-numbers>
        {plates.map((p) => (
          <Digits key={p.index} of={p} text={`${p.index + 1}`} colour="#000" />
        ))}
      </g>
      {badges.map((badge) => (
        <Times key={badge.key} of={badge} px={px * mm} />
      ))}
      <g data-rings>
        {rings.map(({ key, text, at, size }) => (
          <Lettering key={key} anchor="middle" x={at.x} y={at.y + size * 0.36} size={size}>
            {text}
          </Lettering>
        ))}
      </g>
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
  const plates = platesOf(props, marks, area, mm)
  const hasPlates = plates.some((p) => p.r !== undefined)
  const plated = (s: Shot) => plates.some((p) => p.r !== undefined && isOnPlace(p.shot, s))
  const badges = badgesOf(plates, marks, area, px * mm)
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
        {/* they are light under the digits, also where the lines cross */}
        {signs && <Signs of={pointStrokes(signs, mm)} mm={mm} />}
        {plates.map((p) => (
          <PlateShape key={p.index} of={p} px={px * mm} paper />
        ))}
        {shots.map((shot, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
          <Ring key={i} shot={shot} r={marks[i]?.r ?? 0} mm={mm} onPhoto={photo !== undefined} onPlate={plated(shot)} />
        ))}
        <Texts
          {...{ plates, badges, mm }}
          rings={
            face && !photo && !hasPlates && shots.length > 0
              ? ringsOf({ face, signs, marks: [...marks, ...badges.map(markOfBadge)], area, mm })
              : []
          }
        />
      </svg>
    </div>
  )
}
