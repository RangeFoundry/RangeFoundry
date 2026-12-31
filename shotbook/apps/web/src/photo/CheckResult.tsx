/** What the marks on an open photo give, as saving them would: the rings and the size of the group. */
import { Paper } from '@mantine/core'
import { foundNothing, shotsOf, withPhotoShots } from '@rangefoundry/photo-marks'
import { GroupStats, useText } from '@rangefoundry/range-ui'
import type { Session, Group as ShotGroup } from '@rangefoundry/session-model'
import { type GroupScoreResult, withPhotoHole } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { type GroupResult, useGroupResult } from '../group-result.ts'
import { withConfirmed } from '../photo-suggestions.ts'
import { DistancePicker } from '../SetupBar.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import type { Saving } from './AddShots.tsx'
import { useTwoFaces } from './Faces.tsx'
import type { PhotoState } from './use-photo.ts'

/** `score` without its tenths, which a scale that is a guess does not give. */
function inRings(score: GroupScoreResult): GroupScoreResult {
  if ('issue' in score) return score
  const { decimalTotal: _, ...rings } = score.score
  return { ...score, score: rings }
}

/** Whether a mark, the face or the scale is still to say, or nothing to save. */
const isAsked = ({ scale, marking, busy }: PhotoState, { needsFace, n }: Saving): boolean =>
  (scale !== undefined && foundNothing(scale)) ||
  busy !== undefined ||
  needsFace ||
  n === 0 ||
  marking.marks.some((m) => m.look === 'unsure')

/** The result of `group` with the marks of the photo and what saving confirms, and the group so; undefined while a mark, the face or the scale is still to say. */
export function useCheckResult({
  p,
  session,
  group,
  saving,
  isExample,
}: {
  p: PhotoState
  session: Session
  group: ShotGroup
  saving: Saving
  isExample: boolean
}): (GroupResult & { group: ShotGroup }) | undefined {
  const resultOf = useGroupResult()
  const scoring = useScoring()
  const differs = useTwoFaces(p.scale, group) !== undefined
  const { scale, marking } = p
  if (!scale || differs || isAsked(p, saving)) return undefined
  const shots = shotsOf(marking, scale, group)
  if (!shots) return undefined
  const made = withConfirmed(withPhotoShots(group, { ...shots, faceId: scale.face?.id }), saving.confirms)
  // nothing is confirmed of the example
  const faceId = made.faceId ?? (isExample ? scale.face?.id : undefined)
  const shot = withPhotoHole({ ...made, ...(faceId !== undefined && { faceId }) }, saving.hole, scoring)
  const result = { ...resultOf(session, shot, {}), group: shot }
  if (!p.isGuess || !result.score) return result
  return { ...result, score: inRings(result.score), countsTenths: false }
}

/** The rings and the size of the group, right under the photo. */
export function CheckResult(props: {
  result: GroupResult
  session: Session
  group: ShotGroup
  onDistance: (m: number | undefined) => void
}): ReactElement {
  const { result, session, group, onDistance } = props
  const { stats, score, countsTenths } = result
  const t = useText()
  const { display } = useSettings()
  // plain paper has no rings to miss
  const isShown = score && !('issue' in score && ['no-face', 'no-rings'].includes(score.issue.code))
  return (
    <Paper
      className="stats-strip photo-check-result"
      withBorder
      px="xs"
      py={4}
      role="region"
      aria-label={t('group.pinned')}
    >
      <div className="stats-strip-cells">
        <GroupStats
          {...{ stats, display, countsTenths }}
          score={isShown ? score : undefined}
          show={['score', 'extremeSpread']}
          scoreMissing={
            <DistancePicker
              place={{ session, group }}
              value={group.distance}
              suggestion={undefined}
              action={t('score.setDistance')}
              onChange={onDistance}
            />
          }
        />
      </div>
    </Paper>
  )
}
