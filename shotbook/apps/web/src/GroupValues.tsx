/** The values of a group: the chosen ones in a strip, and all of them. */
import { Box, Button, Group, Paper, Text } from '@mantine/core'
import {
  type GroupStatKey,
  GroupStats,
  type GroupStatsProps,
  groupStatKeys,
  Tally,
  useText,
  type VelocityStatKey,
  VelocityStats,
  type VelocityStatsProps,
} from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, useState } from 'react'
import { Fold } from './Fold.tsx'
import { type StatKey, useSettings } from './settings.tsx'
import { AnchorLink } from './ui.tsx'

const isGroupKey = (k: StatKey): k is GroupStatKey => (groupStatKeys as readonly string[]).includes(k)
const isVelocityKey = (k: StatKey): k is VelocityStatKey => !isGroupKey(k)

interface ValuesProps extends Pick<GroupStatsProps, 'score' | 'countsTenths'> {
  /** How many tens, nines and so on the score has. */
  tally: string | undefined
  stats: GroupStatsProps['stats'] & VelocityStatsProps['stats']
}

/** The chosen values, which stay in view while the page scrolls; dashed while they are of a photo not saved yet. */
export function PinnedStats(
  props: ValuesProps &
    Pick<GroupStatsProps, 'scoreMissing' | 'sizesMissing'> & {
      isDraft: boolean
      /** While the score rests on a hole nobody said: the way to say it. */
      chooseCartridge: ReactNode
    },
): ReactElement {
  const { stats, tally, isDraft, chooseCartridge, ...ofScore } = props
  const t = useText()
  const { display, pins } = useSettings()
  return (
    <Paper
      className="stats-strip"
      data-draft={isDraft || undefined}
      withBorder
      shadow="xs"
      px="xs"
      py={4}
      aria-label={t('group.pinned')}
      role="region"
    >
      {/* one row: more pins scroll sideways, so the target keeps its place; focusable to scroll by keyboard */}
      <Box className="stats-strip-cells" tabIndex={0}>
        <GroupStats stats={stats} display={display} {...ofScore} show={pins.filter(isGroupKey)} />
        <VelocityStats stats={stats} display={display} show={pins.filter(isVelocityKey)} />
      </Box>
      {chooseCartridge && pins.includes('score') && (
        <div className="stats-strip-note">
          <Text span size="xs">
            {t('score.cartridgeOpen')}
          </Text>
          {chooseCartridge}
        </div>
      )}
      {!chooseCartridge && !isDraft && pins.includes('score') && <Tally of={tally} />}
      {stats.failed && (
        <Text size="sm" fw={700}>
          {t('stat.failed')}
        </Text>
      )}
      {pins.length === 0 && (
        <Text size="sm" c="dimmed">
          {t('group.pinHint')}
        </Text>
      )}
    </Paper>
  )
}

/** All values, once the row is tapped, with what of them to draw on the target; Choose values shows the pins that put them in the strip. */
export function AllValues(
  props: ValuesProps & Pick<GroupStatsProps, 'open' | 'suggested' | 'noAngles' | 'move'> & { onTarget: ReactNode },
): ReactElement {
  const { stats, tally, open, suggested, noAngles, move, onTarget, ...ofScore } = props
  const t = useText()
  const { display, pins, togglePin } = useSettings()
  const [choosing, setChoosing] = useState(false)
  const onPin = choosing && { onPin: togglePin }
  return (
    <section aria-label={t('group.statistics')}>
      <Fold head={<Text fw={700}>{t('group.statistics')}</Text>}>
        <Group gap="xs" mb="xs">
          <Button variant="default" aria-pressed={choosing} onClick={() => setChoosing(!choosing)}>
            {choosing ? t('done') : t('group.chooseValues')}
          </Button>
        </Group>
        <GroupStats
          stats={stats}
          display={display}
          {...ofScore}
          {...(open && { open })}
          suggested={suggested}
          noAngles={noAngles}
          move={move}
          pinned={pins.filter(isGroupKey)}
          {...onPin}
        />
        <Tally of={tally} />
        {ofScore.score && (
          <Text className="link-line">
            <AnchorLink to="/guide/$guide" params={{ guide: 'score' }}>
              {t('guide.scoring')}
            </AnchorLink>
          </Text>
        )}
        <VelocityStats stats={stats} display={display} pinned={pins.filter(isVelocityKey)} {...onPin} />
        {onTarget && <Box mt="xs">{onTarget}</Box>}
      </Fold>
    </section>
  )
}
