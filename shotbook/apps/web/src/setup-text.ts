/** A setup in words. */
import { colon, shown, useText } from '@rangefoundry/range-ui'
import { type Group, type Session, type Setup, type SetupKey, setupKeys, withSetup } from '@rangefoundry/session-model'
import { useBook } from './book.tsx'
import { useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'
import { useSettings } from './settings.tsx'
import { useFollows, useNoSingleText } from './stages.ts'
import type { Suggested } from './suggestions.ts'

const nameOf = (records: readonly { id: string; name: string }[] | undefined, id: string | undefined) =>
  id === undefined ? undefined : (records?.find((r) => r.id === id)?.name ?? id)

/** Gives each value of a setup in words, undefined where it is not set. */
export function useSetupValues(): (setup: Setup) => Record<SetupKey, string | undefined> {
  const { display } = useSettings()
  const { weapons } = useBook().file
  const [cartridges, faces, disciplines] = [useCartridges(), useTargetFaces(), useDisciplines()]
  return (s) => ({
    cartridgeId: nameOf(cartridges, s.cartridgeId),
    faceId: nameOf(faces, s.faceId),
    distance: s.distance === undefined ? undefined : shown('range', display, s.distance),
    disciplineId: nameOf(disciplines, s.disciplineId),
    weaponId: nameOf(weapons, s.weaponId),
  })
}

/** Gives what a setup says in one line: cartridge, face, distance, discipline and weapon, as far as they are set; `noFace` stands for a face that is not, and `distance` for its distance. */
export function useSetupText(): (setup: Setup, noFace?: string, distance?: string) => string {
  const valuesOf = useSetupValues()
  return (setup, noFace, distance) => {
    const s = valuesOf(setup)
    return [s.cartridgeId, s.faceId ?? noFace, distance ?? s.distance, s.disciplineId, s.weaponId]
      .filter(Boolean)
      .join(' · ')
  }
}

/** Gives what a group was shot with, below the distance of its session: that is not said again, unless a group has none: it would look as if it had that one too. */
export function useGroupText(): (session: Session, group: Group) => string {
  const textOf = useSetupText()
  const [noSingle, follows] = [useNoSingleText(), useFollows()]
  return (session, group) => {
    const isSaidAbove = follows(session, group) && session.groups.every((g) => g.distance !== undefined)
    return textOf(isSaidAbove ? withSetup(group, { distance: undefined }) : group, undefined, noSingle(session, group))
  }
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
