/** What the pickers of the user's own weapons and ammunition have in common. */
import type { ValueButtonProps } from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  followingIn,
  inGroup,
  type OwnAmmunition,
  type OwnWeapon,
  recent,
  type Session,
  type Setup,
  sharedAmmunition,
  sharedOf,
  weaponOf,
  withAsked,
  withLot,
  withSetup,
  withSetupAt,
  withShared,
} from '@rangefoundry/session-model'
import { useBook } from './book.tsx'
import type { Place } from './fits.ts'
import type { Change } from './undo.tsx'

export type OwnPickerProps = Pick<ValueButtonProps, 'mark' | 'id'> & {
  place: Place
  /** The session when its sheet opened, as for `SetupBar`. */
  opened: Session | undefined
  /** Shown while there is none, for the user to confirm. */
  suggestion: string | undefined
  change: Change<Session>
}

/** The cartridge, the weapon, the ammunition with its lot, the position and the rest of `session`, by the groups that went with it when it was `opened`. */
export const sharedIn = (session: Session, opened = session): Setup =>
  withSetup(session, {
    ...sharedAmmunition(session, opened),
    cartridgeId: sharedOf(followingIn(session, opened, 'cartridgeId'), 'cartridgeId'),
    weaponId: sharedOf(followingIn(session, opened, 'weaponId'), 'weaponId'),
    position: sharedOf(followingIn(session, opened, 'position'), 'position'),
    rest: sharedOf(followingIn(session, opened, 'rest'), 'rest'),
  })

/** What is chosen for a group, or for all groups of a session; the ids used last; and what sets another one, `made` just now, or with the `lot` suggested. */
export function useOwnChoice(
  key: 'weaponId' | 'ammunitionId',
  { place: { session, group }, opened = session, change }: OwnPickerProps,
) {
  const { file } = useBook()
  const of = (id: string | undefined) =>
    key === 'weaponId' ? weaponOf(file, { weaponId: id }) : ammunitionOf(file, { ammunitionId: id })
  return {
    value: group ? group[key] : sharedOf(followingIn(session, opened, key), key),
    used: recent(file, (s) => [...s.groups.map((g) => g[key]).toReversed(), s[key]]),
    pick: (id: string | undefined, made?: OwnWeapon | OwnAmmunition, lot?: string) =>
      change(
        (s) => {
          if (!group) {
            const shared = withShared(s, key, id, opened)
            return lot ? withLot(shared, { ammunitionId: id, lot }, opened) : shared
          }
          const next = withSetupAt(s, group.id, { [key]: id, ...(lot && { lot }) })
          if ((made ?? of(id))?.cartridgeId === undefined) return next
          // one left open is offered again, now that this says it
          return inGroup(next, group.id, (g) => (g.cartridgeId === undefined ? withAsked(g, 'cartridgeId') : g))
        },
        { made },
      ),
  }
}
