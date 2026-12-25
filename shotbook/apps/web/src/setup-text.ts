/** A setup in words. */
import { shown } from '@rangefoundry/range-ui'
import type { Setup } from '@rangefoundry/session-model'
import { useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'
import { useSettings } from './settings.tsx'

const nameOf = (records: readonly { id: string; name: string }[] | undefined, id: string | undefined) =>
  id === undefined ? undefined : (records?.find((r) => r.id === id)?.name ?? id)

/** Gives what a setup says in one line: cartridge, face, distance and discipline, as far as they are set; `noFace` stands for a face that is not. */
export function useSetupText(): (setup: Setup, noFace?: string) => string {
  const { display } = useSettings()
  const [cartridges, faces, disciplines] = [useCartridges(), useTargetFaces(), useDisciplines()]
  return (s, noFace) =>
    [
      nameOf(cartridges, s.cartridgeId),
      nameOf(faces, s.faceId) ?? noFace,
      s.distance === undefined ? undefined : shown('range', display, s.distance),
      nameOf(disciplines, s.disciplineId),
    ]
      .filter(Boolean)
      .join(' · ')
}
