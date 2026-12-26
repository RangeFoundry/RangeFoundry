/** The values of a group, its score, and what they rest on that the user has not confirmed. */
import type { Group, Session, Setup } from '@rangefoundry/session-model'
import {
  cartridgeOpen,
  countsTenths,
  faceOpen,
  type GroupScoreResult,
  scoreOf,
  statsOf,
} from '@rangefoundry/session-stats'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'

export const noFace: GroupScoreResult = { issue: { code: 'no-face', params: {} } }

/** Gives the result of a group with what is `suggested` for it. */
export function useGroupResult() {
  const { file } = useBook()
  const scoring = useScoring()
  return (session: Session, group: Group, suggested: Setup) => {
    // a face to confirm gives no score yet either
    const lacksFace = group.shots.length > 0 && (group.faceId === undefined || suggested.faceId !== undefined)
    const score = lacksFace ? noFace : scoreOf(group, scoring)
    return {
      stats: statsOf(group, scoring),
      score,
      countsTenths: countsTenths(group, scoring),
      scores: score && !('issue' in score) ? score.score.shots : undefined,
      open: [
        ...(cartridgeOpen(file, session, group, scoring) ? (['score.cartridgeOpen'] as const) : []),
        ...(faceOpen(group, scoring) ? (['stat.faceOpen'] as const) : []),
      ],
    }
  }
}
export type GroupResult = ReturnType<ReturnType<typeof useGroupResult>>
