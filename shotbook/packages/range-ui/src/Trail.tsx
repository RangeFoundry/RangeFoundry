/** The centres of the shots one after the other. No part of it takes a tap. */
import type { Point } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'

const colour = '#5f3dc4'
const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const }

/** `centres`, the oldest first, as dots of the radius `r`, mm: the older the paler, the last one larger. No line joins them, as that would say a direction. */
export function Trail({ centres, r }: { centres: readonly Point[]; r: number }): ReactElement {
  const last = centres.length - 1
  return (
    <g aria-hidden="true" pointerEvents="none" data-trail>
      {centres.map((p, i) => {
        const at = { cx: p.x * 1000, cy: p.y * -1000, r: i === last ? r * 1.7 : r }
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: centres have no id; their order is their identity
          <g key={i}>
            <circle {...at} {...line} stroke="#fff" strokeWidth={5} />
            <circle
              {...at}
              {...line}
              fill={`color-mix(in srgb, ${colour} ${Math.round((100 * i) / last)}%, #fff)`}
              stroke={colour}
              strokeWidth={2}
            />
          </g>
        )
      })}
    </g>
  )
}
