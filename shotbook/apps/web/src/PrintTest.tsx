/** A load ladder or an ammunition test on paper: the pictures and the table of the screen on one page. */

import { Title } from '@mantine/core'
import { useText, VelocityStats } from '@rangefoundry/range-ui'
import { type Session, testOf } from '@rangefoundry/session-model'
import { sessionStats, variedIn } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { commonKeys, Head, Note, onlyTexts, Setup, useDifference, useGroupValues, useLoadLine } from './print-parts.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import type { SetupWord } from './setup-text.ts'
import { TestResult } from './TestResult.tsx'

export function TestPages(props: { session: Session; title: string; withLoad: boolean }): ReactElement {
  const { session, title, withLoad } = props
  const t = useText()
  const { display } = useSettings()
  const { faces } = useScoring()
  const isLadder = testOf(session) === 'ladder'
  // the table has the one a ladder varies
  const valuesOf = useGroupValues(withLoad && isLadder, variedIn(session))
  const [difference, loadLine] = [useDifference(), useLoadLine()]
  const { groups } = session
  const all = groups.map((g) => valuesOf(session, g))
  const [first] = all
  // it has no rings, so nobody misses its discipline or its face
  const isTold = (key: SetupWord) => key !== 'disciplineId' && (key !== 'faceId' || all.some((v) => v.faceId))
  const common = commonKeys(all).filter(isTold)
  const own = (['cartridgeId', 'faceId', 'distance', 'weaponId', 'ammunitionId', 'position'] as const).filter(
    // the name of an ammunition stands above
    (key) => isTold(key) && !common.includes(key) && (isLadder || key !== 'ammunitionId'),
  )
  const stats = sessionStats(session, undefined, faces)
  return (
    <>
      <Head session={session} title={title} />
      {first && <Setup of={first} keys={common} />}
      <TestResult
        session={session}
        stats={stats}
        about={(g) =>
          onlyTexts([withLoad && !isLadder && loadLine(g), difference(valuesOf(session, g), own)]).join(' · ')
        }
      />
      {groups.some((g) => g.velocities?.length) && (
        <section className="print-values">
          <Title order={2}>{t('session.allVelocities')}</Title>
          <VelocityStats stats={stats} display={display} />
        </section>
      )}
      <Note session={session} />
    </>
  )
}
