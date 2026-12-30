/** What a comparison shows of its picks. */
import type { Overlay, Subject } from '@rangefoundry/range-ui'
import { colon, useText } from '@rangefoundry/range-ui'
import { type CompareItem, groupStatsOf, letters, summaryOf } from '@rangefoundry/session-compare'
import {
  type Compared,
  cartridgeOpen,
  comparePicture,
  type DisciplineResult,
  pointsPerShot,
  resultKey,
  sessionResults,
  strayShots,
} from '@rangefoundry/session-stats'
import { useBook } from './book.tsx'
import { itemText } from './ComparePicker.tsx'
import { useScoring } from './scoring.ts'
import { useSuggestions } from './suggestions.ts'

/** The result of a session of one discipline, once it is complete; a stage that counts for another one as well is part of the whole. */
function completeResult(results: readonly DisciplineResult[]): DisciplineResult | undefined {
  const [only, ...others] = results.filter((r) => r.stageOf === undefined)
  return others.length === 0 && only?.state === 'complete' ? only : undefined
}

/** The values and the shots of two picks or more. */
export function useCompared(chosen: readonly CompareItem[]) {
  const t = useText()
  const { file } = useBook()
  const scoring = useScoring()
  const suggestions = useSuggestions()
  const failed = chosen.map((c) => c.groups.filter((g) => groupStatsOf(g, scoring.faces).failed))
  const results = chosen.map((c) =>
    c.group ? undefined : completeResult(sessionResults(file, c.session, scoring).results),
  )
  const [key, ...keys] = results.map((r) => r && resultKey(r))
  const isOneDiscipline = key !== undefined && keys.every((k) => k === key)
  const subjects: (Subject & Compared)[] = chosen.map((c, i) => {
    return {
      label: letters[i] ?? '',
      summary: summaryOf(c, scoring.faces, pointsPerShot(c.groups, scoring)),
      result: isOneDiscipline ? results[i] : undefined,
      groups: c.groups.filter((g) => !failed[i]?.includes(g)),
      failed: c.groups.length > 0 && failed[i]?.length === c.groups.length,
      cartridgeOpen: c.groups.some((g) => cartridgeOpen(file, c.session, g, scoring)),
      distanceOpen: c.groups.every(
        (g) =>
          g.distance !== undefined ||
          !groupStatsOf(g, scoring.faces).extremeSpread ||
          suggestions(c.session, g).suggested.distance !== undefined,
      ),
    }
  })
  const strays = strayShots(subjects, scoring.faces)
  const { distance, parts } = comparePicture(subjects, strays, scoring.faces)
  const overlays: Overlay[] = chosen.map((c, i) => {
    const { name, where } = itemText(c, t)
    return {
      label: `${letters[i]}${colon(t)}${[name, where].filter(Boolean).join(' · ')}`,
      letter: letters[i],
      shots: [],
      ...parts[i],
    }
  })
  return {
    subjects,
    strays,
    /** Every length of the drawing is as large as its angle is at this distance, m. */
    distance,
    overlays,
    /** What cannot be worked out, a line for each pick with such groups. */
    failed: failed.flatMap((groups, i) =>
      groups.length > 0
        ? [`${letters[i]}, ${groups.map((g) => g.name || t('group.unnamed')).join(', ')}${colon(t)}${t('stat.failed')}`]
        : [],
    ),
    /** That the picks are of different days, which no test here takes into account. */
    days: new Set(chosen.map((c) => c.session.date)).size > 1 ? t('compare.days') : undefined,
    /** One more line of how the values are worked out. */
    note: chosen.some((c) => !c.group) ? t('compare.within') : undefined,
  }
}
