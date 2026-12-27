/** The values of a group, its score, and what they rest on that the user has not confirmed. */
import { tallyText } from '@rangefoundry/range-ui'
import type { Group, Session, Setup } from '@rangefoundry/session-model'
import {
  cartridgeOpen,
  countsTenths,
  faceOpen,
  type GroupScoreResult,
  groupTotal,
  scoreOf,
  shotScores,
  statsOf,
} from '@rangefoundry/session-stats'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'

export const noFace: GroupScoreResult = { issue: { code: 'no-face', params: {} } }

/** Gives the result of a group with what is `suggested` for it. */
export function useGroupResult() {
  const { file } = useBook()
  const scoring = useScoring()
  const { display } = useSettings()
  return (session: Session, group: Group, suggested: Setup) => {
    // a face to confirm gives no score yet either
    const lacksFace = group.shots.length > 0 && (group.faceId === undefined || suggested.faceId !== undefined)
    const score = lacksFace ? noFace : scoreOf(group, scoring)
    return {
      stats: statsOf(group, scoring),
      score,
      countsTenths: countsTenths(group, scoring),
      scores: score && !('issue' in score) ? score.score.shots : undefined,
      tally: tallyText(
        lacksFace ? [] : shotScores({ groups: [group] }, scoring),
        // as the total: a face without tenths counts whole rings in every discipline
        groupTotal(group, scoring)?.countsTenths ?? false,
        display,
      ),
      open: [
        ...(cartridgeOpen(file, session, group, scoring) ? (['score.cartridgeOpen'] as const) : []),
        ...(faceOpen(group, scoring) ? (['stat.faceOpen'] as const) : []),
      ],
    }
  }
}
export type GroupResult = ReturnType<ReturnType<typeof useGroupResult>>
