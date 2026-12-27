/** The points per shot of sessions, one mark for each. */
import { Box, Group, Text } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { type Display, outOf, soFar, stateText, useText } from '@rangefoundry/range-ui'
import type { PastResult, Progress } from '@rangefoundry/session-stats'
import { type MouseEvent, type ReactElement, type ReactNode, useState } from 'react'
import { AnchorLink } from './ui.tsx'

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

interface Point {
  result: PastResult
  perShot: number
}

export interface ProgressChartProps {
  /** The results with points per shot, the oldest first. */
  points: readonly Point[]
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

/** The index of the point that is picked, the last one until another is, and the way to pick one. */
function usePicked(points: ProgressChartProps['points']) {
  const [id, setId] = useState<string>()
  const found = points.findIndex((p) => p.result.session.id === id)
  const at = found < 0 ? points.length - 1 : found
  return [at, (i: number) => setId(points[i]?.result.session.id)] as const
}

/** Under the chart: the day, the result and the points per shot of the point that is picked, with the way to its session. */
function PickedPoint({ of: { result, perShot }, display }: { of: Point; display: Display }): ReactElement {
  const t = useText()
  const state = result.state === 'complete' ? undefined : stateText(result, t)
  return (
    <Text className="link-line">
      <AnchorLink to="/sessions/$sessionId" params={{ sessionId: result.session.id }}>
        {dayText(result.session.date, display.language)}
      </AnchorLink>
      : <b>{outOf(result, display, t)}</b>
      {[`${t('stat.pointsPerShot')} ${formatNumber(perShot, 2, display.language)}`, state]
        .filter(Boolean)
        .map((text) => ` · ${text}`)
        .join('')}
    </Text>
  )
}

/** Around the chart: a click or a tap picks the nearest point, and a slider that is not seen has the keys and a screen reader. The points lie between the parts `from` and `to` of its width. */
function Picker(props: {
  points: readonly Point[]
  at: number
  display: Display
  onPick: (at: number) => void
  from: number
  to: number
  children: ReactNode
}): ReactElement {
  const { points, at, display, onPick, from, to } = props
  const t = useText()
  const result = points[at]?.result
  const score = result && [outOf(result, display, t), soFar(result, t)].filter(Boolean).join(' · ')
  const pickNearest = (e: MouseEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((((e.clientX - left) / width - from) / (to - from)) * points.length)
    onPick(Math.min(Math.max(i, 0), points.length - 1))
    // the arrows go on from here
    e.currentTarget.querySelector('input')?.focus({ preventScroll: true })
  }
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the slider in it has the keys; on the slider a finger would pick by its own scale, and while it scrolls the page
    <div className="chart" onClick={pickNearest}>
      <input
        type="range"
        aria-label={t('results.pick')}
        aria-valuetext={result && `${dayText(result.session.date, display.language)}: ${score}`}
        min={0}
        max={points.length - 1}
        value={at}
        onChange={(e) => onPick(Number(e.currentTarget.value))}
      />
      {props.children}
    </div>
  )
}

/** The lines of the scale with their values, and the first and the last day. */
function Axes(props: {
  points: readonly Point[]
  scale: readonly number[]
  right: number
  y: (value: number) => number
  shown: (value: number) => string
  language: string
}): ReactElement {
  const { points, scale, right, y, shown, language } = props
  const [first, last] = [points[0]?.result, points.at(-1)?.result]
  return (
    <g fontSize="11" fill="var(--mantine-color-dimmed)">
      {scale.map((value) => (
        <g key={value}>
          <path d={`M${area.left} ${y(value)}H${right}`} stroke="var(--mantine-color-default-border)" />
          <text x={area.left - 6} y={y(value) + 4} textAnchor="end">
            {shown(value)}
          </text>
        </g>
      ))}
      {first && last && (
        <>
          <text x={area.left} y={height - 6}>
            {dayText(first.session.date, language)}
          </text>
          <text x={right} y={height - 6} textAnchor="end">
            {dayText(last.session.date, language)}
          </text>
        </>
      )}
    </g>
  )
}

/** The chart, with the means that the statement over it names as lines; a tap or the arrows pick a point. */
export function ProgressChart(props: ProgressChartProps): ReactElement {
  const { points, progress, display, onPaper = false } = props
  const [at, pick] = usePicked(points)
  const picked = onPaper ? undefined : points[at]
  const width = onPaper ? 720 : 360
  const right = width - 8
  const t = useText()
  const { language } = display
  const { compared, mean } = progress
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
  const chart = (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={t('results.chart', { n: points.length })}
      style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
    >
      <Axes {...{ points, scale, right, y, shown, language }} />
      {compared && points.length > compared.n && level(compared.before, compared.n, compared.n, dashes)}
      {compared && level(compared.last, compared.n, 0)}
      {mean !== undefined && level(mean, points.length, 0)}
      {picked && (
        <circle cx={x(at)} cy={y(picked.perShot)} r={r + 4} fill="none" stroke="currentColor" strokeWidth={2} />
      )}
      {points.map(({ result, perShot }, i) => (
        <MarkShape key={result.session.id} mark={result.state} x={x(i)} y={y(perShot)} r={r} />
      ))}
    </svg>
  )
  return (
    <Box maw={onPaper ? undefined : 480}>
      <Text size="sm" c="dimmed">
        {t('stat.pointsPerShot')}
      </Text>
      {picked ? (
        <Picker {...{ points, at, display }} onPick={pick} from={area.left / width} to={right / width}>
          {chart}
        </Picker>
      ) : (
        chart
      )}
      {picked && <PickedPoint of={picked} display={display} />}
      <Legend points={points} progress={progress} shown={shown} />
    </Box>
  )
}
