/** A setup in words. */
import { shown, useText } from '@rangefoundry/range-ui'
import {
  disciplineOf,
  type Group,
  type Session,
  type Setup,
  type SetupKey,
  sharedOf,
  withSetup,
} from '@rangefoundry/session-model'
import { useBook } from './book.tsx'
import { useCartridges, useDisciplines, useTargetFaces } from './catalog.ts'
import { useLoadChangeText } from './load-text.ts'
import { useSettings } from './settings.tsx'
import { useFollows, useNoSingleText } from './stages.ts'

const nameOf = (records: readonly { id: string; name: string }[] | undefined, id: string | undefined) =>
  id === undefined ? undefined : (records?.find((r) => r.id === id)?.name ?? id)

/** Gives each value of a setup in words, undefined where it is not set. */
export function useSetupValues(): (setup: Setup & Pick<Group, 'loadChange'>) => Record<SetupKey, string | undefined> {
  const t = useText()
  const { display } = useSettings()
  const { weapons, ammunition } = useBook().file
  const changeText = useLoadChangeText()
  const [cartridges, faces, disciplines] = [useCartridges(), useTargetFaces(), useDisciplines()]
  return (s) => ({
    cartridgeId: nameOf(cartridges, s.cartridgeId),
    faceId: nameOf(faces, s.faceId),
    distance: s.distance === undefined ? undefined : shown('range', display, s.distance),
    disciplineId: nameOf(disciplines, s.disciplineId),
    weaponId: nameOf(weapons, s.weaponId),
    ammunitionId:
      [
        nameOf(ammunition, s.ammunitionId),
        s.lot && `(${t('ammunition.lot')} ${s.lot})`,
        s.loadChange && `(${changeText(s.loadChange)})`,
      ]
        .filter(Boolean)
        .join(' ') || undefined,
  })
}

/** Gives what a setup says in one line: cartridge, face, distance, discipline, weapon and ammunition, as far as they are set; `noFace` stands for a face that is not, and `distance` for its distance. */
export function useSetupText(): (
  setup: Setup & Pick<Group, 'loadChange'>,
  noFace?: string,
  distance?: string,
) => string {
  const valuesOf = useSetupValues()
  return (setup, noFace, distance) => {
    const s = valuesOf(setup)
    return [s.cartridgeId, s.faceId ?? noFace, distance ?? s.distance, s.disciplineId, s.weaponId, s.ammunitionId]
      .filter(Boolean)
      .join(' · ')
  }
}

/** The words of a group in one line, what tells it from the others first: the end may be cut. */
export const groupLine = (
  s: Partial<Record<SetupKey, string | undefined>>,
  loadChange?: string,
  noFace?: string,
): string =>
  [loadChange, s.ammunitionId, s.cartridgeId, s.distance, s.faceId ?? noFace, s.disciplineId, s.weaponId]
    .filter(Boolean)
    .join(' · ')

/** {@link useSetupText} in the order of {@link groupLine}. */
export function useGroupLine(): ReturnType<typeof useSetupText> {
  const valuesOf = useSetupValues()
  const changeText = useLoadChangeText()
  return ({ loadChange, ...setup }, noFace, distance) => {
    const s = valuesOf(setup)
    return groupLine({ ...s, distance: distance ?? s.distance }, loadChange && changeText(loadChange), noFace)
  }
}

/** Gives what a group was shot with besides what is said above it: its face, and what holds for all groups. That is not said above where a group has none: it would look as if it had that one too. */
export function useGroupText(): (session: Session, group: Group) => string {
  const textOf = useGroupLine()
  const [noSingle, follows] = [useNoSingleText(), useFollows()]
  return (session, group) => {
    const isSaid = (key: SetupKey, shared: string | undefined) =>
      shared !== undefined && session.groups.every((g) => g[key] === shared)
    const own = {
      ...(isSaid('cartridgeId', sharedOf(session, 'cartridgeId')) && { cartridgeId: undefined }),
      ...(isSaid('weaponId', sharedOf(session, 'weaponId')) && { weaponId: undefined }),
      ...(!group.loadChange &&
        session.groups.every((g) => g.lot === group.lot) &&
        isSaid('ammunitionId', sharedOf(session, 'ammunitionId')) && { ammunitionId: undefined }),
      ...(group.disciplineId === disciplineOf(session) && { disciplineId: undefined }),
      ...(follows(session, group) && session.groups.every((g) => g.distance !== undefined) && { distance: undefined }),
      faceId: undefined,
    }
    return textOf(withSetup(group, own), undefined, noSingle(session, group))
  }
}

/** `group` without what {@link useOwnShot} says of it. */
export function withoutLoad(group: Group): Group {
  const { loadChange, ...plain } = group
  if (loadChange) return plain
  const { ammunitionId: _, lot: __, ...rest } = plain
  return rest
}

/** Gives the load or the ammunition that a group alone was shot with: it says more than the name the app gave it, but not than one of the user. */
export function useOwnShot(): (session: Session, group: Group) => string | undefined {
  const t = useText()
  const [valuesOf, changeText] = [useSetupValues(), useLoadChangeText()]
  return ({ groups }, { name, loadChange, ammunitionId, lot }) => {
    const n = Number(/\d+/.exec(name)?.[0])
    const isNamed = name !== '' && name !== t('group.defaultName', { n })
    const isShared = groups.every((g) => g.ammunitionId === ammunitionId)
    if (loadChange && !isNamed) return changeText(loadChange)
    const own = { ...(ammunitionId !== undefined && { ammunitionId }), ...(lot !== undefined && { lot }) }
    return isNamed || isShared ? undefined : valuesOf(own).ammunitionId
  }
}
