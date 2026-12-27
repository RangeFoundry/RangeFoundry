/** The score of a session by discipline, on its page and on paper. */
import { findById } from '@rangefoundry/range-catalog'
import { SessionResult } from '@rangefoundry/range-ui'
import type { Session } from '@rangefoundry/session-model'
import { sessionResults } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'

export function SessionScore({ session }: { session: Session }): ReactElement | null {
  const { file } = useBook()
  const { display } = useSettings()
  const records = useScoring()
  const { faces, disciplines } = records
  if (!faces || !disciplines) return null
  return (
    <SessionResult
      of={sessionResults(file, session, records)}
      display={display}
      disciplineName={(id) => findById(disciplines, id)?.name ?? id}
      faceName={(id) => findById(faces, id)?.name ?? id}
    />
  )
}
