/** A small picture of a group from its point of aim, for several beside each other at one scale. */
import type { GroupShape } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { Marker } from './TargetView.tsx'

/** How far a shot of `shapes` lies from its point of aim, sideways or up, at the most, m. */
export const reachFromAim = (shapes: readonly (GroupShape | undefined)[]): number =>
  Math.max(
    0,
    ...shapes.flatMap((s) => s?.shots.flatMap((p) => [Math.abs(p.x - s.aim.x), Math.abs(p.y - s.aim.y)]) ?? []),
  )

/** The shots of a group with `reach` m to each side of its point of aim, through which the lines go, and a cross at their centre; hidden from a screen reader. */
export function AimThumb({ shape, reach }: { shape: GroupShape | undefined; reach: number }): ReactElement {
  /** All in hundredths of the way from the middle to the edge, with room for the marks of the farthest shot. */
  const at = (m: number) => (reach > 0 ? (m / reach) * 88 : 0)
  const line = { stroke: 'var(--mantine-color-dimmed)', strokeWidth: 1, vectorEffect: 'non-scaling-stroke' } as const
  const [x, y] = shape ? [at(shape.centre.x - shape.aim.x), -at(shape.centre.y - shape.aim.y)] : [0, 0]
  const cross = `M${x - 9} ${y - 9}l18 18M${x + 9} ${y - 9}l-18 18`
  return (
    <svg className="aim-thumb" viewBox="-100 -100 200 200" aria-hidden="true">
      <path d="M-100 0H100M0-100V100" {...line} />
      {shape?.shots.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
        <Marker key={i} i={0} x={at(p.x - shape.aim.x)} y={-at(p.y - shape.aim.y)} r={8} />
      ))}
      {shape && (
        <>
          <path d={cross} fill="none" stroke="var(--mantine-color-body)" strokeWidth={9} strokeLinecap="round" />
          <path d={cross} fill="none" stroke="var(--centre, var(--mantine-color-red-filled))" strokeWidth={5} />
        </>
      )}
    </svg>
  )
}
