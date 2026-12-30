/** The values of a group, its score, and what they rest on that the user has not confirmed. */
import type { TargetFace } from '@rangefoundry/range-catalog'
import { ringCounts, tallyText } from '@rangefoundry/range-ui'
import type { Group, Session, Setup } from '@rangefoundry/session-model'
import {
  type Assumed,
  type AssumedScore,
  cartridgeOpen,
  countsTenths,
  faceOpen,
  type GroupScoring,
  groupTotal,
  scoreOf,
  shotScores,
  statsOf,
} from '@rangefoundry/session-stats'
import { si } from '@rangefoundry/units'
import { useBook } from './book.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'

export const noFace: GroupScoring = { issue: { code: 'no-face', params: {} } }

/** The values of the rings of the face `id`. */
export const ringsOf = (faces: readonly TargetFace[] = [], id: string | undefined): readonly number[] =>
  faces.find((f) => f.id === id)?.rings.map((ring) => ring.value) ?? []

/** What `score` assumes; where it `isOpen`, as the cartridge used before would score otherwise, the hole is as good as assumed. */
const assumedIn = (score: AssumedScore, isOpen: boolean): Assumed | undefined =>
  score.assumed ?? (isOpen ? { hole: si(score.hole) } : undefined)

/** Gives the result of a group with what is `suggested` for it. */
export function useGroupResult() {
  const { file } = useBook()
  const scoring = useScoring()
  const { display } = useSettings()
  return (session: Session, group: Group, suggested: Setup) => {
    // a face to confirm gives no score yet either
    const lacksFace = group.shots.length > 0 && (group.faceId === undefined || suggested.faceId !== undefined)
    const score = lacksFace ? noFace : scoreOf(group, scoring)
    const counted = lacksFace ? [] : shotScores({ groups: [group] }, scoring)
    const scored = score && !('issue' in score) ? score : undefined
    const assumed = scored && assumedIn(scored, cartridgeOpen(file, session, group, scoring))
    return {
      stats: statsOf(group, scoring),
      score,
      countsTenths: countsTenths(group, scoring),
      /** The diameter of the hole that it is scored with, m. */
      hole: scored?.hole,
      scores: scored?.score.shots,
      tally: tallyText(
        counted,
        // as the total: a face without tenths counts whole rings in every discipline
        groupTotal(group, scoring)?.countsTenths ?? false,
        display,
      ),
      /** How many shots scored each ring, where they are more than are written one by one. */
      bars: ringCounts(counted, ringsOf(scoring.faces, group.faceId), display, group.misses),
      assumed,
      open: [
        ...(assumed ? (['score.cartridgeOpen'] as const) : []),
        ...(faceOpen(group, scoring) ? (['stat.faceOpen'] as const) : []),
      ],
    }
  }
}
export type GroupResult = ReturnType<ReturnType<typeof useGroupResult>>
