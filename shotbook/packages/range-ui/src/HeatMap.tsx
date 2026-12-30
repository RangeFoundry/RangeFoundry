/** Where many hits are densest, drawn on their target. No part of it takes a tap. */
import type { HitMap } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { type Display, forSizes, shownPlace } from './format.ts'
import { heatColours } from './HeatLegend.tsx'
import { useText } from './text.ts'

const pathOf = (lines: HitMap['half']) =>
  lines.map((l) => `M${l.map((p) => `${(p.x * 1000).toFixed(2)} ${(p.y * -1000).toFixed(2)}`).join('L')}Z`).join('')

const line = { fill: 'none', vectorEffect: 'non-scaling-stroke' as const, strokeLinejoin: 'round' as const }

/** The two areas of a map, from the `bull` that its hits count from, m; on a photo their outlines alone, each on a white edge. */
export function HeatMap(props: {
  of: HitMap
  bull: { x: number; y: number }
  onPhoto?: boolean
  display: Display
}): ReactElement {
  const { of, bull, onPhoto, display } = props
  const t = useText()
  const place = shownPlace(of.centre, forSizes(display, true), t)
  const areas = [
    { key: 'most', d: pathOf(of.most) },
    { key: 'half', d: pathOf(of.half) },
  ] as const
  return (
    <g
      role="img"
      aria-label={t('heat.label', { n: of.hits.length, place })}
      transform={`translate(${bull.x * 1000} ${bull.y * -1000})`}
      pointerEvents="none"
      data-heat
    >
      {areas.map(({ key, d }) =>
        onPhoto ? (
          <g key={key}>
            <path d={d} {...line} stroke="#fff" strokeWidth={5} />
            <path d={d} {...line} stroke={heatColours[key]} strokeWidth={2.5} />
          </g>
        ) : (
          <path
            key={key}
            d={d}
            {...line}
            fill={heatColours[key]}
            fillRule="evenodd"
            stroke={heatColours.edge}
            strokeWidth={0.9}
            style={{ strokeDasharray: key === 'most' ? 'var(--heat-dash, none)' : 'none' }}
          />
        ),
      )}
    </g>
  )
}
