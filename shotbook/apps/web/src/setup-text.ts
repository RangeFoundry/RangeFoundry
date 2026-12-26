/** A setup in words. */
import { colon, shown, useText } from '@rangefoundry/range-ui'
import { type Setup, setupKeys } from '@rangefoundry/session-model'
import { useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'
import { useSettings } from './settings.tsx'
import type { Suggested } from './suggestions.ts'

const nameOf = (records: readonly { id: string; name: string }[] | undefined, id: string | undefined) =>
  id === undefined ? undefined : (records?.find((r) => r.id === id)?.name ?? id)

/** Gives what a setup says in one line: cartridge, face, distance and discipline, as far as they are set; `noFace` stands for a face that is not, and `distance` for its distance. */
export function useSetupText(): (setup: Setup, noFace?: string, distance?: string) => string {
  const { display } = useSettings()
  const [cartridges, faces, disciplines] = [useCartridges(), useTargetFaces(), useDisciplines()]
  return (s, noFace, distance) =>
    [
      nameOf(cartridges, s.cartridgeId),
      nameOf(faces, s.faceId) ?? noFace,
      distance ?? (s.distance === undefined ? undefined : shown('range', display, s.distance)),
      nameOf(disciplines, s.disciplineId),
    ]
      .filter(Boolean)
      .join(' · ')
}

/** Gives where the suggested values come from, a line for each source; it names its values unless they are all that the row shows, `isAlone`. */
export function useSetupMarks(): (from: Suggested, isAlone: boolean) => string {
  const t = useText()
  const textOf = useSetupText()
  return ({ suggested, from }, isAlone) => {
    const sources = Map.groupBy(
      setupKeys.filter((key) => suggested[key] !== undefined),
      (key) => t(`setup.from.${from[key] ?? 'earlier'}`),
    )
    const marks = [...sources].map(([mark, keys]) => {
      const values = textOf(Object.fromEntries(keys.map((key) => [key, suggested[key]])))
      // the unit stays on the line of its number
      return isAlone && sources.size === 1
        ? mark
        : `${mark}${colon(t)}${values.replaceAll(/(\d) (?=\S+(?: ·|$))/g, '$1\u00A0')}`
    })
    return marks.join('\n')
  }
}
