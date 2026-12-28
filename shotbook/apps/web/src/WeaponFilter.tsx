/** Narrows groups to those of one weapon, where they have several. */
import { NativeSelect } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { weaponOf } from '@rangefoundry/session-model'
import type { PlacedGroup } from '@rangefoundry/session-stats'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactNode, useState } from 'react'
import { useBook } from './book.tsx'

addEnglish(enWeapon)

/** Those of `placed` shot with the weapon `id`, also in a session with several; all without one. */
export const shotWith = (placed: readonly PlacedGroup[], id: string | undefined): readonly PlacedGroup[] =>
  id === undefined ? placed : placed.filter((p) => p.group.weaponId === id)

/** The weapon chosen among the `used` ones, undefined among them for a group that does not say; only one that `shows` something is offered. `inHead`: beside the title of the page. */
export function useWeaponFilter(
  used: readonly (string | undefined)[],
  shows: (id: string) => boolean = () => true,
  inHead = false,
): { id: string | undefined; name: string | undefined; select: ReactNode } {
  const t = useText()
  const { file } = useBook()
  const [picked, setPicked] = useState('')
  const ids = [...new Set(used)].filter((id) => id !== undefined)
  const choices = ids.length > 1 ? ids.filter(shows) : []
  const nameOf = (id: string) => weaponOf(file, { weaponId: id })?.name ?? id
  const id = choices.find((c) => c === picked)
  return {
    id,
    name: id === undefined ? undefined : nameOf(id),
    select: choices.length > 0 && (
      <NativeSelect
        maw={inHead ? 360 : 300}
        // beside the title its name stands before it
        {...(inHead && { styles: { root: { display: 'flex', alignItems: 'center', gap: 8 } } })}
        label={t('setup.weapon')}
        value={id ?? ''}
        onChange={(e) => setPicked(e.currentTarget.value)}
        data={[{ value: '', label: t('weapon.all') }, ...choices.map((c) => ({ value: c, label: nameOf(c) }))]}
      />
    ),
  }
}
