/** What tells ammunition from other ammunition, in words. */
import { findById } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { isListedId, type OwnAmmunition, ownAmmunition } from '@rangefoundry/session-model'
import { useCallback } from 'react'
import { useBook } from './book.tsx'
import { useCartridges } from './catalog.ts'
import { useSizeText } from './load-text.ts'

const joined = (parts: readonly (string | undefined)[], by = ' · ') => parts.filter(Boolean).join(by)

/** Gives its cartridge, bullet, charge, length and lot in one line. */
export function useAmmunitionLine(): (ammunition: Omit<OwnAmmunition, 'id'>) => string {
  const t = useText()
  const cartridges = useCartridges()
  const sizeText = useSizeText()
  return useCallback(
    ({ cartridgeId = '', bullet, bulletWeight, headSize, lot, load = {} }) =>
      joined([
        findById(cartridges ?? [], cartridgeId)?.name ?? cartridgeId,
        // the size first: a name may end in a number
        joined([sizeText('bulletWeight', bulletWeight), bullet], ' '),
        sizeText('headSize', headSize),
        joined([sizeText('charge', load.charge), load.powder], ' '),
        sizeText('overallLength', load.overallLength),
        load.baseToOgive && `${t('ammunition.baseToOgive')} ${sizeText('baseToOgive', load.baseToOgive)}`,
        lot && `${t('ammunition.lot')} ${lot}`,
      ]),
    [cartridges, sizeText, t],
  )
}

/** Gives what tells ammunition from other of the same name: its line, with the primer and the case where another one has the same, and that it is the user's where one of the list has. */
export function useAmmunitionText(): (ammunition: OwnAmmunition) => string {
  const t = useText()
  const { file } = useBook()
  const lineOf = useAmmunitionLine()
  return useCallback(
    (own) => {
      const line = lineOf(own)
      const isLike = (a: OwnAmmunition) => a.id !== own.id && a.name === own.name && lineOf(a) === line
      const isOfBoth = !isListedId(own.id) && file.ammunition?.some((a) => isListedId(a.id) && isLike(a))
      const isDouble = ownAmmunition(file).some(isLike)
      return joined([
        line,
        ...(isDouble ? [own.load?.primer, own.load?.case] : []),
        isOfBoth ? t('library.yours') : undefined,
      ])
    },
    [file, lineOf, t],
  )
}

export const weightLabel = (kind: OwnAmmunition['kind']) =>
  kind === 'pellet' ? 'ammunition.weight' : 'ammunition.bulletWeight'
