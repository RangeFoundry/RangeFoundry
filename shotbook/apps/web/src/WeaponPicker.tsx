/** The weapon of a group, or of all groups of a session: one of the user's own, or none. */
import { findById } from '@rangefoundry/range-catalog'
import { CatalogPicker, useText, type ValueButtonProps } from '@rangefoundry/range-ui'
import {
  followingIn,
  inGroup,
  type OwnWeapon,
  ownWeapons,
  recent,
  type Session,
  sharedOf,
  weaponOf,
  withAsked,
  withSetupAt,
  withShared,
} from '@rangefoundry/session-model'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { useCartridges } from './catalog.ts'
import type { Place } from './fits.ts'
import { OwnWeaponSheet } from './OwnWeaponSheet.tsx'
import type { Change } from './undo.tsx'

/** The user's own weapons, those used last first; while none is set it says that none is needed. */
export function WeaponPicker(
  props: Pick<ValueButtonProps, 'mark' | 'id'> & {
    place: Place
    /** The session when its sheet opened, as for `SetupBar`. */
    opened: Session | undefined
    /** Shown while there is no weapon, for the user to confirm. */
    suggestion: string | undefined
    change: Change<Session>
  },
): ReactElement {
  const { place, change, opened = place.session, ...button } = props
  const { session, group } = place
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const [adding, setAdding] = useState(false)
  const value = group ? group.weaponId : sharedOf(followingIn(session, opened, 'weaponId'), 'weaponId')
  const offered = new Set(ownWeapons(file))
  const records = (file.weapons ?? [])
    // a deleted one stays where it is set
    .filter((w) => offered.has(w) || w.id === value)
    .map((w) => ({ ...w, detail: findById(cartridges ?? [], w.cartridgeId ?? '')?.name }))
  const used = recent(file, (s) => [...s.groups.map((g) => g.weaponId).toReversed(), s.weaponId])
  const pick = (weaponId: string | undefined, made?: OwnWeapon) =>
    change(
      (s) => {
        if (!group) return withShared(s, 'weaponId', weaponId, opened)
        const next = withSetupAt(s, group.id, { weaponId })
        if ((made ?? weaponOf(file, { weaponId }))?.cartridgeId === undefined) return next
        // one left open is offered again, now that the weapon says it
        return inGroup(next, group.id, (g) => (g.cartridgeId === undefined ? withAsked(g, 'cartridgeId') : g))
      },
      { made },
    )
  return (
    <>
      <CatalogPicker
        {...button}
        label={t('setup.weapon')}
        empty={t('weapon.optional')}
        value={value}
        onChange={(id) => pick(id)}
        records={records}
        first={[{ title: t('setup.recent'), ids: used }]}
        add={{ text: t('weapon.add'), run: () => setAdding(true) }}
      />
      <OwnWeaponSheet
        opened={adding}
        onClose={() => setAdding(false)}
        hasNote={false}
        onSaved={(weapon) => pick(weapon.id, weapon)}
      />
    </>
  )
}
