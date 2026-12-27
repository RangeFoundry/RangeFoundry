/** The weapon of a group, or the one a session offers its next target: one of the user's own, or none. */
import { findById } from '@rangefoundry/range-catalog'
import { CatalogPicker, useText, type ValueButtonProps } from '@rangefoundry/range-ui'
import {
  inGroup,
  ownWeapons,
  recent,
  type Session,
  weaponOf,
  withAsked,
  withSetup,
  withSetupAt,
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
    /** Shown while there is no weapon, for the user to confirm. */
    suggestion: string | undefined
    change: Change<Session>
  },
): ReactElement {
  const { place, change, ...button } = props
  const { session, group } = place
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const [adding, setAdding] = useState(false)
  const { weaponId: value } = group ?? session
  const offered = new Set(ownWeapons(file))
  const records = (file.weapons ?? [])
    // a deleted one stays where it is set
    .filter((w) => offered.has(w) || w.id === value)
    .map((w) => ({ ...w, detail: findById(cartridges ?? [], w.cartridgeId ?? '')?.name }))
  const used = recent(file, (s) => [...s.groups.map((g) => g.weaponId).toReversed(), s.weaponId])
  const pick = (weaponId: string | undefined, weapon = weaponOf(file, { weaponId })) =>
    change((s) => {
      if (!group) return withSetup(s, { weaponId })
      const next = withSetupAt(s, group.id, { weaponId })
      if (weapon?.cartridgeId === undefined) return next
      // one left open is offered again, now that the weapon says it
      return inGroup(next, group.id, (g) => (g.cartridgeId === undefined ? withAsked(g, 'cartridgeId') : g))
    })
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
