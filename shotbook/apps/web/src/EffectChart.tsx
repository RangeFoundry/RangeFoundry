/** The results before and after a change, a dot for each session, with the values of both sides as lines. */
import { Text } from '@mantine/core'
import { formatNumber } from '@rangefoundry/locale-format'
import { forSizes, useText, useWide } from '@rangefoundry/range-ui'
import type { KindEffect } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { scaleOf, widths } from './ProgressChart.tsx'
import { useSettings } from './settings.tsx'

const area = { left: 40, top: 10, bottom: 146, height: 166 }
const line = { stroke: 'currentColor', strokeWidth: 2 }

export function EffectChart({ of }: { of: KindEffect }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const width = useWide() ? widths.wide : widths.phone
  const right = width - 8
  const { length } = forSizes(display).units
  const isScore = of.kind === 'score'
  const inUnit = (value: number) => (isScore ? value : length.fromSi(value))
  const [before, after] = [of.before.of, of.after.of].map((side) => side.map((v) => inUnit(v.shown)))
  const all = [...(before ?? []), ...(after ?? [])]
  // one ring a shot from end to end, or half the largest size, so that chance looks small
  const scale = scaleOf(all, Number.POSITIVE_INFINITY, isScore ? 1 : Math.max(...all) / 2)
  const [low = 0, high = 1] = [scale[0], scale.at(-1)]
  const digits = high - low < 5 ? 2 : 0
  // the change has a place of its own between the sides
  const step = (right - area.left) / (all.length + 1)
  const n = before?.length ?? 0
  const x = (i: number) => area.left + step * (i + 0.5)
  const y = (value: number) => area.bottom - ((value - low) / (high - low)) * (area.bottom - area.top)
  const words = isScore ? t('effect.chart.score') : t('effect.chart.size', { unit: length.symbol })
  const level = (value: number | undefined, from: number, to: number, dash?: string) =>
    value !== undefined && (
      <path d={`M${x(from) - step / 2} ${y(inUnit(value))}H${x(to) + step / 2}`} {...line} strokeDasharray={dash} />
    )
  return (
    <figure style={{ margin: 0 }}>
      <svg
        viewBox={`0 0 ${width} ${area.height}`}
        width="100%"
        role="img"
        aria-label={words}
        style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
      >
        <g fontSize="11" fill="var(--mantine-color-dimmed)">
          {scale.map((value) => (
            <g key={value}>
              <path d={`M${area.left} ${y(value)}H${right}`} stroke="var(--mantine-color-default-border)" />
              <text x={area.left - 6} y={y(value) + 4} textAnchor="end">
                {formatNumber(value, digits, display.language)}
              </text>
            </g>
          ))}
          <text x={area.left} y={area.height - 4}>
            {t('change.was')}
          </text>
          <text x={right} y={area.height - 4} textAnchor="end">
            {t('change.now')}
          </text>
        </g>
        <path d={`M${x(n)} ${area.top}V${area.bottom}`} {...line} strokeWidth={1.5} strokeDasharray="2 4" />
        {level(of.before.shown, 0, n - 1, '5 4')}
        {level(of.after.shown, n + 1, all.length)}
        {all.map((value, i) => {
          const isBefore = i < n
          return (
            <circle
              key={i}
              cx={x(isBefore ? i : i + 1)}
              cy={y(value)}
              r={isBefore ? 3.5 : 4}
              fill={isBefore ? 'var(--mantine-color-body)' : 'var(--mantine-color-anchor)'}
              stroke="var(--mantine-color-anchor)"
              strokeWidth={isBefore ? 1.75 : 0}
            />
          )
        })}
      </svg>
      <Text component="figcaption" size="sm" c="dimmed">
        {words}
      </Text>
    </figure>
  )
}
