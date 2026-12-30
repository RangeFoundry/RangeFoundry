import { Checkbox, SegmentedControl, SimpleGrid, Stack, Text, UnstyledButton } from '@mantine/core'
import { formatQuantity } from '@rangefoundry/locale-format'
import { fewForEllipse, fromHits, type GroupStats } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useId } from 'react'
import { Fold } from './Fold.tsx'
import { aboutText, type Display, forSizes, shown, shownOffset, shownPair, unbroken } from './format.ts'
import { Cased, type OverlayKey, overlayLines } from './GroupOverlay.tsx'
import { HeatLegend } from './HeatLegend.tsx'
import { useText } from './text.ts'

export interface TargetOptionsProps {
  stats: GroupStats
  display: Display
  /** What is on. */
  show: readonly OverlayKey[]
  onToggle: (key: OverlayKey) => void
  /** The shots have a ring score. */
  scored?: boolean
  /** The target is a sheet of several bulls, on which the lines show for one bull at a time. */
  sheet?: boolean
  /** The photo is the background, on which the heat map looks different. */
  onPhoto?: boolean
}

/** How the line of `of` looks on the target. */
const Sample = ({ of }: { of: keyof typeof overlayLines }): ReactElement => (
  <svg width="26" height="10" viewBox="0 0 26 10" aria-hidden="true" style={{ flex: 'none' }}>
    <Cased of={of}>{(line) => <path d="M2 5H24" {...line} />}</Cased>
  </svg>
)

const lines: Partial<Record<OverlayKey, { colour: string }>> = overlayLines
const colourOf = (key: OverlayKey) => lines[key]?.colour ?? 'var(--mantine-primary-color-filled)'

/** The size of the ellipse of 1 SD: along the group and across it, however it lies, so no width and height. */
export function ellipseText(g: GroupStats, display: Display, t: Translate): string | undefined {
  const d = forSizes(display, g.measured)
  const e = g.shape?.ellipse
  return (
    e &&
    aboutText(
      t('overlay.axes', {
        long: formatQuantity('length', d.units, e.semiMajor, d.language),
        short: shown('length', d, e.semiMinor),
      }),
      g.estimated,
    )
  )
}

/** The values that have a line, in the units of the user. */
function valuesOf(g: GroupStats, display: Display, t: Translate) {
  const d = forSizes(display, g.measured)
  const length = (size: { length: number } | undefined) => (size ? shown('length', d, size.length) : '–')
  const pair = (a: number | undefined, b: number | undefined) =>
    a === undefined || b === undefined ? '–' : shownPair('length', d, a, b)
  const { dx, dy } = g.aimOffset ?? {}
  return [
    ['extremeSpread', t('stat.extremeSpread'), aboutText(length(g.extremeSpread), g.extremeSpread && g.estimated)],
    [
      'offset',
      t('stat.offset'),
      dx && dy ? aboutText(shownOffset('length', d, { x: dx.length, y: dy.length }, t), g.estimated) : '–',
    ],
    ['cep', t('stat.cep'), aboutText(length(g.cep), g.cep && g.estimated)],
    ['meanRadius', t('stat.meanRadius'), aboutText(length(g.meanRadius), g.meanRadius && g.estimated)],
    ['size', t('stat.size'), aboutText(pair(g.width?.length, g.height?.length), g.width && g.estimated)],
    ['sd1', t('overlay.sd', { n: 1 }), ellipseText(g, display, t) ?? '–'],
  ] as const
}

/** What the lines that are on mean, and how far to trust them. */
function Meaning({
  stats: g,
  show,
  sheet,
  onPhoto,
}: Pick<TargetOptionsProps, 'stats' | 'show' | 'sheet' | 'onPhoto'>): ReactElement {
  const t = useText()
  const has = (...keys: OverlayKey[]) => keys.some((key) => show.includes(key))
  const isRough = has('sd1', 'sd2', 'sd3', 'density') && g.shotCount > 0 && g.shotCount < fewForEllipse
  return (
    <Text component="div" size="sm" aria-live="polite">
      {has('sd1', 'sd2', 'sd3') && <div>{t('overlay.sdMeaning')}</div>}
      {has('density') && <HeatLegend n={g.shotCount} onPhoto={onPhoto} />}
      {isRough && <b>{t('overlay.few', { n: fewForEllipse })}</b>}
      {sheet && show.some((key) => !['numbers', 'values', 'aim'].includes(key)) && <div>{t('overlay.onBull')}</div>}
    </Text>
  )
}

interface OptionProps {
  isOn: boolean
  onToggle: () => void
  /** Of its line, where it has one. */
  colour?: string
  /** Without a frame. */
  small?: boolean
  children: ReactNode
}

/** A tap switches it on or off. */
export const OptionButton = ({
  isOn,
  onToggle,
  colour = colourOf('numbers'),
  small,
  children,
}: OptionProps): ReactElement => (
  <UnstyledButton
    role="checkbox"
    aria-checked={isOn}
    data-on={isOn || undefined}
    data-small={small || undefined}
    className="target-option"
    style={{ '--line': colour }}
    onClick={onToggle}
  >
    <Checkbox.Indicator checked={isOn} color={colour} style={{ flex: 'none' }} />
    {small ? (
      <Text component="span" size="sm" fw={600}>
        {children}
      </Text>
    ) : (
      children
    )}
  </UnstyledButton>
)

/** The lines that few look at. */
const moreLines = ['size', 'sd1', 'sd2', 'sd3'] as const

/** The values of a group; a tap on one draws it on the target or takes it away. */
export function TargetOptions(props: TargetOptionsProps): ReactElement {
  const { stats, show, onToggle, scored = false, sheet = false, onPhoto = false } = props
  const t = useText()
  const label = useId()
  const option = (key: OverlayKey) => ({
    isOn: show.includes(key),
    onToggle: () => onToggle(key),
    colour: colourOf(key),
  })
  const row = (options: readonly (readonly [OverlayKey, string])[]) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 4 }}>
      {options.map(([key, name]) => (
        <OptionButton key={key} {...option(key)} small>
          {name}
        </OptionButton>
      ))}
    </div>
  )
  const values = valuesOf(stats, props.display, t)
  const tiles = (keys: readonly OverlayKey[]) => (
    <SimpleGrid cols={2} spacing={6} verticalSpacing={6}>
      {values
        .filter(([key]) => keys.includes(key))
        .map(([key, name, value]) => (
          <OptionButton key={key} {...option(key)}>
            <span style={{ minWidth: 0, flex: 1 }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                <Text component="span" size="xs" c="dimmed" lh={1.25}>
                  {name}
                </Text>
                <Sample of={key} />
              </span>
              <Text component="span" display="block" fw={700} size="sm" lh={1.25} data-stat-value>
                {unbroken(value)}
              </Text>
            </span>
          </OptionButton>
        ))}
    </SimpleGrid>
  )
  const atHoles = (['values', 'numbers'] as const).find((key) => show.includes(key))
  return (
    <Stack gap={6} role="group" aria-label={t('overlay.title')}>
      <Text id={label} size="sm" c="dimmed">
        {t('overlay.atHoles')}
      </Text>
      <SegmentedControl
        fullWidth
        aria-labelledby={label}
        value={atHoles ?? 'none'}
        onChange={(next) => {
          // one of them takes the place of the other; a second tap on it takes it away
          if (next === 'numbers' || next === 'values') onToggle(next)
          else if (atHoles) onToggle(atHoles)
        }}
        data={[
          { value: 'none', label: t('overlay.none') },
          { value: 'numbers', label: t('overlay.numbers') },
          ...(scored ? [{ value: 'values', label: t('overlay.values') }] : []),
        ]}
      />
      {row([
        ['aim', t('target.aim')],
        ['density', t(stats.shotCount < fromHits ? 'overlay.density' : 'heat.title')],
      ])}
      {tiles(['extremeSpread', 'offset', 'cep', 'meanRadius'])}
      <Fold head={<Text fw={700}>{t('overlay.moreLines')}</Text>} startsOpen={moreLines.some((k) => show.includes(k))}>
        {tiles(['size', 'sd1'])}
        {row([
          ['sd2', t('overlay.sd', { n: 2 })],
          ['sd3', t('overlay.sd', { n: 3 })],
        ])}
      </Fold>
      <Meaning {...{ stats, show, sheet, onPhoto }} />
    </Stack>
  )
}
