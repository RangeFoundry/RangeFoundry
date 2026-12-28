/** The ammunition of a group, or of all groups of a session: one of the user's own, or none. */
import { CatalogPicker, useText } from '@rangefoundry/range-ui'
import { ownAmmunition } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { OwnAmmunitionSheet } from './OwnAmmunitionSheet.tsx'
import { type OwnPickerProps, useOwnChoice } from './use-own-choice.ts'

addEnglish(enAmmunition)

/** The user's own ammunition, that used last first, and at the end the way to enter some; while none is set it says that none is needed. */
export function AmmunitionPicker(props: OwnPickerProps): ReactElement {
  const { place: _, change: __, opened: ___, ...button } = props
  const t = useText()
  const { file } = useBook()
  const textOf = useAmmunitionText()
  const [adding, setAdding] = useState(false)
  /** What was searched for in vain is most likely its name. */
  const [searched, setSearched] = useState('')
  const { value, used, pick } = useOwnChoice('ammunitionId', props)
  const offered = new Set(ownAmmunition(file))
  const records = (file.ammunition ?? [])
    // a deleted one stays where it is set
    .filter((a) => offered.has(a) || a.id === value)
    .map((a) => ({ id: a.id, name: a.name, detail: textOf(a) }))
  return (
    <>
      <CatalogPicker
        {...button}
        label={t('setup.ammunition')}
        empty={t('weapon.optional')}
        value={value}
        onChange={(id) => pick(id)}
        records={records}
        first={[{ title: t('setup.recent'), ids: used }]}
        add={{
          text: t('ammunition.add'),
          run: (query) => {
            setSearched(query)
            setAdding(true)
          },
          isLast: true,
        }}
      />
      <OwnAmmunitionSheet
        opened={adding}
        onClose={() => setAdding(false)}
        name={searched}
        onSaved={(ammunition) => pick(ammunition.id, ammunition)}
      />
    </>
  )
}
