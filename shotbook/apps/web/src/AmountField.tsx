/** A size typed in one of several units, in the forms for a weapon and for ammunition. */
import { Group, NativeSelect, TextInput } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { si } from '@rangefoundry/units'
import { type ReactElement, type RefObject, useRef, useState } from 'react'
import { type AmountUnit, type TypedAmount, typedAmount } from './amounts.ts'
import { readAmount } from './read-amount.ts'
import { useSettings } from './settings.tsx'

export interface Amount {
  field: RefObject<HTMLInputElement | null>
  units: readonly AmountUnit[]
  value: TypedAmount
  setText: (text: string) => TypedAmount
  /** Takes a size in SI in place of what is there, as if it were the stored one. */
  setSize: (size: number | undefined) => void
  /** Gives what is typed in the other unit now, nothing where the size stays the stored one. */
  setUnit: (unit: string) => TypedAmount | undefined
  /** In SI; undefined while it is empty or wrong. */
  size: number | undefined
  error: string | undefined
}

/** A size to type, shown `first` as it is stored: one nobody touched stays as it is, in whatever unit it is shown. A number just typed keeps its digits in another unit. */
export function useAmount(first: number | undefined, units: readonly AmountUnit[]): Amount {
  const t = useText()
  const { language } = useSettings().display
  const field = useRef<HTMLInputElement>(null)
  const [stored, setStored] = useState(first)
  const [value, setValue] = useState(() => typedAmount(stored, units, language))
  const [isTyped, setTyped] = useState(false)
  const { size, error } = isTyped ? readAmount(value, units, language, t) : { size: stored, error: undefined }
  const setText = (text: string) => {
    const next = { ...value, text }
    setValue(next)
    setTyped(true)
    return next
  }
  const setSize = (next: number | undefined) => {
    setStored(next)
    setValue(typedAmount(next, units, language))
    setTyped(false)
  }
  const setUnit = (unit: string) => {
    const next = isTyped ? { ...value, unit } : typedAmount(stored, units, language, unit)
    setValue(next)
    return isTyped ? next : undefined
  }
  return { field, units, value, setText, setSize, setUnit, size, error }
}

export const quantity = <K extends 'mass' | 'length' | 'angle'>(size: number | undefined) =>
  size === undefined ? undefined : si<K>(size)

/** What `amount` holds; a text that cannot be read is no number, and still the user's. */
export const heldIn = <K extends 'mass' | 'length' | 'angle'>(amount: Amount) =>
  quantity<K>(amount.error ? Number.NaN : amount.size)

export function AmountField(props: {
  of: Amount
  label: string
  unitLabel?: string
  /** What is wrong with it is said only once the user has tried to save. */
  isTried: boolean
  onTyped: (value: TypedAmount) => void
}): ReactElement {
  const { of, label, isTried, onTyped } = props
  const { units, value } = of
  const t = useText()
  const { unitLabel = t('weapon.unitOf', { what: label }) } = props
  const [only, ...others] = units
  return (
    // level with the field, whose label may take two lines, and which has its error below it
    <Group gap="xs" align={isTried && of.error ? 'flex-start' : 'flex-end'}>
      <TextInput
        ref={of.field}
        // the unit goes below it with large text
        flex="1 1 7rem"
        label={others.length > 0 ? label : `${label} (${only?.name})`}
        placeholder={t('weapon.optional')}
        autoComplete="off"
        value={value.text}
        error={isTried && of.error}
        onChange={(e) => onTyped(of.setText(e.currentTarget.value))}
      />
      {others.length > 0 && (
        <NativeSelect
          w="8.5rem"
          // stands beside the field, whose label is above both
          label={'\u00a0'}
          aria-label={unitLabel}
          data={units.map((u) => u.name)}
          value={value.unit}
          onChange={(e) => {
            const next = of.setUnit(units[e.currentTarget.selectedIndex]?.name ?? value.unit)
            if (next) onTyped(next)
          }}
        />
      )}
    </Group>
  )
}
