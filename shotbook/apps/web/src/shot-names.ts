/** The names of what was shot with or in, apart from the filter that lists them: the page of a session has no use for that. */
import { findById } from '@rangefoundry/range-catalog'
import { isListedId, weaponOf } from '@rangefoundry/session-model'
import type { FilterKind } from '@rangefoundry/session-stats'
import { useMemo } from 'react'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { useCartridges, useDisciplines } from './catalog.ts'
import { useIdNow } from './listed-ammunition.ts'

/** Gives the name of a weapon, an ammunition, a discipline or a cartridge that was shot, also of one that is deleted; whether it has a page; and what else tells an ammunition from one of its name. */
export function useShotNames() {
  const { file } = useBook()
  const [disciplines, cartridges] = [useDisciplines(), useCartridges()]
  const idNow = useIdNow()
  const textOf = useAmmunitionText()
  return useMemo(() => {
    const ammunitionOf = (id: string) => file.ammunition?.find((a) => idNow(a.id) === id)
    const nameOf: Record<FilterKind, (id: string) => string | undefined> = {
      discipline: (id) => findById(disciplines ?? [], id)?.name,
      weapon: (id) => weaponOf(file, { weaponId: id })?.name,
      ammunition: (id) => ammunitionOf(id)?.name,
      cartridge: (id) => findById(cartridges ?? [], id)?.name,
    }
    return {
      nameOf: (kind: FilterKind, id: string) => nameOf[kind](id) ?? id,
      // a deleted one has a page while a group names it
      hasPage: (kind: FilterKind, id: string) => isListedId(id) || nameOf[kind](id) !== undefined,
      detailOf: (id: string) => {
        const own = ammunitionOf(id)
        return own && textOf(own)
      },
    }
  }, [file, disciplines, cartridges, idNow, textOf])
}
