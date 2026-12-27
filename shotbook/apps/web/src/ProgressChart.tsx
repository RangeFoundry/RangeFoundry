/** The points per shot of sessions, one mark for each. */
import { Box, Group, Text } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { type Display, useText } from '@rangefoundry/range-ui'
import type { PastResult, Progress } from '@rangefoundry/session-stats'
import type { ReactElement, ReactNode } from 'react'

const height = 200
const area = { left: 40, top: 10, bottom: height - 24 }

type Mark = 'complete' | 'incomplete' | 'tooMany'

/** The mark of a session, by its shape: a dot also stands for one without a programme. */
function MarkShape({ mark = 'complete', x, y, r }: { mark: Mark | undefined; x: number; y: number; r: number }) {
  const colour = 'var(--mantine-color-anchor)'
  if (mark === 'tooMany') return <path d={`M${x} ${y - r * 1.3}l${r * 1.3} ${r * 2.2}h${-r * 2.6}z`} fill={colour} />
  if (mark === 'complete') return <circle cx={x} cy={y} r={r} fill={colour} />
  return (
    <circle
      cx={x}
      cy={y}
      r={r - 0.25}
      fill="var(--mantine-color-body)"
      stroke={colour}
      strokeWidth={Math.min(r / 2, 1.75)}
    />
  )
}

/** The values the scale names, lowest first: at least 1 point from end to end, so that chance looks small, and none above `most`. */
function scaleOf(values: readonly number[], most = Number.POSITIVE_INFINITY): number[] {
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const span = Math.max(high - low, 1)
  const step = [0.25, 0.5, 1].find((s) => span / s <= 5) ?? 2
  const middle = (low + high) / 2
  const top = Math.min(Math.ceil((middle + span / 2) / step), Math.ceil(most / step))
  const bottom = Math.max(Math.min(Math.floor((middle - span / 2) / step), Math.floor(top - span / step)), 0)
  return Array.from({ length: top - bottom + 1 }, (_, i) => (bottom + i) * step)
}

/** A sample of what the chart draws, and its words. */
function Key({ sample, children }: { sample: ReactNode; children: ReactNode }): ReactElement {
  return (
    <Group gap={6} wrap="nowrap">
      <svg width="20" height="12" viewBox="0 0 20 12" aria-hidden="true" style={{ flex: 'none' }}>
        {sample}
      </svg>
      <Text size="sm">{children}</Text>
    </Group>
  )
}

const line = { stroke: 'currentColor', strokeWidth: 2 }
const dashes = '5 4'

export interface ProgressChartProps {
  /** The results with points per shot, the oldest first. */
  points: readonly { result: PastResult; perShot: number }[]
  progress: Progress
  display: Display
  /** As wide as the paper. */
  onPaper?: boolean | undefined
}

/** The words for the marks and lines that are in the chart. */
function Legend(props: {
  points: ProgressChartProps['points']
  progress: Progress
  shown: (value: number) => string
}): ReactElement {
  const { points, shown } = props
  const { compared, mean } = props.progress
  const t = useText()
  const marks = (['complete', 'incomplete', 'tooMany'] as const).filter((m) => points.some((p) => p.result.state === m))
  return (
    <Group gap="md">
      {marks.map((mark) => (
        <Key key={mark} sample={<MarkShape mark={mark} x={10} y={6} r={4} />}>
          {t(`results.${mark}`)}
        </Key>
      ))}
      {compared && (
        <>
          <Key sample={<path d="M0 6H20" {...line} />}>
            {t('results.lastLine', { n: compared.n, mean: shown(compared.last) })}
          </Key>
          <Key sample={<path d="M0 6H20" {...line} strokeDasharray={dashes} />}>
            {t('results.beforeLine', { n: compared.n, mean: shown(compared.before) })}
          </Key>
        </>
      )}
      {mean !== undefined && (
        <Key sample={<path d="M0 6H20" {...line} />}>{t('results.averageLine', { mean: shown(mean) })}</Key>
      )}
    </Group>
  )
}

/** The chart, with the means that the statement over it names as lines. */
export function ProgressChart(props: ProgressChartProps): ReactElement {
  const { points, progress, display, onPaper = false } = props
  const width = onPaper ? 720 : 360
  const right = width - 8
  const t = useText()
  const { language } = display
  const { compared, mean } = progress
  const [first, last] = [points[0]?.result, points.at(-1)?.result]
  const most = Math.max(
    ...points.map(({ result: r }) => (r.max ?? Number.POSITIVE_INFINITY) / (r.best ?? r.programme ?? 1)),
  )
  const scale = scaleOf(
    points.map((p) => p.perShot),
    most,
  )
  const [low = 0, high = 1] = [scale[0], scale.at(-1)]
  const step = (right - area.left) / points.length
  const x = (i: number) => area.left + step * (i + 0.5)
  const y = (value: number) => area.bottom - ((value - low) / (high - low)) * (area.bottom - area.top)
  const r = Math.min(4, Math.max(step / 2, 1.5))
  const shown = (value: number) => formatNumber(value, 2, language)
  /** A mean, over the `n` points before the last `after`. */
  const level = (value: number, n: number, after: number, dash?: string) => {
    const from = Math.max(points.length - after - n, 0)
    return (
      <path
        d={`M${x(from) - step / 2} ${y(value)}H${x(points.length - after - 1) + step / 2}`}
        {...line}
        strokeDasharray={dash}
      />
    )
  }
  return (
    <Box maw={onPaper ? undefined : 480}>
      <Text size="sm" c="dimmed">
        {t('stat.pointsPerShot')}
      </Text>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={t('results.chart', { n: points.length })}
        style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
      >
        {scale.map((value) => (
          <g key={value} fontSize="11" fill="var(--mantine-color-dimmed)">
            <path d={`M${area.left} ${y(value)}H${right}`} stroke="var(--mantine-color-default-border)" />
            <text x={area.left - 6} y={y(value) + 4} textAnchor="end">
              {shown(value)}
            </text>
          </g>
        ))}
        {first && last && (
          <g fontSize="11" fill="var(--mantine-color-dimmed)">
            <text x={area.left} y={height - 6}>
              {dayText(first.session.date, language)}
            </text>
            <text x={right} y={height - 6} textAnchor="end">
              {dayText(last.session.date, language)}
            </text>
          </g>
        )}
        {compared && points.length > compared.n && level(compared.before, compared.n, compared.n, dashes)}
        {compared && level(compared.last, compared.n, 0)}
        {mean !== undefined && level(mean, points.length, 0)}
        {points.map(({ result, perShot }, i) => (
          <g key={result.session.id}>
            <title>{`${dayText(result.session.date, language)}: ${shown(perShot)}`}</title>
            <MarkShape mark={result.state} x={x(i)} y={y(perShot)} r={r} />
          </g>
        ))}
      </svg>
      <Legend points={points} progress={progress} shown={shown} />
    </Box>
  )
}
