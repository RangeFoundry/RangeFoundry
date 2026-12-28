/** The weapon of a group, or of all groups of a session: one of the user's own, or none. */
import { findById } from '@rangefoundry/range-catalog'
import { CatalogPicker, useText } from '@rangefoundry/range-ui'
import { ownWeapons } from '@rangefoundry/session-model'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { useCartridges } from './catalog.ts'
import { OwnWeaponSheet } from './OwnWeaponSheet.tsx'
import { type OwnPickerProps, useOwnChoice } from './use-own-choice.ts'

/** The user's own weapons, those used last first; while none is set it says that none is needed. */
export function WeaponPicker(props: OwnPickerProps): ReactElement {
  const { place: _, change: __, opened: ___, ...button } = props
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const [adding, setAdding] = useState(false)
  const { value, used, pick } = useOwnChoice('weaponId', props)
  const offered = new Set(ownWeapons(file))
  const records = (file.weapons ?? [])
    // a deleted one stays where it is set
    .filter((w) => offered.has(w) || w.id === value)
    .map((w) => ({ ...w, detail: findById(cartridges ?? [], w.cartridgeId ?? '')?.name }))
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
