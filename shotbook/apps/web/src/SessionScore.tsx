/** The score of a session by discipline, on its page, with the way to its results over time. */
import { Text } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import {
  RingBars,
  ringCounts,
  SessionResult,
  type SessionResultProps,
  tallyText,
  useText,
} from '@rangefoundry/range-ui'
import { type DisciplineResult, resultKey, type SessionResults, shotScores } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { ringsOf } from './group-result.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { AnchorLink } from './ui.tsx'

export function SessionScore({
  of,
  ...miss
}: { of: SessionResults } & Pick<SessionResultProps, 'onMiss' | 'groupName'>): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const records = useScoring()
  const { faces = [], disciplines = [] } = records
  // that of a stage has the page of the whole beside it
  const own = of.results.flatMap((r) => (r.stageOf === undefined ? (resultKey(r) ?? []) : []))
  const tallyOf = (r: DisciplineResult) => tallyText(shotScores(r, records), r.score?.countsTenths ?? false, display)
  const barsOf = (r: DisciplineResult) =>
    ringCounts(
      shotScores(r, records),
      r.stages.flatMap((s) => ringsOf(faces, s.faceId)),
      display,
    )
  return (
    <SessionResult
      of={of}
      display={display}
      {...miss}
      tally={(r) => (barsOf(r) ? undefined : tallyOf(r))}
      bars={(r) => {
        const bars = barsOf(r)
        return bars && <RingBars of={bars} label={tallyOf(r) ?? ''} />
      }}
      disciplineName={(id) => findById(disciplines, id)?.name ?? id}
      faceName={(id) => findById(faces, id)?.name ?? id}
    >
      {own.length > 0 && (
        <Text size="sm" className="link-line">
          <AnchorLink
            to="/sessions/results/{-$disciplineId}"
            params={{ disciplineId: own.length > 1 ? undefined : own[0] }}
          >
            {t('results.over')}
          </AnchorLink>
        </Text>
      )}
    </SessionResult>
  )
}
