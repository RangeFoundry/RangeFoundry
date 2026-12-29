/** The weapon of a group, or of all groups of a session: one of the user's own, or none. */
import { findById } from '@rangefoundry/range-catalog'
import { CatalogPicker, useText } from '@rangefoundry/range-ui'
import { ownWeapons } from '@rangefoundry/session-model'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { useCartridges } from './catalog.ts'
import { type ListedGun, useGunList } from './listed-guns.ts'
import { OwnWeaponSheet } from './OwnWeaponSheet.tsx'
import { type OwnPickerProps, useOwnChoice } from './use-own-choice.ts'

addEnglish(enWeapon)

/** The user's own weapons, those used last first, then the list to copy from, and at the end the way to enter one; while none is set it says that none is needed. */
export function WeaponPicker(props: OwnPickerProps): ReactElement {
  const { place: _, change: __, opened: ___, ...button } = props
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const [adding, setAdding] = useState(false)
  /** What was searched for in vain is most likely its name. */
  const [searched, setSearched] = useState('')
  const [listed, setListed] = useState<ListedGun>()
  const list = useGunList()
  const { value, used, pick } = useOwnChoice('weaponId', props)
  const offered = new Set(ownWeapons(file))
  const own = (file.weapons ?? [])
    // a deleted one stays where it is set
    .filter((w) => offered.has(w) || w.id === value)
    .map((w) => ({
      id: w.id,
      name: w.name,
      detail: findById(cartridges ?? [], w.cartridgeId ?? '')?.name,
      own: true as const,
    }))
  const add = (query: string, from?: ListedGun) => {
    setSearched(query)
    setListed(from)
    setAdding(true)
  }
  return (
    <>
      <CatalogPicker
        {...button}
        label={t('setup.weapon')}
        empty={t('weapon.optional')}
        value={value}
        onChange={(id) => {
          const gun = list.find(id)
          if (gun) add('', gun)
          else pick(id)
        }}
        records={[...own, ...list.choices]}
        first={[
          { title: t('setup.recent'), ids: used },
          { title: t('weapon.own'), ids: own.map((w) => w.id) },
        ]}
        note={list.note}
        onOpen={list.onOpen}
        add={{ text: t('weapon.add'), run: add, isLast: true, takesName: true }}
      />
      <OwnWeaponSheet
        opened={adding}
        onClose={() => setAdding(false)}
        name={searched}
        listed={listed}
        hasNote={false}
        onSaved={(weapon) => pick(weapon.id, weapon)}
      />
    </>
  )
}
