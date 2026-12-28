/** The factory ammunition to copy from, for the pickers that offer it. */
import { findById } from '@rangefoundry/range-catalog'
import { type Choice, type ChoiceSection, useText } from '@rangefoundry/range-ui'
import { addEnglish, enWeapon } from '@rangefoundry/shotbook-texts'
import { useMemo, useState } from 'react'
import { useAmmunitionLine } from './ammunition-text.ts'
import { recordsHook, useCartridges, useCatalogueFailed } from './catalog.ts'
import { type ListedAmmunition, loadListedAmmunition } from './product-lists.ts'

addEnglish(enWeapon)

const useListed = recordsHook(loadListedAmmunition)

/** The list as a picker takes it, with what fits `cartridgeId`; it loads once the picker opens. */
export function useAmmunitionList(cartridgeId: string | undefined): {
  choices: readonly Choice[]
  /** Those of the cartridge. */
  fits: ChoiceSection
  /** Why the list is not there. */
  note: string | undefined
  onOpen: () => void
  find: (id: string | undefined) => ListedAmmunition | undefined
} {
  const t = useText()
  const [wanted, setWanted] = useState(false)
  const listed = useListed(wanted)
  const isFailed = useCatalogueFailed(loadListedAmmunition)
  const cartridges = useCartridges()
  const lineOf = useAmmunitionLine()
  const choices = useMemo(
    () =>
      (listed ?? []).map((a): Choice => {
        const cartridge = findById(cartridges ?? [], a.cartridgeId ?? '')
        const detail = lineOf(a)
        const isFit = a.cartridgeId === cartridgeId
        // without a cartridge the common ones come first
        const common = cartridgeId === undefined ? cartridge?.common : isFit && 1
        return {
          id: a.id,
          name: a.name,
          detail,
          opensForm: true,
          aliases: [...[a.name, ...a.aliases].map((name) => `${name} ${detail}`), ...(cartridge?.aliases ?? [])],
          ...(common && { common }),
        }
      }),
    [listed, cartridges, cartridgeId, lineOf],
  )
  const fits = useMemo(() => {
    const fitting = (listed ?? []).filter((a) => cartridgeId !== undefined && a.cartridgeId === cartridgeId)
    const what = findById(cartridges ?? [], cartridgeId ?? '')?.name ?? ''
    return { title: t('setup.fits', { what }), ids: fitting.map((a) => a.id) }
  }, [listed, cartridges, cartridgeId, t])
  return {
    choices,
    fits,
    note: listed ? undefined : t(isFailed ? 'list.failed' : 'loading.shown'),
    onOpen: () => setWanted(true),
    find: (id) => findById(listed ?? [], id ?? ''),
  }
}
