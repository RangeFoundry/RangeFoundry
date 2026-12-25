import { type ReactElement, type ReactNode, useId } from 'react'

/** A point of the drawing, y down. */
interface Spot {
  x: number
  y: number
}

/** The part of the drawing that can be seen: its top left corner and its size. */
export interface LoupeView extends Spot {
  w: number
  h: number
}

export const loupeZoom = 4

const between = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/** The middle and the radius of the loupe for a finger at `finger`, in the units of the drawing, `k` to a screen px: up and left of the finger, on its other side at the left edge, and all of it in the view, so beside or below the finger where there is no room above. */
export function loupePlace(finger: Spot, view: LoupeView, k: number): Spot & { r: number } {
  const r = Math.min(60 * k, view.w / 3, view.h / 3)
  const off = 1.4 * r
  const left = finger.x - off - r >= view.x
  const x = between(finger.x + (left ? -off : off), view.x + r, view.x + view.w - r)
  const above = between(finger.y - off, view.y + r, view.y + view.h - r)
  // in a narrow view the top edge can push it under the finger: then it goes below
  const covered = Math.hypot(x - finger.x, above - finger.y) < 1.1 * r
  return { x, y: covered ? between(finger.y + off, view.y + r, view.y + view.h - r) : above, r }
}

/** A magnifier beside a finger, which covers what it points at: `children`, the drawing again, enlarged around `of`, with a cross there. */
export function Loupe(props: {
  /** Where the finger is. */
  finger: Spot
  /** The point in the middle of the loupe. */
  of: Spot
  view: LoupeView
  /** Units of the drawing per screen px. */
  k: number
  children: ReactNode
}): ReactElement {
  const { finger, of, view, k, children } = props
  const id = useId()
  const { x, y, r } = loupePlace(finger, view, k)
  const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const }
  return (
    <g data-loupe aria-hidden="true" pointerEvents="none">
      <clipPath id={id}>
        <circle cx={x} cy={y} r={r} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill="var(--mantine-color-body)" />
        <g transform={`translate(${x} ${y}) scale(${loupeZoom}) translate(${-of.x} ${-of.y})`}>{children}</g>
      </g>
      <circle cx={x} cy={y} r={r} stroke="#fff" strokeWidth={4} {...line} />
      <circle cx={x} cy={y} r={r} stroke="#000" strokeWidth={1.5} {...line} />
      <path d={`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}`} stroke="#fff" strokeWidth={3} {...line} />
      <path
        d={`M${x - r} ${y}h${2 * r}M${x} ${y - r}v${2 * r}`}
        stroke="var(--mantine-color-red-7)"
        strokeWidth={1}
        {...line}
      />
    </g>
  )
}
