/** What tells ammunition from other ammunition, in words. */
import { findById } from '@rangefoundry/range-catalog'
import type { OwnAmmunition } from '@rangefoundry/session-model'
import { useCartridges } from './catalog.ts'
import { useSizeText } from './load-text.ts'

/** Gives what tells ammunition from other of the same name: its cartridge, bullet and charge in one line. */
export function useAmmunitionText(): (ammunition: OwnAmmunition) => string {
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  // the size first: a name may end in a number
  return ({ cartridgeId = '', bullet, bulletWeight, headSize, load }) =>
    [
      findById(cartridges ?? [], cartridgeId)?.name ?? cartridgeId,
      [sizeText('bulletWeight', bulletWeight), bullet].filter(Boolean).join(' '),
      sizeText('headSize', headSize),
      [sizeText('charge', load?.charge), load?.powder].filter(Boolean).join(' '),
    ]
      .filter(Boolean)
      .join(' · ')
}

export const weightLabel = (kind: OwnAmmunition['kind']) =>
  kind === 'pellet' ? 'ammunition.weight' : 'ammunition.bulletWeight'
