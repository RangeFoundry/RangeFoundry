/** What tells ammunition from other ammunition, in words. */
import { findById } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { type OwnAmmunition, ownAmmunition } from '@rangefoundry/session-model'
import { useBook } from './book.tsx'
import { useCartridges } from './catalog.ts'
import { useSizeText } from './load-text.ts'

const joined = (parts: readonly (string | undefined)[], by = ' · ') => parts.filter(Boolean).join(by)

/** Gives what tells ammunition from other of the same name: its cartridge, bullet, charge, length and lot in one line, with the primer and the case where another one has the same line. */
export function useAmmunitionText(): (ammunition: OwnAmmunition) => string {
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  const lineOf = ({ cartridgeId = '', bullet, bulletWeight, headSize, lot, load = {} }: OwnAmmunition) =>
    joined([
      findById(cartridges ?? [], cartridgeId)?.name ?? cartridgeId,
      // the size first: a name may end in a number
      joined([sizeText('bulletWeight', bulletWeight), bullet], ' '),
      sizeText('headSize', headSize),
      joined([sizeText('charge', load.charge), load.powder], ' '),
      sizeText('overallLength', load.overallLength),
      load.baseToOgive && `${t('ammunition.baseToOgive')} ${sizeText('baseToOgive', load.baseToOgive)}`,
      lot && `${t('ammunition.lot')} ${lot}`,
    ])
  return (own) => {
    const line = lineOf(own)
    const isDouble = ownAmmunition(file).some((a) => a.id !== own.id && a.name === own.name && lineOf(a) === line)
    return isDouble ? joined([line, own.load?.primer, own.load?.case]) : line
  }
}

export const weightLabel = (kind: OwnAmmunition['kind']) =>
  kind === 'pellet' ? 'ammunition.weight' : 'ammunition.bulletWeight'
