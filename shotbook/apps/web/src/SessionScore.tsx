/** The score of a session by discipline, on its page, with the ways to their pages. */
import { findById } from '@rangefoundry/range-catalog'
import { RingBars, ringCounts, SessionResult, type SessionResultProps, tallyText } from '@rangefoundry/range-ui'
import { type DisciplineResult, type SessionResults, shotScores } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { ringsOf } from './group-result.ts'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { AnchorLink } from './ui.tsx'

export function SessionScore({
  of,
  sessionId,
  ...miss
}: { of: SessionResults; sessionId: string } & Pick<
  SessionResultProps,
  'onMiss' | 'groupName' | 'assumed'
>): ReactElement {
  const { display } = useSettings()
  const records = useScoring()
  const { faces = [], disciplines = [] } = records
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
      link={({ disciplineId, choice }, name) =>
        disciplineId === undefined ? (
          name
        ) : (
          <span className="score-name">
            <AnchorLink
              to="/library/disciplines/$disciplineId"
              params={{ disciplineId }}
              search={choice === undefined ? {} : { choice }}
              state={{ session: sessionId }}
            >
              {name}
            </AnchorLink>
          </span>
        )
      }
    />
  )
}
