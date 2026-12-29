/** Under the target: what it says of the shot that is picked out, of the ring that is lit, or of the scores without room, and a bar for each ring. */
import { ActionIcon, Text } from '@mantine/core'
import { useWindowEvent } from '@mantine/hooks'
import { findById } from '@rangefoundry/range-catalog'
import { isWindowOpen, LineIcon, RingBars, type RingCount, type Room, ringTexts, useText } from '@rangefoundry/range-ui'
import type { Group } from '@rangefoundry/session-model'
import type { RingScore } from '@rangefoundry/session-stats'
import type { ReactElement, ReactNode } from 'react'
import { useDisciplines, useTargetFaces } from './catalog.ts'
import { useSettings } from './settings.tsx'
import { faceOf } from './TargetPanel.tsx'

export interface TargetLineProps {
  group: Group
  /** The ring score of each shot. */
  scores: readonly RingScore[] | undefined
  /** The discipline counts tenths, not whole rings. */
  countsTenths: boolean
  /** How many shots scored each ring; none for a few shots. */
  bars: readonly RingCount[] | undefined
  /** The ring whose shots stand out on the target. */
  lit: RingCount | undefined
  onLight: (name: string | undefined) => void
  /** How many scores or numbers have room on the target. */
  room: Room | 'sheet' | undefined
  /** The index of the shot that is picked out. */
  selected: number | undefined
  onSelectShot: (index: number | undefined) => void
}

/** How many of the lost rings lie in the lit one. Not said where tenths or only the best shots count, nor for the best ring. */
function useLost({ group, bars = [], lit, countsTenths }: TargetLineProps): string | undefined {
  const t = useText()
  const face = faceOf(group.faceId, useTargetFaces())
  const discipline = findById(useDisciplines() ?? [], group.disciplineId ?? '')
  if (!lit || !face || countsTenths || discipline?.best !== undefined) return undefined
  const best = Math.max(...face.rings.map((ring) => ring.value))
  const lostIn = ({ value, n }: RingCount) => (best - value) * n
  const n = lostIn(lit)
  return n > 0 ? t('bars.lost', { n, all: bars.reduce((sum, ring) => sum + lostIn(ring), 0) }) : undefined
}

function useWords(props: TargetLineProps): ReactNode {
  const { scores, countsTenths, bars, lit, room, selected } = props
  const t = useText()
  const { display } = useSettings()
  const lost = useLost(props)
  if (selected !== undefined) {
    const score = scores?.[selected]
    const n = selected + 1
    return (
      <b>
        {score
          ? t('shot.scored', { n, score: ringTexts(score, countsTenths, display).counted })
          : t('shot.title', { n })}
      </b>
    )
  }
  if (lit)
    return (
      <>
        <b>
          {t('bars.ring', { n: lit.value, ring: lit.name, shots: t('count.shots', { n: lit.n }) })}
          {lit.n > lit.holes && `, ${t('bars.noHole', { n: lit.n - lit.holes })}`}
        </b>
        {lost !== undefined && (
          <Text span display="block" size="sm" c="dimmed">
            {lost}
          </Text>
        )}
      </>
    )
  if (room === 'sheet') return t('target.tapBull')
  const hint = t(bars ? 'target.tapHoleOrBar' : 'target.tapHole')
  if (!room || room.shown === room.all) return hint
  const isValues = room.of === 'values'
  if (room.shown > 0) return t(isValues ? 'room.someValues' : 'room.someNumbers', { shown: room.shown, n: room.all })
  return `${t(isValues ? 'room.noValues' : 'room.noNumbers')} ${hint}`
}

export function TargetLine(props: TargetLineProps): ReactElement {
  const { group, bars, lit, onLight, selected, onSelectShot } = props
  const t = useText()
  const words = useWords(props)
  useWindowEvent('keydown', (e) => {
    if (e.key === 'Escape' && lit && !e.defaultPrevented && !isWindowOpen()) onLight(undefined)
  })
  const n = group.shots.length
  const arrow = (by: 1 | -1) =>
    selected !== undefined && (
      <ActionIcon
        variant="default"
        size={44}
        aria-label={t(by < 0 ? 'shot.previous' : 'shot.next')}
        onClick={() => onSelectShot((selected + by + n) % n)}
      >
        <LineIcon path={by < 0 ? 'M15 6l-6 6l6 6' : 'M9 6l6 6l-6 6'} />
      </ActionIcon>
    )
  return (
    <div className="target-line">
      <div className="target-line-words">
        {arrow(-1)}
        <Text component="div" size="sm" lh={1.4} role="status">
          {words}
        </Text>
        {arrow(1)}
      </div>
      {bars && <RingBars of={bars} label={t('stat.score')} lit={lit?.name} onLight={onLight} />}
    </div>
  )
}
