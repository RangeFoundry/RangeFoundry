/** How much was shot over time: a bar for each day, month or year, and the one that is picked in words. */
import { Text } from '@mantine/core'
import { dayText, formatNumber, monthText, monthYearText } from '@rangefoundry/locale-format'
import { colon, useText, useWide } from '@rangefoundry/range-ui'
import type { BarStep, ShotBar } from '@rangefoundry/session-stats'
import { addEnglish, enProgress } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { ChartPicker, scaleOf, widths } from './ProgressChart.tsx'

addEnglish(enProgress)

const area = { left: 40, top: 10, bottom: 146, height: 166 }
const margin = 8

/** The words over the bars, and the room that the name of one takes under it. */
const steps = {
  day: { title: 'stats.byDay', room: 18 },
  month: { title: 'stats.byMonth', room: 14 },
  year: { title: 'stats.byYear', room: 34 },
} as const

export const barsTitle = (step: BarStep) => steps[step].title

/** The name of a bar in words, and as it stands under it. */
function namesOf(at: string, step: BarStep, language: string): [string, string] {
  if (step === 'day') return [dayText(at, language), `${Number(at.slice(8))}`]
  if (step === 'month')
    return [monthYearText(`${at}-01`, language), monthText(Number(at.slice(5)) - 1, language, 'narrow')]
  return [at, at]
}

/** The drawing of `bars`, `width` wide, with a ring around the one `at`. */
function Bars(props: { bars: readonly ShotBar[]; step: BarStep; at: number; width: number }): ReactElement {
  const { bars, step, at, width } = props
  const { language } = useText()
  const right = width - margin
  const column = (right - area.left) / bars.length
  const thick = Math.max(Math.min(column * 0.6, 28), 1)
  // whole shots alone
  const scale = scaleOf([0, ...bars.map((b) => b.shots)], Number.POSITIVE_INFINITY, 5)
  const high = scale.at(-1) ?? 1
  const x = (i: number) => area.left + column * (i + 0.5)
  const y = (shots: number) => area.bottom - (shots / high) * (area.bottom - area.top)
  // as many as have room; the last one always has its name
  const every = Math.ceil(steps[step].room / column)
  const top = y(bars[at]?.shots ?? 0)
  return (
    <svg
      viewBox={`0 0 ${width} ${area.height}`}
      width="100%"
      aria-hidden="true"
      style={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}
    >
      <g fontSize="11" fill="var(--mantine-color-dimmed)">
        {scale.map((shots) => (
          <g key={shots}>
            <path d={`M${area.left} ${y(shots)}H${right}`} stroke="var(--mantine-color-default-border)" />
            <text x={area.left - 6} y={y(shots) + 4} textAnchor="end">
              {formatNumber(shots, 0, language)}
            </text>
          </g>
        ))}
        {bars.map(
          (b, i) =>
            (bars.length - 1 - i) % every === 0 && (
              <text key={b.at} x={x(i)} y={area.height - 4} textAnchor="middle" {...(i === at && { fontWeight: 700 })}>
                {namesOf(b.at, step, language)[1]}
              </text>
            ),
        )}
      </g>
      {bars.map((b, i) => (
        <rect
          key={b.at}
          x={x(i) - thick / 2}
          y={y(b.shots)}
          width={thick}
          height={area.bottom - y(b.shots)}
          fill="var(--mantine-color-anchor)"
        />
      ))}
      <rect
        x={x(at) - thick / 2 - 3}
        y={top - 3}
        width={thick + 6}
        height={area.bottom - top + 6}
        rx={3}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
      />
    </svg>
  )
}

/** The `bars`, the oldest first, the last one picked at first; a tap or the arrows pick another. */
export function ShotsChart({ bars, step }: { bars: readonly ShotBar[]; step: BarStep }): ReactElement | null {
  const t = useText()
  const width = useWide() ? widths.wide : widths.phone
  const [picked, setPicked] = useState<string>()
  const found = bars.findIndex((b) => b.at === picked)
  const at = found < 0 ? bars.length - 1 : found
  const bar = bars[at]
  if (!bar) return null
  const [name] = namesOf(bar.at, step, t.language)
  const said = `${t('results.sessions', { n: bar.sessions })}, ${t('count.shots', { n: bar.shots })}`
  return (
    <>
      <ChartPicker
        count={bars.length}
        at={at}
        label={t(barsTitle(step))}
        text={`${name}: ${said}`}
        onPick={(i) => setPicked(bars[i]?.at)}
        from={area.left / width}
        to={(width - margin) / width}
      >
        <Bars {...{ bars, step, at, width }} />
      </ChartPicker>
      <Text>
        {name}
        {colon(t)}
        <b>{said}</b>
      </Text>
    </>
  )
}
