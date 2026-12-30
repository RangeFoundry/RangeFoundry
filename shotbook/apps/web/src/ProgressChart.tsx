/** The points of sessions, one mark for each: of the whole programme where all share one, else per shot. */
import { Box, Group, Text } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { aboutText, type Display, outOf, scoreText, soFar, stateText, useText, useWide } from '@rangefoundry/range-ui'
import type { PastResult, Progress } from '@rangefoundry/session-stats'
import { type ComponentProps, type MouseEvent, type ReactElement, type ReactNode, useState } from 'react'
import { AnchorLink } from './ui.tsx'

export const height = 200
/** Over the scale it stays empty, for the marks of what was changed. */
export const area = { left: 40, top: 22, bottom: height - 24 }
/** Up to so many points have their value beside them: more would run into each other. */
const mostNamed = 8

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

/** The values the scale names, lowest first: at least 1 point per shot from end to end, `least`, so that chance looks small, and none above `most`. */
export function scaleOf(values: readonly number[], most: number, least: number): number[] {
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const span = Math.max(high - low, least)
  const step =
    [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(
      (s) => span / s <= 5,
    ) ?? 10_000
  const middle = (low + high) / 2
  const top = Math.min(Math.ceil((middle + span / 2) / step), Math.ceil(most / step))
  const bottom = Math.max(Math.min(Math.floor((middle - span / 2) / step), Math.floor(top - span / step)), 0)
  return Array.from({ length: top - bottom + 1 }, (_, i) => (bottom + i) * step)
}

/** Gives a value per shot as the chart has it: the points of a whole session, about so many with an estimated place, or as it is. */
export const chartText =
  ({ whole, inTenths }: Progress, d: Display) =>
  (perShot: number, estimated = false): string =>
    whole
      ? aboutText(scoreText(perShot * whole.shots, d, inTenths), inTenths && estimated)
      : formatNumber(perShot, 2, d.language)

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
  /** With a filter there is no word on whether the last results differ from those before, so these have no line. */
  isNarrowed: boolean
  /** As wide as the paper. */
  onPaper?: boolean | undefined
}

/** The words for the marks and lines that are in the chart. */
function Legend(props: {
  points: ProgressChartProps['points']
  progress: Progress
  isNarrowed: boolean
  shown: ReturnType<typeof chartText>
}): ReactElement {
  const { points, isNarrowed, shown } = props
  const { compared, mean, whole } = props.progress
  const { last = false, before = false } = whole?.estimated ?? {}
  const t = useText()
  const marks = (['complete', 'incomplete', 'tooMany'] as const).filter((m) => points.some((p) => p.result.state === m))
  // one kind of mark alone needs no word
  const isPlain = marks.length === 1 && marks[0] === 'complete'
  return (
    <Group gap="md">
      {(isPlain ? [] : marks).map((mark) => (
        <Key key={mark} sample={<MarkShape mark={mark} x={10} y={6} r={4} />}>
          {t(`results.${mark}`)}
        </Key>
      ))}
      {compared && (
        <>
          <Key sample={<path d="M0 6H20" {...line} />}>
            {t('results.lastLine', { n: compared.n, mean: shown(compared.last, last) })}
          </Key>
          {!isNarrowed && (
            <Key sample={<path d="M0 6H20" {...line} strokeDasharray={dashes} />}>
              {t('results.beforeLine', { n: compared.n, mean: shown(compared.before, before) })}
            </Key>
          )}
        </>
      )}
      {mean !== undefined && (
        <Key sample={<path d="M0 6H20" {...line} />}>{t('results.averageLine', { mean: shown(mean, last) })}</Key>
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

/** Around a chart of `count` points: a click or a tap picks the nearest one, and a slider that is not seen has the keys and a screen reader, which reads `text` for the one `at`. The points lie between the parts `from` and `to` of its width. */
export function ChartPicker(props: {
  count: number
  at: number
  label: string
  text: string | undefined
  onPick: (at: number) => void
  from: number
  to: number
  children: ReactNode
}): ReactElement {
  const { count, at, label, text, onPick, from, to } = props
  const pickNearest = (e: MouseEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect()
    const i = Math.floor((((e.clientX - left) / width - from) / (to - from)) * count)
    onPick(Math.min(Math.max(i, 0), count - 1))
    // the arrows go on from here
    e.currentTarget.querySelector('input')?.focus({ preventScroll: true })
  }
  return (
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the slider in it has the keys; on the slider a finger would pick by its own scale, and while it scrolls the page
    <div className="chart" onClick={pickNearest}>
      <input
        type="range"
        aria-label={label}
        aria-valuetext={text}
        min={0}
        max={count - 1}
        value={at}
        onChange={(e) => onPick(Number(e.currentTarget.value))}
      />
      {props.children}
    </div>
  )
}

/** The picker of the sessions in the chart. */
function PointPicker(
  props: { points: readonly Point[]; display: Display } & Omit<
    ComponentProps<typeof ChartPicker>,
    'count' | 'label' | 'text'
  >,
): ReactElement {
  const { points, display, ...rest } = props
  const t = useText()
  const result = points[rest.at]?.result
  const score = result && [outOf(result, display, t), soFar(result, t)].filter(Boolean).join(' · ')
  return (
    <ChartPicker
      {...rest}
      count={points.length}
      label={t('results.pick')}
      text={result && `${dayText(result.session.date, display.language)}: ${score}`}
    />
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

/** Its words stay as large as the others. */
export const widths = { paper: 720, wide: 560, phone: 360 }

/** The lines of the scale for `points`, each worth `unit` of its points per shot, up to the most one of them can have. */
function scaleFor(points: readonly Point[], unit: number): readonly number[] {
  const most = Math.max(
    ...points.map(({ result: r }) => (r.max ?? Number.POSITIVE_INFINITY) / (r.best ?? r.programme ?? 1)),
  )
  return scaleOf(
    points.map((p) => p.perShot * unit),
    most * unit,
    unit,
  )
}

/** The means as lines: of the last sessions and of those before, or of all `count`. */
function Means(props: {
  progress: Progress
  isNarrowed: boolean
  count: number
  step: number
  x: (i: number) => number
  y: (value: number) => number
}): ReactElement {
  const { progress, isNarrowed, count, step, x, y } = props
  const { compared, mean } = progress
  /** Over the `n` points before the last `after`. */
  const level = (value: number, n: number, after: number, dash?: string) => {
    const from = Math.max(count - after - n, 0)
    return (
      <path
        d={`M${x(from) - step / 2} ${y(value)}H${x(count - after - 1) + step / 2}`}
        {...line}
        strokeDasharray={dash}
      />
    )
  }
  return (
    <>
      {compared && !isNarrowed && count > compared.n && level(compared.before, compared.n, compared.n, dashes)}
      {compared && level(compared.last, compared.n, 0)}
      {mean !== undefined && level(mean, count, 0)}
    </>
  )
}

/** The value of each session at its point, while there is room for them. */
function Values(props: {
  points: readonly Point[]
  mean: number | undefined
  x: (i: number) => number
  y: (value: number) => number
  shown: ReturnType<typeof chartText>
}): ReactElement | null {
  const { points, mean = 0, x, y, shown } = props
  if (points.length > mostNamed) return null
  return (
    <g fontSize="11" fontWeight="700" fill="currentColor" textAnchor="middle">
      {points.map(({ result, perShot }, i) => {
        // away from the line of the mean, but clear of the days
        const isBelow = perShot < mean && y(perShot) < area.bottom - 24
        return (
          <text key={result.session.id} x={x(i)} y={y(perShot) + (isBelow ? 21 : -12)}>
            {shown(perShot, result.estimated)}
          </text>
        )
      })}
    </g>
  )
}

/** The chart, with the means that the statement over it names as lines; a tap or the arrows pick a point. */
export function ProgressChart(props: ProgressChartProps): ReactElement {
  const { points, progress, display, isNarrowed, onPaper = false } = props
  const t = useText()
  const [at, pick] = usePicked(points)
  const picked = onPaper ? undefined : points[at]
  const screen = useWide() ? widths.wide : widths.phone
  const width = onPaper ? widths.paper : screen
  const right = width - 8
  const { language } = display
  const { mean, whole } = progress
  // from points per shot to those of the chart
  const unit = whole?.shots ?? 1
  const scale = scaleFor(points, unit)
  const [low = 0, high = 1] = [scale[0], scale.at(-1)]
  const step = (right - area.left) / points.length
  const x = (i: number) => area.left + step * (i + 0.5)
  const y = (value: number) => area.bottom - ((value * unit - low) / (high - low)) * (area.bottom - area.top)
  const r = Math.min(4, Math.max(step / 2, 1.5))
  const shown = chartText(progress, display)
  const chart = (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      role="img"
      aria-label={t(whole ? 'results.chartRings' : 'results.chart', { n: points.length })}
      style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
    >
      <Axes
        {...{ points, scale, right, language }}
        y={(value) => y(value / unit)}
        shown={(value) => formatNumber(value, whole ? 0 : 2, language)}
      />
      <Means {...{ progress, isNarrowed, step, x, y }} count={points.length} />
      {picked && (
        <circle cx={x(at)} cy={y(picked.perShot)} r={r + 4} fill="none" stroke="currentColor" strokeWidth={2} />
      )}
      {points.map(({ result, perShot }, i) => (
        <MarkShape key={result.session.id} mark={result.state} x={x(i)} y={y(perShot)} r={r} />
      ))}
      {whole && <Values {...{ points, mean, x, y, shown }} />}
    </svg>
  )
  return (
    <Box>
      <Text size="sm" c="dimmed">
        {t(whole ? 'stat.score' : 'stat.pointsPerShot')}
      </Text>
      {picked ? (
        <PointPicker {...{ points, at, display }} onPick={pick} from={area.left / width} to={right / width}>
          {chart}
        </PointPicker>
      ) : (
        chart
      )}
      {picked && <PickedPoint of={picked} display={display} />}
      <Legend {...{ points, progress, isNarrowed, shown }} />
    </Box>
  )
}
