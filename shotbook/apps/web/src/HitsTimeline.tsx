/** The hits step by step in time: the CEP of each step as a chart, which picks the one that the target over it shows, and its values in words. */
import { ActionIcon, Text } from '@mantine/core'
import { useReducedMotion, useWindowEvent } from '@mantine/hooks'
import { daysText, formatNumber, formatQuantity, localeOf, monthText, monthYearText } from '@rangefoundry/locale-format'
import { aboutText, forSizes, shown, shownOffset, unbroken, useText, useWide } from '@rangefoundry/range-ui'
import type { HitPosition, HitStep } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useState } from 'react'
import { area, ChartPicker, height, scaleOf, widths } from './ProgressChart.tsx'
import { useSettings } from './settings.tsx'
import { Icon } from './ui.tsx'

type Steps = NonNullable<HitPosition['steps']>

/** ms */
const playedFor = 1200

const monthOf = (day: string) => Number(day.slice(5, 7)) - 1

/** What a step covers: "January and February 2026". */
function stepName({ first, last, joined }: HitStep, by: Steps['by'], t: Translate): string {
  const { language } = t
  if (by === 'week') return daysText(first, last, language)
  const isYear = by === 'year'
  const to = isYear ? last.slice(0, 4) : monthYearText(last, language)
  const isOneYear = first.slice(0, 4) === last.slice(0, 4)
  if (isYear ? isOneYear : first.slice(0, 7) === last.slice(0, 7)) return to
  const inFull = isYear ? first.slice(0, 4) : monthYearText(first, language)
  const from = isOneYear ? monthText(monthOf(first), language) : inFull
  return t(joined === 2 && by !== 'quarter' ? 'timeline.two' : 'timeline.more', { from, to })
}

/** The same under the chart: "J–F", or the first day of a week, "5 Oct". */
function shortName({ first, last }: HitStep, by: Steps['by'], language: string): string {
  if (by === 'week')
    return new Date(first).toLocaleDateString(localeOf(language), { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const [from, to] = [first, last].map((day) =>
    by === 'year' ? day.slice(0, 4) : monthText(monthOf(day), language, 'narrow'),
  )
  return first.slice(0, 7) === last.slice(0, 7) || (by === 'year' && from === to) ? `${to}` : `${from}–${to}`
}

/** What is said of each step. */
function useWords({ by, all }: Steps) {
  const t = useText()
  const d = forSizes(useSettings().display, true)
  const plain = (si: number) => formatQuantity('length', d.units, si, d.language)
  return all.map((step) => {
    const { shape, cep, cepInterval, estimated, shotCount } = step.stats
    const words = {
      step: stepName(step, by, t),
      shots: t('count.shots', { n: shotCount }),
      cep: aboutText(shown('length', d, cep?.length ?? 0), estimated),
    }
    const place = aboutText(shownOffset('length', d, shape?.centre ?? { x: 0, y: 0 }, t), estimated)
    const [low, high] = [plain(cepInterval?.lower.length ?? 0), plain(cepInterval?.upper.length ?? 0)]
    return { ...words, sentence: unbroken(t('timeline.says', { ...words, place, low, high })) }
  })
}

const violet = 'light-dark(#5f3dc4, #b197fc)'

/** The CEP of each step from 0 on, and how exactly it is known; the one `at` stands out. */
function Ceps({ steps: { by, all }, at, width }: { steps: Steps; at: number; width: number }): ReactElement {
  const { display } = useSettings()
  const { language, units } = display
  const inUnit = (si = 0) => units.length.fromSi(si)
  const right = width - 8
  const column = (right - area.left) / all.length
  const scale = scaleOf([0, ...all.map((s) => inUnit(s.stats.cepInterval?.upper.length))], Number.POSITIVE_INFINITY, 0)
  const top = scale.at(-1) || 1
  const digits = scale.every(Number.isInteger) ? 0 : 2
  const x = (i: number) => area.left + column * (i + 0.5)
  const y = (value: number) => area.bottom - (value / top) * (area.bottom - area.top)
  const names = all.map((s) => shortName(s, by, language))
  // as many as have room; the last one always has its name
  const every = Math.ceil((Math.max(...names.map((name) => name.length)) * 7 + 2) / column)
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      aria-hidden="true"
      style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
    >
      <rect
        x={x(at) - column / 2}
        y={area.top}
        width={column}
        height={height - area.top}
        rx={4}
        fill="var(--mantine-color-blue-light)"
      />
      <g fontSize="11" fill="var(--mantine-color-dimmed)">
        {scale.map((value) => (
          <g key={value}>
            <path d={`M${area.left} ${y(value)}H${right}`} stroke="var(--mantine-color-default-border)" />
            <text x={area.left - 6} y={y(value) + 4} textAnchor="end">
              {formatNumber(value, digits, language)}
            </text>
          </g>
        ))}
        {names.map(
          (name, i) =>
            (all.length - 1 - i) % every === 0 && (
              <text
                key={all[i]?.first}
                x={x(i)}
                y={height - 6}
                textAnchor="middle"
                {...(i === at && { fontWeight: 700, fill: 'currentColor' })}
              >
                {name}
              </text>
            ),
        )}
      </g>
      {all.map(({ first, stats: { cep, cepInterval } }, i) => (
        <g key={first}>
          <path
            d={`M${x(i)} ${y(inUnit(cepInterval?.lower.length))}V${y(inUnit(cepInterval?.upper.length))}`}
            stroke="var(--mantine-color-dimmed)"
            strokeWidth={2}
          />
          <circle
            cx={x(i)}
            cy={y(inUnit(cep?.length))}
            r={i === at ? 5.5 : 4}
            fill={i === at ? violet : 'var(--mantine-color-anchor)'}
          />
        </g>
      ))}
    </svg>
  )
}

/** Goes from step to step until the last one, a tap, a key or another page. */
function usePlay(count: number, at: number, onPick: (at: number) => void) {
  const [isPlaying, setPlaying] = useState(false)
  const isStill = useReducedMotion(false, { getInitialValueInEffect: false })
  // switched on meanwhile, it takes the button away
  if (isStill && isPlaying) setPlaying(false)
  useEffect(() => {
    const next = () => {
      onPick(at + 1)
      if (at + 2 >= count) setPlaying(false)
    }
    const timer = isPlaying ? setTimeout(next, playedFor) : undefined
    return () => clearTimeout(timer)
  }, [isPlaying, count, at, onPick])
  const stop = (e: Event) => {
    // the button does it itself, and would start again
    const isOnButton = e.target instanceof Element && e.target.closest('.play') !== null
    if (!(isOnButton && (!(e instanceof KeyboardEvent) || e.key === 'Enter' || e.key === ' '))) setPlaying(false)
  }
  useWindowEvent('pointerdown', stop)
  useWindowEvent('keydown', stop)
  useWindowEvent('visibilitychange', stop)
  const toggle = () => {
    if (!isPlaying && at === count - 1) onPick(0)
    setPlaying(!isPlaying)
  }
  // a screen reader moves the slider without a key
  const pick = (next: number) => {
    setPlaying(false)
    onPick(next)
  }
  return { isPlaying, isStill, toggle, pick }
}

/** Under the target: the step `at` in words, the button that plays them all, and the chart. */
export function HitsTimeline(props: {
  steps: Steps
  at: number
  /** The same function each time, or playing starts to wait anew. */
  onPick: (at: number) => void
  /** Without it some hits are of a load ladder or an ammunition test, which no step has. */
  isAll: boolean
}): ReactElement {
  const { steps, at, onPick, isAll } = props
  const t = useText()
  const { units } = useSettings().display
  const words = useWords(steps)
  const { isPlaying, isStill, toggle, pick } = usePlay(steps.all.length, at, onPick)
  const width = useWide() ? widths.wide : widths.phone
  return (
    <>
      <div className="step-line">
        {!isStill && (
          <ActionIcon
            className="play"
            variant="default"
            size={44}
            aria-label={t(isPlaying ? 'timeline.pause' : 'timeline.play')}
            onClick={toggle}
          >
            <Icon d={isPlaying ? 'M8 5v14M16 5v14' : 'M8 5l11 7-11 7z'} />
          </ActionIcon>
        )}
        <div className="step-words">
          <Text size="sm" aria-live={isPlaying ? 'off' : 'polite'}>
            {words[at]?.sentence}
          </Text>
          {/* the room of the longest, or the chart would move */}
          {words.map(({ step, sentence }) => (
            <Text key={step} size="sm" aria-hidden="true" style={{ visibility: 'hidden' }}>
              {sentence}
            </Text>
          ))}
        </div>
      </div>
      <ChartPicker
        count={steps.all.length}
        at={at}
        label={t('timeline.pick')}
        text={words[at]?.sentence}
        onPick={pick}
        from={area.left / width}
        to={(width - 8) / width}
      >
        <Ceps {...{ steps, at, width }} />
      </ChartPicker>
      <Text size="sm" c="dimmed" mt={4}>
        {t('timeline.note', { unit: units.length.symbol })} {!isAll && t('stats.noTests')}
      </Text>
    </>
  )
}

/** All steps beside each other, for paper: each on its `target`. */
export function StepTargets(props: {
  steps: Steps
  /** As for `HitsTimeline`. */
  isAll: boolean
  target: (step: HitStep, label: string) => ReactNode
}): ReactElement {
  const { steps, isAll, target } = props
  const t = useText()
  return (
    <div className="step-targets paper-only">
      {useWords(steps).map(({ step, shots, cep }, i) => (
        <Text key={step} component="div" size="xs">
          {steps.all[i] && target(steps.all[i], step)}
          <b>{step}</b>
          <br />
          {shots}
          <br />
          {t('stat.cep')} {unbroken(cep)}
        </Text>
      ))}
      {!isAll && (
        <Text size="xs" style={{ gridColumn: '1 / -1' }}>
          {t('stats.noTests')}
        </Text>
      )}
    </div>
  )
}
