/** Narrows groups to those of one weapon or one ammunition, where they have several. */
import { NativeSelect } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { ammunitionOf, weaponOf } from '@rangefoundry/session-model'
import type { ShotGroup } from '@rangefoundry/session-stats'
import { addEnglish, enAmmunition, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactNode, useState } from 'react'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'

addEnglish(enAmmunition)
addEnglish(enWeapon)

export type OwnKey = 'weaponId' | 'ammunitionId'

const texts = {
  weaponId: { label: 'setup.weapon', all: 'weapon.all' },
  ammunitionId: { label: 'setup.ammunition', all: 'ammunition.all' },
} as const

/** Those of `groups` shot with the weapon or the ammunition `id`, also in a session with several; all without one. */
export const shotWith = <T extends ShotGroup>(
  groups: readonly T[],
  key: OwnKey,
  id: string | undefined,
): readonly T[] => (id === undefined ? groups : groups.filter((p) => p.group[key] === id))

/** The weapon or the ammunition chosen among the `used` ones, undefined among them for a group that does not say; only one that `shows` something is offered. `inHead`: beside the title of the page. */
export function useOwnFilter(
  key: OwnKey,
  used: readonly (string | undefined)[],
  shows: (id: string) => boolean = () => true,
  inHead = false,
): { id: string | undefined; name: string | undefined; select: ReactNode } {
  const t = useText()
  const { file } = useBook()
  const textOf = useAmmunitionText()
  const [picked, setPicked] = useState('')
  const ids = [...new Set(used)].filter((id) => id !== undefined)
  const choices = ids.length > 1 ? ids.filter(shows) : []
  const loaded = (id: string) => (key === 'ammunitionId' ? ammunitionOf(file, { ammunitionId: id }) : undefined)
  const nameOf = (id: string) => (loaded(id) ?? weaponOf(file, { weaponId: id }))?.name ?? id
  /** With what tells ammunition from another of its name. */
  const labelOf = (id: string) => {
    const [name, own] = [nameOf(id), loaded(id)]
    return own && choices.some((c) => c !== id && nameOf(c) === name) ? `${name} (${textOf(own)})` : name
  }
  const id = choices.find((c) => c === picked)
  return {
    id,
    name: id === undefined ? undefined : nameOf(id),
    select: choices.length > 0 && (
      <NativeSelect
        maw={inHead ? 360 : 300}
        // beside the title its name stands before it
        {...(inHead && { styles: { root: { display: 'flex', alignItems: 'center', gap: 8 } } })}
        label={t(texts[key].label)}
        value={id ?? ''}
        onChange={(e) => setPicked(e.currentTarget.value)}
        data={[{ value: '', label: t(texts[key].all) }, ...choices.map((c) => ({ value: c, label: labelOf(c) }))]}
      />
    ),
  }
}
