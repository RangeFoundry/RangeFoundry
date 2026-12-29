/** Which disciplines the user has shot, apart from the scoring records: the first screen has no use for it. */
import type { Discipline } from '@rangefoundry/range-catalog'
import type { Group } from '@rangefoundry/session-model'
import { disciplinesOf } from '@rangefoundry/session-stats'
import { useMemo } from 'react'
import { useBook } from './book.tsx'
import { useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'

/** Whether a stage that `groups` shot, on the face `faceId` or on any, may count for a second discipline, which only their score tells, and that needs the hole of their cartridge. */
export const needsHole = (groups: readonly Group[], disciplines: readonly Discipline[], faceId?: string): boolean => {
  const both = new Set(
    disciplines.flatMap((d) =>
      d.targets.some((x) => x.alsoScoredAs !== undefined && (faceId === undefined || x.faceId === faceId)) ? d.id : [],
    ),
  )
  return groups.some((g) => g.cartridgeId !== undefined && both.has(g.disciplineId ?? ''))
}

/** Gives the disciplines that a group counts for, those it is a stage of too once all is loaded that says so. */
export function useDisciplinesOf(): (group: Group) => readonly (string | undefined)[] {
  const { file } = useBook()
  const [faces, disciplines] = [useTargetFaces(), useDisciplines()]
  // 66 kB, gzip
  const isAsked = useMemo(
    () =>
      disciplines !== undefined &&
      needsHole(
        file.sessions.flatMap((s) => s.groups),
        disciplines,
      ),
    [file, disciplines],
  )
  const cartridges = useCartridges(isAsked)
  return useMemo(() => disciplinesOf(file, { faces, disciplines, cartridges }), [file, faces, disciplines, cartridges])
}
