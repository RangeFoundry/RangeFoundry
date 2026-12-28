/** The ammunition of a group, or of all groups of a session: one of the user's own, or none. */
import { CatalogPicker, useText } from '@rangefoundry/range-ui'
import { ownAmmunition, weaponOf } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { useAmmunitionList } from './listed-ammunition.ts'
import { OwnAmmunitionSheet } from './OwnAmmunitionSheet.tsx'
import type { ListedAmmunition } from './product-lists.ts'
import { type OwnPickerProps, sharedIn, useOwnChoice } from './use-own-choice.ts'

addEnglish(enAmmunition)

/** The user's own ammunition, that used last first, then the list to copy from, and at the end the way to enter some; while none is set it says that none is needed. */
export function AmmunitionPicker(props: OwnPickerProps): ReactElement {
  const { place, change: _, opened, ...button } = props
  const t = useText()
  const { file } = useBook()
  const textOf = useAmmunitionText()
  const [adding, setAdding] = useState(false)
  /** What was searched for in vain is most likely its name. */
  const [searched, setSearched] = useState('')
  const [listed, setListed] = useState<ListedAmmunition>()
  const { value, used, pick } = useOwnChoice('ammunitionId', props)
  const shotWith = place.group ?? sharedIn(place.session, opened)
  const cartridgeId = shotWith.cartridgeId ?? weaponOf(file, shotWith)?.cartridgeId
  const list = useAmmunitionList(cartridgeId)
  const offered = new Set(ownAmmunition(file))
  const own = (file.ammunition ?? [])
    // a deleted one stays where it is set
    .filter((a) => offered.has(a) || a.id === value)
    .map((a) => ({ id: a.id, name: a.name, detail: textOf(a), own: true as const }))
  const add = (query: string, from?: ListedAmmunition) => {
    setSearched(query)
    setListed(from)
    setAdding(true)
  }
  return (
    <>
      <CatalogPicker
        {...button}
        label={t('setup.ammunition')}
        empty={t('weapon.optional')}
        value={value}
        onChange={(id) => {
          const from = list.find(id)
          if (from) add('', from)
          else pick(id)
        }}
        records={[...own, ...list.choices]}
        first={[
          { title: t('setup.recent'), ids: used },
          { title: t('ammunition.own'), ids: own.map((a) => a.id) },
          list.fits,
        ]}
        note={list.note}
        onOpen={list.onOpen}
        add={{ text: t('ammunition.add'), run: add, isLast: true }}
      />
      <OwnAmmunitionSheet
        opened={adding}
        onClose={() => setAdding(false)}
        name={searched}
        listed={listed}
        likely={cartridgeId}
        onSaved={(ammunition) => pick(ammunition.id, ammunition)}
      />
    </>
  )
}
