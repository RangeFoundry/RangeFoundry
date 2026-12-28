/** The target whose holes are changed: the same gestures as on the open photo, over the photo kept or the drawn face. */
import type { Point, Shot } from '@rangefoundry/session-model'
import { bullOf, timesAt } from '@rangefoundry/session-stats'
import { type ReactElement, useState } from 'react'
import { shownPlace } from './format.ts'
import { type PhotoMark, PhotoView, type PhotoViewProps } from './PhotoView.tsx'
import type { PhotoPoint } from './photo-window.ts'
import {
  Behind,
  baseOf,
  drawn,
  onSheet,
  scoreWords,
  shotLabel,
  type TargetViewProps,
  type TargetZoom,
  useShownView,
} from './TargetView.tsx'
import { useText } from './text.ts'

/** A part of the drawing, mm, y down. */
interface Part {
  x: number
  y: number
  width: number
  height: number
}

/** The id of the mark of the point of aim; that of a shot is its index. */
export const aimId = 'aim'

/** What Alt and an arrow move a hole by, mm; ten times as far with Shift. */
const step = 0.1

/** The smallest part around `points`. */
function partAround(points: readonly PhotoPoint[]): Part {
  const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

const cornersOf = ({ x, y, width, height }: Part): PhotoPoint[] => [
  { x, y },
  { x: x + width, y: y + height },
]

type Target = Pick<TargetViewProps, 'face' | 'photo' | 'display' | 'scores' | 'countsTenths'> & {
  shots: readonly Shot[]
  aim: Point | undefined
}

/** Where a hole can be set: the print or the grid, all of the photo, and every shot with a little room around. */
function partOf(target: Target): Part {
  const { photo, shots, aim } = target
  const { w, h, cx, cy } = baseOf({ ...target, label: '', mode: 'look' }, undefined, undefined)
  const room = Math.max(w, h) / 20
  return partAround([
    ...cornersOf({ x: cx - w / 2, y: -cy - h / 2, width: w, height: h }),
    ...(photo
      ? cornersOf({
          x: photo.left * 1000,
          y: photo.top * -1000,
          width: photo.width * 1000,
          height: photo.height * 1000,
        })
      : []),
    ...onSheet([...shots, ...(aim ? [aim] : [])])
      .map(drawn)
      .filter((p) => Math.abs(p.x - cx) > w / 2 || Math.abs(p.y + cy) > h / 2)
      .flatMap(({ x, y }) => cornersOf({ x: x - room, y: y - room, width: 2 * room, height: 2 * room })),
  ])
}

const isIn = ({ x, y, width, height }: Part, p: PhotoPoint) =>
  p.x >= x && p.x <= x + width && p.y >= y && p.y <= y + height

/** The holes and the point of aim as marks; all in mm, y down, from the middle of the target. */
function useMarks(target: Target, hole: number, isLetThrough: boolean): PhotoMark[] {
  const { face, shots, aim, display } = target
  const t = useText()
  const times = timesAt(shots)
  const marks = shots.map((shot, index): PhotoMark => {
    const n = times[index] ?? 0
    const score = scoreWords(target, index, t)
    return {
      id: `${index}`,
      ...drawn(shot),
      r: ((shot.holeDiameter ?? hole) * 1000) / 2,
      look: 'sure',
      label: shotLabel({ shot, index, bull: face && bullOf(face, shot), display, times: n, score }, t),
      times: n,
      through: isLetThrough,
    }
  })
  if (!aim) return marks
  const label = `${t('target.aim')}: ${shownPlace(aim, display, t)}`
  // half as large as the ten of a small face, so that a hole under it shows
  return [...marks, { id: aimId, ...drawn(aim), r: 2, look: 'aim', label, through: true }]
}

export interface ShotEditorProps
  extends Target,
    Pick<
      PhotoViewProps,
      | 'label'
      | 'selected'
      | 'tapMoves'
      | 'places'
      | 'onSelect'
      | 'onPlace'
      | 'onMove'
      | 'onDelete'
      | 'placeLabel'
      | 'children'
    > {
  /** The part that shows at first. */
  zoom: TargetZoom
  /** The diameter of a hole that does not say its own, m. */
  hole: number
  /** A tap goes through the marks to the target. */
  isLetThrough: boolean
}

/** All points it takes and gives are in mm, y down, from the middle of the target. */
export function ShotEditor(props: ShotEditorProps): ReactElement {
  const { face, photo, display, shots, zoom, onSelect, onPlace, onMove } = props
  const t = useText()
  const marks = useMarks(props, props.hole, props.isLetThrough)
  // it stays, so that a hole set or moved moves nothing else
  const [{ part: first, src }, setFirst] = useState(() => ({ part: partOf(props), src: photo?.src }))
  const [loaded, onLoad] = useState<string>()
  const view = useShownView({ face, photo, shots, aim: props.aim, display, label: '', mode: 'look' }, zoom)
  const [start] = useState(() =>
    zoom.isWhole
      ? undefined
      : cornersOf({ x: view.cx - view.w / 2, y: -view.cy - view.h / 2, width: view.w, height: view.h }),
  )
  // a shot typed or brought back beside it, or the photo in place of the drawing: it only grows
  const isAllIn = onSheet(shots).every((s) => isIn(first, drawn(s))) && (!photo || photo.src === src)
  const part = isAllIn ? first : partAround([first, partOf(props)].flatMap(cornersOf))
  if (!isAllIn) setFirst({ part, src: photo?.src ?? src })
  const { x, y, width, height } = part
  const inside = (p: PhotoPoint) => ({ x: p.x - x, y: p.y - y })
  const outside = (p: PhotoPoint) => ({ x: p.x + x, y: p.y + y })
  const whole = cornersOf(part).map(inside)
  const middle = { w: width, h: height, cx: x + width / 2, cy: -(y + height / 2), r: Math.max(width, height) / 2 }
  return (
    <PhotoView
      // another part has its own px
      key={`${x} ${y} ${width} ${height}`}
      label={props.label}
      keys={t('holes.keys')}
      picture={
        <g transform={`translate(${-x} ${-y})`}>
          <Behind {...{ face, photo, display, loaded, onLoad }} view={middle} leastSize={0} />
        </g>
      }
      size={{ width, height }}
      step={step}
      hole={props.hole * 1000}
      places={props.places}
      fills
      fitTo={(start ? start.map(inside) : whole).map((p) => ({
        x: Math.min(Math.max(p.x, 0), width),
        y: Math.min(Math.max(p.y, 0), height),
      }))}
      whole={{ points: whole, label: t('target.whole') }}
      marks={marks.map((m) => ({ ...m, ...inside(m) }))}
      selected={props.selected}
      tapMoves={props.tapMoves}
      onSelect={(id, beside) => onSelect(id, beside && outside(beside))}
      onPlace={(p) => onPlace(outside(p))}
      onMove={(id, p, byKey) => onMove(id, outside(p), byKey)}
      onDelete={props.onDelete}
      placeLabel={props.placeLabel}
    >
      {props.children}
    </PhotoView>
  )
}
