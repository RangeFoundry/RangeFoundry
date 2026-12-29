/** The lot of the factory ammunition of the list that a group, or all groups of a session, were shot with. */
import { Autocomplete } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { isListedId, lotsOf, withLot, withSetupAt } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { type OwnPickerProps, sharedIn } from './use-own-choice.ts'

/** Offers the lots noted of it so far, and takes any other; none beside ammunition of the user's own, which has its lot itself. */
export function LotField(props: Pick<OwnPickerProps, 'place' | 'opened' | 'change'>): ReactElement | null {
  const { place, opened, change } = props
  const { session, group } = place
  const t = useText()
  const { file } = useBook()
  const { ammunitionId = '', lot: value = '' } = group ?? sharedIn(session, opened)
  if (!isListedId(ammunitionId)) return null
  const set = (lot: string) => {
    const values = { ammunitionId, lot }
    change((s) => (group ? withSetupAt(s, group.id, values) : withLot(s, values, opened)), { field: 'lot' })
  }
  return (
    <Autocomplete
      label={t('ammunition.lot')}
      placeholder={t('weapon.optional')}
      autoComplete="off"
      value={value}
      // that being typed is noted already
      data={lotsOf(file, ammunitionId).filter((lot) => lot !== value)}
      // placed on the page it would widen it on a phone, and all of the app with it
      comboboxProps={{ floatingStrategy: 'fixed' }}
      onChange={set}
      // a phone adds a space after a word
      onBlur={() => value !== value.trim() && set(value.trim())}
    />
  )
}
