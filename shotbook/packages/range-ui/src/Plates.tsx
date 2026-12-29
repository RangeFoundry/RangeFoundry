/** Plates with what a shot scored, or its number, over the holes; on a photo beside them. */
import { useDebouncedValue } from '@mantine/hooks'
import type { TargetFace } from '@rangefoundry/range-catalog'
import type { Shot } from '@rangefoundry/session-model'
import { bullOf } from '@rangefoundry/session-stats'
import type { View } from '@rangefoundry/svg-drawings/target'
import { type ReactElement, useMemo } from 'react'
import type { Label } from './label-places.ts'
import { type Hole, type Plates, platesBeside, platesOver } from './plate-places.ts'

/** How many of the shots have their score or their number on the target. */
export interface Room {
  of: 'values' | 'numbers'
  shown: number
  all: number
}

/** Shots on one place that look the same: they have one plate. */
interface Stack {
  /** The first of them. */
  index: number
  shot: Shot
  times: number
}

/** A plate, or the place of one without room. mm, y down. */
export interface Plate extends Stack {
  x: number
  y: number
  /** Without it there is no room. */
  r: number | undefined
}

/** The shots of `shots` that are `among` those wanted, those on one place together. */
export function stacksOf(shots: readonly Shot[], among: (shot: Shot) => boolean = () => true): Stack[] {
  const wanted = shots.flatMap((shot, index) => (among(shot) ? [{ shot, index }] : []))
  const by = Map.groupBy(wanted, ({ shot: s }) => [s.x, s.y, s.holeDiameter, s.excluded === true].join(' '))
  return [...by.values()].flatMap(([first, ...others]) => (first ? [{ ...first, times: others.length + 1 }] : []))
}

/** The radius of the mark of a shot, mm: that of its hole, or of one of the diameter `hole`, m, but `least`; `unknown` without either. */
export function markOf(
  s: Shot,
  hole: number | undefined,
  { least, unknown }: { least: number; unknown: number },
): number {
  const own = ((s.holeDiameter ?? hole ?? 0) * 1000) / 2
  return own > 0 ? Math.max(own, least) : unknown
}

/** How thick the ring around a hole of radius `mark` is on a photo, in a view with half its side `r`. */
export const photoLine = (mark: number, r: number): number => Math.min(mark * 0.25, r * 0.015)

export interface PlatesProps {
  shots: readonly Shot[]
  hole: number | undefined
  face: TargetFace | undefined
  onPhoto: boolean
  /** On a sheet of several bulls the one that shows: the shots on others have no plate. */
  bull: number | undefined
  view: View
  /** All there is to pinch into. */
  base: View
  /** What one px of the screen is on the target, mm. */
  px: number
  isWanted: boolean
}

/** Where the plates of the shots stand. Counted again after the target was enlarged or turned; while two fingers move they stay as they are to their holes. */
export function usePlates(props: PlatesProps): Plate[] {
  const { shots, hole, face, onPhoto, bull, view, base, px, isWanted } = props
  const [settled] = useDebouncedValue(px, 200, { leading: true })
  const half = Math.round(view.r / px)
  const { cx, cy, w, h } = base
  const stacks = useMemo(
    () => stacksOf(shots, (s) => bull === undefined || (face && bullOf(face, s)?.index) === bull),
    [shots, face, bull],
  )
  const holes = useMemo(
    () =>
      stacks.map(({ shot }): Hole => {
        const r = markOf(shot, hole, { least: 2.5 * settled, unknown: half * 0.025 * settled }) / settled
        const at = { x: (shot.x * 1000) / settled, y: (shot.y * -1000) / settled }
        return { ...at, r: onPhoto ? r + 2 * photoLine(r, half) : r }
      }),
    [stacks, hole, settled, half, onPhoto],
  )
  const places = useMemo((): Plates | undefined => {
    if (!isWanted) return undefined
    if (!onPhoto) return platesOver(holes)
    const [x, y] = [cx / settled, -cy / settled]
    const [dx, dy] = [w / settled / 2, h / settled / 2]
    return platesBeside(holes, { left: x - dx, right: x + dx, top: y - dy, bottom: y + dy })
  }, [isWanted, onPhoto, holes, settled, cx, cy, w, h])
  return stacks.map((stack, i) => {
    const [at, own] = [places?.at[i], holes[i]]
    const { x, y } = { x: stack.shot.x * 1000, y: stack.shot.y * -1000 }
    if (!places || !at || !own) return { ...stack, x, y, r: undefined }
    return { ...stack, x: x + (at.x - own.x) * px, y: y + (at.y - own.y) * px, r: places.r * px }
  })
}

const orange = 'var(--mantine-color-orange-8)'

/** The plate itself, without its digits; `lit` it has a ring around it, and that of a cold bore a second edge. On paper it is white, with a dashed edge where the shot does not count. */
export function PlateShape(props: { of: Plate; px: number; lit?: boolean; paper?: boolean }): ReactElement | null {
  const { of: plate, px, lit = false, paper = false } = props
  const { x, y, r, shot } = plate
  if (r === undefined) return null
  const [fill, edge] = paper ? ['#fff', '#000'] : [shot.excluded ? '#495057' : '#0b2f55', '#fff']
  const at = { cx: x, cy: y }
  const look = { fill, stroke: edge, strokeWidth: px }
  return (
    <g data-plate={plate.index}>
      {lit && (
        <>
          <circle {...at} r={r + 3.1 * px} fill="#fff" />
          <circle {...at} r={r + 2.1 * px} fill={orange} data-lit />
        </>
      )}
      {shot.coldBore && !lit && <circle {...at} r={r + 2.5 * px} {...look} />}
      <circle
        {...at}
        r={r}
        {...look}
        strokeDasharray={paper && shot.excluded ? `${2.5 * px} ${1.5 * px}` : undefined}
      />
    </g>
  )
}

/** The digits on a plate: as high as it allows, several of them narrower. */
export function Digits({
  of,
  text,
  colour = '#fff',
}: {
  of: Plate
  text: string
  colour?: string
}): ReactElement | null {
  const { x, y, r } = of
  if (r === undefined) return null
  const size = r * (text.length > 1 ? 1.36 : 1.56)
  return (
    <text
      textAnchor="middle"
      x={x}
      y={y + size * 0.355}
      fontSize={size}
      fontWeight={700}
      fill={colour}
      {...(text.length > 1 && {
        textLength: r * (text.length > 2 ? 1.7 : 1.42),
        lengthAdjust: 'spacingAndGlyphs',
      })}
    >
      {text}
    </text>
  )
}

/** Up right of a plate, or of a hole of radius `mark` without one: how many shots lie there. */
export function Times({ of, mark, px }: { of: Plate; mark: number; px: number }): ReactElement | null {
  if (of.times < 2) return null
  const text = `×${of.times}`
  const r = of.r ?? mark
  const [w, h] = [(7 + text.length * 7) * px, 15 * px]
  const [x, y] = [of.x + r * 0.55, of.y - r - 6 * px]
  return (
    <g data-times>
      <rect x={x} y={y} width={w} height={h} rx={h / 2} fill="#fff" stroke="#0b2f55" strokeWidth={px} />
      <text textAnchor="middle" x={x + w / 2} y={y + h / 2 + 4.3 * px} fontSize={12 * px} fontWeight={700} fill="#000">
        {text}
      </text>
    </g>
  )
}

/** The value of each ring that is `least` wide, mm, in letters of the height `size`, where it may stand; none on a sheet of several bulls. */
export function ringValues(face: TargetFace, size: number, least: number): Label[] {
  if (face.bulls && face.bulls.length > 1) return []
  return face.rings.flatMap(({ value, diameter, shape = 'circle' }, i) => {
    const inner = face.rings[i + 1]?.diameter.value
    if (inner === undefined || shape !== 'circle' || (diameter.value - inner) / 2 < least) return []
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
