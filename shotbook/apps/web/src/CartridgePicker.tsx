/** Picks a cartridge of the catalogue; and what the pickers of the other values share with it. */
import { Text } from '@mantine/core'
import { useLocalStorage } from '@mantine/hooks'
import { findById } from '@rangefoundry/range-catalog'
import {
  CatalogPicker,
  type CatalogPickerProps,
  type ChoiceSection,
  useText,
  type ValueButtonProps,
} from '@rangefoundry/range-ui'
import { recent } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { useCartridgeChoices, useCatalogueFailed } from './catalog.ts'
import { type FitSection, type Place, useFits } from './fits.ts'
import { useSettings } from './settings.tsx'
import { AnchorLink } from './ui.tsx'

/** The ids stored, or none when the text is no list of them. */
function readIds(text: string | undefined): string[] {
  try {
    const value: unknown = JSON.parse(text ?? '[]')
    return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

/** The starred records of a kind, kept in this browser. `exact` gives those that stand now for one: its star is theirs too. */
export function useFavourites(
  kind: 'cartridge' | 'face' | 'discipline',
  exact: (id: string) => readonly string[] = () => [],
) {
  const [stored, setFavourites] = useLocalStorage<string[]>({
    key: `shotbook.favourites.${kind}`,
    defaultValue: [],
    getInitialValueInEffect: false,
    deserialize: readIds,
  })
  const favourites = stored.flatMap((id) => [...exact(id), id])
  const without = (id: string) => (x: string) => {
    const its = exact(x)
    // the others keep the star when one of them loses it
    if (its.includes(id)) return its.filter((e) => e !== id)
    return x === id ? [] : [x]
  }
  const onToggleFavourite = (id: string) =>
    setFavourites((ids) => (favourites.includes(id) ? ids.flatMap(without(id)) : [...ids, id]))
  return { favourites, onToggleFavourite }
}

export interface PickerProps extends Pick<ValueButtonProps, 'mark' | 'id'> {
  label?: string
  value: string | undefined
  onChange: (id: string | undefined) => void
  /** Shown while there is no value, for the user to confirm. */
  suggestion?: string | undefined
  /** `onChange` when absent. */
  onConfirm?: (id: string) => void
  /** Whose other values say what is listed first. */
  place: Place
}

/** What fits, then the recent choices `ids`, then what only the distance fits. */
export function sectionsFirst(fitting: FitSection[], title: string, ids: string[]): ChoiceSection[] {
  return [...fitting.filter((s) => !s.weak), { title, ids }, ...fitting.filter((s) => s.weak)]
}

export function CartridgePicker({
  place,
  ...props
}: PickerProps & Pick<CatalogPickerProps, 'top' | 'action' | 'empty'>): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { display } = useSettings()
  const favourites = useFavourites('cartridge')
  const first = sectionsFirst(
    useFits('cartridgeId', place),
    t('setup.recent'),
    recent(file, (s) => [...s.groups.map((g) => g.cartridgeId).toReversed(), s.cartridgeId]),
  )
  const records = useCartridgeChoices(display)
  const chosen = props.value === undefined ? undefined : findById(records ?? [], props.value)
  const note = chosen && (
    <Text className="link-line">
      <AnchorLink to="/library/cartridges/$cartridgeId" params={{ cartridgeId: chosen.id }}>
        {t('cartridge.open', { name: chosen.name })}
      </AnchorLink>
    </Text>
  )
  return (
    <CatalogPicker
      label={t('setup.cartridge')}
      {...props}
      {...favourites}
      note={note}
      records={records}
      failed={useCatalogueFailed()}
      first={first}
    />
  )
}
