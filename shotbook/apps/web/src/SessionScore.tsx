/** The score of a session by discipline, on its page. */
import { findById } from '@rangefoundry/range-catalog'
import { SessionResult, type SessionResultProps, tallyText } from '@rangefoundry/range-ui'
import type { Session } from '@rangefoundry/session-model'
import { sessionResults, shotScores } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'

export function SessionScore({
  session,
  ...miss
}: { session: Session } & Pick<SessionResultProps, 'onMiss' | 'groupName'>): ReactElement | null {
  const { file } = useBook()
  const { display } = useSettings()
  const records = useScoring()
  const { faces, disciplines } = records
  if (!faces || !disciplines) return null
  return (
    <SessionResult
      of={sessionResults(file, session, records)}
      display={display}
      {...miss}
      tally={(r) => tallyText(shotScores(r, records), r.score?.countsTenths ?? false, display)}
      disciplineName={(id) => findById(disciplines, id)?.name ?? id}
      faceName={(id) => findById(faces, id)?.name ?? id}
    />
  )
}
