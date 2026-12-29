/** What was shot with one weapon or one ammunition of the user, in any discipline and without one: how much, where the hits lie, and the sessions. */
import { Box, Text } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { newestFirst, type Group as ShotOnce, shotsFired } from '@rangefoundry/session-model'
import { cutTo, placedGroups } from '@rangefoundry/session-stats'
import { type ReactElement, useMemo } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { useIdNow } from './listed-ammunition.ts'
import { inPeriod } from './period.ts'
import { SessionRows } from './SessionRows.tsx'
import { useIdsOf, useStatsFilter } from './StatsFilter.tsx'
import { useScoring } from './scoring.ts'
import type { StatsAddress } from './stats-address.ts'
import { usedText } from './weapon-use.ts'

export function OwnStats(props: {
  of: 'weapon' | 'ammunition'
  id: string
  address: StatsAddress
  onChange: (address: StatsAddress) => void
}): ReactElement {
  const { of: kind, address, onChange } = props
  const t = useText()
  const { file } = useBook()
  const idNow = useIdNow()
  const idsOf = useIdsOf()
  const { faces, disciplines, cartridges } = useScoring()
  const id = idNow(props.id)
  const its = useMemo(() => (g: ShotOnce) => idsOf[kind](g).includes(id), [idsOf, kind, id])
  const of = useMemo(() => cutTo(newestFirst(file), its), [file, its])
  // from the catalogue it has everything
  const period = address.period ?? 'all'
  const filter = useStatsFilter({ of, idsOf, own: kind, period, address, onChange })
  const { sessions, groups, day } = filter
  const takes = (g: ShotOnce) => its(g) && filter.takes(g)
  const whole = inPeriod(newestFirst(file), period, day)
  const records = useMemo(
    () => faces && disciplines && cartridges && { faces, disciplines, cartridges },
    [faces, disciplines, cartridges],
  )
  const hits = useMemo(
    () => records && placedGroups(file.sessions, records, (g) => groups.has(g)),
    [file, records, groups],
  )
  const shotsOf = (these: readonly ShotOnce[]) => these.reduce((n, g) => n + (takes(g) ? shotsFired(g) : 0), 0)
  return (
    <Box mt="lg">
      {filter.bar}
      {filter.nothing || (
        <>
          {sessions[0] && (
            <Text>
              {usedText(
                {
                  sessions: sessions.length,
                  shots: sessions.reduce((n, s) => n + shotsOf(s.groups), 0),
                  last: sessions[0].date,
                },
                t,
              )}
            </Text>
          )}
          {records && hits && (
            <Box mt="lg">
              <AllShots of={hits.placed} open={hits.open} records={records} faces={records.faces} byDistance />
            </Box>
          )}
          {/* also those with velocities alone */}
          <SessionRows
            sessions={whole.filter((s) => s.groups.some(takes))}
            none={t('weapon.noSessions')}
            shots={(s) => shotsOf(s.groups)}
          />
        </>
      )}
    </Box>
  )
}
