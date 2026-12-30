import { ActionIcon, Box, Group, Text } from '@mantine/core'
import { formatNumber } from '@rangefoundry/locale-format'
import type { Setup } from '@rangefoundry/session-model'
import {
  countedShots,
  type GroupScoreResult,
  type GroupStats as GroupStatistics,
  readsLow,
  type ScoreIssue,
  type Size,
  scoreTotal,
  type VelocityPart,
} from '@rangefoundry/session-stats'
import type { TextKey, Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement, ReactNode } from 'react'
import {
  aboutText,
  type Display,
  forSizes,
  isX,
  scoreTexts,
  shown,
  shownOffset,
  shownPair,
  shownTo,
  unbroken,
} from './format.ts'
import type { GroupStatKey, VelocityStatKey } from './stat-keys.ts'
import { useText } from './text.ts'

/** Which values to show, and the pins that choose them for a strip. */
export interface PinProps<K extends string> {
  /**
   * Only these values, without second lines and without a container of their own, so a strip can lay out the
   * cells of both components in one row. All values, in a grid, when absent.
   */
  show?: readonly K[]
  /** Values pinned to the strip; with `onPin`, each value gets a 44 px pin toggle. */
  pinned?: readonly K[]
  onPin?: (key: K) => void
}

interface CellData<K extends string> {
  key: K
  label: string
  value: ReactNode
  /** Small on a line below the value, also in the strip. */
  below?: string | undefined
  sub?: ReactNode
  /** Its text takes a whole row of the grid, and may wrap. */
  wide?: boolean
}

const pinIcon = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M7 4h10M9 4v8M15 4v8M5 13h14M12 13v8" />
  </svg>
)

/** A text with its units kept beside their numbers. */
const lined = (text: ReactNode) => (typeof text === 'string' ? unbroken(text) : text)

/** One value: a small label, the value, and a second line; a pin toggle when pins are on. */
function Cell<K extends string>({ cell, pins }: { cell: CellData<K>; pins: PinProps<K> }): ReactElement {
  const t = useText()
  const on = pins.pinned?.includes(cell.key) ?? false
  return (
    <Group
      data-stat={cell.key}
      gap={4}
      wrap="nowrap"
      align="start"
      {...(!pins.show && { miw: 0 })}
      {...(cell.wide && { style: { gridColumn: '1 / -1' } })}
    >
      {pins.onPin && !pins.show && (
        <ActionIcon
          variant={on ? 'light' : 'subtle'}
          color={on ? 'blue' : 'gray'}
          aria-pressed={on}
          aria-label={t('stat.pin', { value: cell.label })}
          onClick={() => pins.onPin?.(cell.key)}
        >
          {pinIcon}
        </ActionIcon>
      )}
      <Box {...(!pins.show && { miw: 0 })} style={{ flex: 1 }}>
        <Text size="xs" c="dimmed" lh={1.25}>
          {cell.label}
        </Text>
        <Text
          data-stat-value
          fw={700}
          size={pins.show ? 'md' : 'lg'}
          lh={1.2}
          style={{
            fontVariantNumeric: 'tabular-nums',
            ...(!cell.wide && { whiteSpace: 'nowrap' }),
          }}
        >
          {lined(cell.value)}
        </Text>
        {cell.below && (
          <>
            {' '}
            <Text size="xs" c="dimmed" lh={1.25}>
              {cell.below}
            </Text>
          </>
        )}
        {!pins.show && cell.sub && (
          <Text data-stat-value size="xs" c="dimmed" style={{ overflowWrap: 'anywhere', hyphens: 'auto' }}>
            {lined(cell.sub)}
          </Text>
        )}
      </Box>
    </Group>
  )
}

/** The cells: all in a grid, or only the shown ones with no container. */
function Cells<K extends string>({ cells, pins }: { cells: CellData<K>[]; pins: PinProps<K> }): ReactElement {
  const { show } = pins
  if (show)
    return (
      <>
        {cells
          .filter((c) => show.includes(c.key))
          // the result first, how many shots it is from after it
          .toSorted((a, b) => Number(a.key === 'shots') - Number(b.key === 'shots'))
          .map((c) => (
            <Cell key={c.key} cell={c} pins={pins} />
          ))}
      </>
    )
  return (
    <Box
      display="grid"
      style={{
        // as many columns as the place has room for; a pin takes some of it
        gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${pins.onPin ? 12.5 : 9.5}rem), 1fr))`,
        gap: '4px var(--mantine-spacing-xs)',
      }}
    >
      {cells.map((c) => (
        <Cell key={c.key} cell={c} pins={pins} />
      ))}
    </Box>
  )
}

const none = '–'
const angle = (s: Size | undefined, d: Display) =>
  s?.angle === undefined ? undefined : shown('correction', d, s.angle)
const length = (s: Size | undefined, d: Display) => (s ? shown('length', d, s.length) : none)

export interface GroupStatsProps extends PinProps<GroupStatKey> {
  stats: GroupStatistics
  display: Display
  /** The ring score on the group's face; no score value without a face. */
  score?: GroupScoreResult | undefined
  /** The discipline counts tenths: without it whole rings come first, and tenths beside them. */
  countsTenths?: boolean
  /** Stands in the strip in place of a score that lacks its face or a distance. */
  scoreMissing?: ReactNode
  /** Stands in the strip in place of its first value that needs a scale. */
  sizesMissing?: ReactNode
  /** What the values rest on that the user has not confirmed. */
  open?: readonly ('score.cartridgeOpen' | 'stat.faceOpen' | 'stat.scaleOpen')[]
  /** Why there are no angles, where that is not for a distance to be set. */
  noAngles?: string | undefined
  /** Which way the hits have to go to the point of aim, in words. */
  move?: string | undefined
  /** What is suggested for the values that are missing. */
  suggested?: Setup | undefined
}

/** Why there is no score, in plain words. */
const scoreIssues = {
  'no-rings': 'score.noRings',
  'no-face': 'score.noFace',
  'no-distance': 'score.noDistance',
  'hole-size': 'score.holeSize',
  'ring-marks': 'score.ringMarks',
} as const satisfies Readonly<Record<ScoreIssue['code'], TextKey>>

/** `text`, and that the suggestion can be confirmed where there is one. */
const orConfirm = (text: string, isSuggested: boolean, t: Translate) =>
  isSuggested ? `${text} ${t('stat.orConfirm')}` : text

/** The hole size a score is from, or why there is no score. */
function scoreNote(r: GroupScoreResult, { display: d, suggested = {} }: GroupStatsProps, t: Translate): string {
  if ('issue' in r) {
    const { code } = r.issue
    const lacksFace = code === 'no-face' && suggested.faceId !== undefined
    const lacksDistance = code === 'no-distance' && (suggested.distance ?? suggested.disciplineId) !== undefined
    return orConfirm(t(scoreIssues[code]), lacksFace || lacksDistance, t)
  }
  return r.hole === 0 ? t('score.byCentre') : t('score.byHole', { diameter: shown('length', d, r.hole) })
}

/** Why the sizes have no angles. */
const angleNote = ({ stats, noAngles, suggested }: GroupStatsProps, t: Translate) =>
  stats.extremeSpread && stats.distance === undefined
    ? (noAngles ?? orConfirm(t('stat.noDistance'), suggested?.distance !== undefined, t))
    : undefined

/** The `notes` that hold, on one line. */
const inWords = (notes: readonly (string | false)[]) => notes.filter(Boolean).join(' · ') || undefined

/** The total of a score as the app writes it: as its discipline counts it, the tenths beside whole rings, and the inner tens; tenths of shots with an `estimated` place are about so. */
export function scoreWords(
  r: Extract<GroupScoreResult, { score: unknown }>,
  { countsTenths = false, stats: { estimated } }: Pick<GroupStatsProps, 'countsTenths' | 'stats'>,
  d: Display,
  t: Translate,
): { counted: string; tenths: string | undefined; inner: string | false } {
  const x = r.score.innerTenCount
  const inner = r.score.shots.some(isX) ? 'stat.innerTens' : 'stat.innerHits'
  // whole rings on a face without tenths, whatever the discipline counts
  const total = scoreTotal(r, countsTenths)
  const { counted, tenths } = scoreTexts(total, d)
  return {
    counted: aboutText(counted, total.countsTenths && estimated),
    tenths: tenths && `${aboutText(tenths, estimated)} ${t('score.inTenths')}`,
    inner: x > 0 && t(inner, { n: x }),
  }
}

function scoreCell(r: GroupScoreResult, props: GroupStatsProps, t: Translate): CellData<GroupStatKey> {
  const { display: d, scoreMissing } = props
  if ('issue' in r) {
    // all values say below them why there is none
    const missing = props.show && ['no-face', 'no-distance'].includes(r.issue.code) ? scoreMissing : undefined
    return { key: 'score', label: t('stat.score'), value: missing ?? none, sub: t('score.none') }
  }
  const { counted, tenths, inner } = scoreWords(r, props, d, t)
  const notes = [inner, r.sighters > 0 && t('stat.sighters', { n: r.sighters })]
  return {
    key: 'score',
    label: t('stat.score'),
    value: counted,
    below: tenths,
    sub: inWords(notes),
  }
}

/** How far the group lies from its aim, as an angle, and below it which way the hits have to go. */
function offsetSub(angles: string | undefined, move: string | undefined): ReactNode {
  if (!move) return angles
  return (
    <>
      {lined(angles)}
      <Text span display="block" size="sm" c="var(--mantine-color-text)">
        {lined(move)}
      </Text>
    </>
  )
}

function groupCells(
  { stats, move }: Pick<GroupStatsProps, 'stats' | 'move'>,
  d: Display,
  t: Translate,
  score: CellData<GroupStatKey> | undefined,
): CellData<GroupStatKey>[] {
  const g = stats
  const offset = g.aimOffset
  /** A size that counts from all places. */
  const ofAll = (s: Size | undefined) => aboutText(length(s, d), s && g.estimated)
  return [
    {
      key: 'shots',
      label: t('stat.shots'),
      value: countedShots(g),
      sub: inWords([
        g.missCount > 0 && t('stat.misses', { n: g.missCount }),
        g.excludedCount > 0 && t('stat.excludedCount', { n: g.excludedCount }),
        g.sighterCount > 0 && t('stat.sighters', { n: g.sighterCount }),
      ]),
    },
    ...(score ? [score] : []),
    {
      key: 'extremeSpread',
      label: t('stat.extremeSpread'),
      value: ofAll(g.extremeSpread),
      sub: angle(g.extremeSpread, d),
    },
    {
      key: 'meanRadius',
      label: t('stat.meanRadius'),
      value: ofAll(g.meanRadius),
      sub: angle(g.meanRadius, d),
    },
    {
      key: 'cep',
      label: t('stat.cep'),
      value: ofAll(g.cep),
      sub: angle(g.cep, d),
    },
    {
      key: 'size',
      label: t('stat.size'),
      // the unit once, so the pair stays short
      value:
        g.width && g.height ? aboutText(shownPair('length', d, g.width.length, g.height.length), g.estimated) : none,
      sub:
        g.width?.angle !== undefined && g.height?.angle !== undefined
          ? shownPair('correction', d, g.width.angle, g.height.angle)
          : undefined,
    },
    {
      key: 'offset',
      wide: true,
      label: t('stat.offset'),
      value: offset
        ? aboutText(shownOffset('length', d, { x: offset.dx.length, y: offset.dy.length }, t), g.estimated)
        : none,
      sub: offsetSub(
        offset?.dx.angle !== undefined && offset.dy.angle !== undefined
          ? shownOffset('correction', d, { x: offset.dx.angle, y: offset.dy.angle }, t)
          : undefined,
        move,
      ),
    },
  ]
}

/** Which bulls hold more shots than the rules allow: said, never subtracted. */
function Excess({ of: excess }: { of: Extract<GroupScoreResult, { excess: unknown }>['excess'] }): ReactElement {
  const t = useText()
  return (
    <>
      {excess.map(({ bull, shots, allowed }) => (
        <Text key={bull.index} size="sm" fw={700}>
          {t('score.excess', { bull: bull.number, shots, n: allowed })}
        </Text>
      ))}
    </>
  )
}

/** Group sizes of the included shots: extreme spread, mean radius, CEP, width × height and the offset from aim, in length and angle; the ring score on a face, or why there is none. */
export function GroupStats(props: GroupStatsProps): ReactElement {
  const {
    stats: g,
    display: d,
    score,
    countsTenths: _,
    open = [],
    scoreMissing: __,
    sizesMissing,
    noAngles: ___,
    suggested: ____,
    move,
    ...pins
  } = props
  const t = useText()
  const cells = groupCells({ stats: g, move }, forSizes(d, g.measured), t, score && scoreCell(score, props, t))
  if (pins.show) {
    const first = sizesMissing && cells.find((c) => c.key !== 'shots' && pins.show?.includes(c.key))
    return <Cells cells={cells.map((c) => (c === first ? { ...c, value: sizesMissing } : c))} pins={pins} />
  }
  const noAngles = angleNote(props, t)
  return (
    <Box>
      <Cells cells={cells} pins={pins} />
      {g.failed && <Text fw={700}>{t('stat.failed')}</Text>}
      <Text size="xs" fw={700} aria-live="polite">
        {g.shotCount > 0 && g.smallSample ? t('stat.smallSample') : ''}
      </Text>
      {g.estimated && <Text size="sm">{t('stat.estimated', { n: g.estimated })}</Text>}
      {/* print.css of the app leaves out what is said once for all groups, and what asks for a tap */}
      {readsLow(g.shotCount) && (
        <Text size="xs" c="dimmed" className="on-screen">
          {t('stat.readsLow')}
        </Text>
      )}
      {g.cep && (
        <Text size="xs" c="dimmed" className="on-screen">
          {t('stat.cepMeaning')}
        </Text>
      )}
      {score && <Text size="sm">{scoreNote(score, props, t)}</Text>}
      {open.map((key) => (
        <Text key={key} size="sm">
          {t(key)}
        </Text>
      ))}
      {noAngles && (
        <Text size="sm" className="on-screen">
          {noAngles}
        </Text>
      )}
      {score && !('issue' in score) && <Excess of={score.excess} />}
    </Box>
  )
}

export interface VelocityStatsProps extends PinProps<VelocityStatKey> {
  stats: VelocityPart
  display: Display
}

function velocityCells(
  { velocity: v, mixedCartridges }: VelocityPart,
  d: Display,
  t: Translate,
): CellData<VelocityStatKey>[] {
  const range = v?.standardDeviationInterval
  return [
    {
      key: 'velocityMean',
      label: t('stat.velocityMean'),
      value: v && !mixedCartridges ? shown('velocity', d, v.mean) : none,
      sub: v ? t('count.velocities', { n: v.count }) : t('stat.noVelocities'),
    },
    {
      key: 'velocitySd',
      label: t('stat.velocitySd'),
      value: v?.standardDeviation === undefined ? none : shownTo('velocity', d, v.standardDeviation, 1),
      sub:
        range &&
        t('stat.range', {
          low: formatNumber(d.units.velocity.fromSi(range.lower), 1, d.language),
          high: shownTo('velocity', d, range.upper, 1),
        }),
    },
    {
      key: 'velocityEs',
      label: t('stat.velocityEs'),
      value: v && v.count > 1 && !mixedCartridges ? shown('velocity', d, v.extremeSpread) : none,
    },
  ]
}

/** Velocity of the string: mean, SD with its interval from 3 shots, extreme spread; cold-bore shots apart. */
export function VelocityStats({ stats, display: d, ...pins }: VelocityStatsProps): ReactElement {
  const t = useText()
  if (pins.show) return <Cells cells={velocityCells(stats, d, t)} pins={pins} />
  return (
    <Box>
      <Cells cells={velocityCells(stats, d, t)} pins={pins} />
      {stats.stringCount !== undefined && stats.stringCount > 1 && (
        <Text size="sm">{t(stats.mixedCartridges ? 'stat.mixedCartridges' : 'stat.withinGroups')}</Text>
      )}
      {stats.coldBore.length > 0 && (
        <Text size="xs" c="dimmed">
          {t('stat.coldBore', { velocities: stats.coldBore.map((c) => shown('velocity', d, c)).join(', ') })}
        </Text>
      )}
    </Box>
  )
}
