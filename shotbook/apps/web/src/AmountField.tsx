/** A size typed in one of several units, in the forms for a weapon and for ammunition. */
import { Group, NativeSelect, TextInput } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { type ReactElement, type RefObject, useRef, useState } from 'react'
import { type AmountUnit, type TypedAmount, typedAmount } from './amounts.ts'
import { readAmount } from './read-amount.ts'
import { useSettings } from './settings.tsx'

export interface Amount {
  field: RefObject<HTMLInputElement | null>
  units: readonly AmountUnit[]
  value: TypedAmount
  setValue: (value: TypedAmount) => void
  /** In SI; undefined while it is empty or wrong. */
  size: number | undefined
  error: string | undefined
}

/** A size to type, first as `stored`: one nobody touched stays as it is, however it is shown. */
export function useAmount(stored: number | undefined, units: readonly AmountUnit[]): Amount {
  const t = useText()
  const { language } = useSettings().display
  const field = useRef<HTMLInputElement>(null)
  const [first] = useState(() => typedAmount(stored, units, language))
  const [value, setValue] = useState(first)
  const { size, error } = value === first ? { size: stored, error: undefined } : readAmount(value, units, language, t)
  return { field, units, value, setValue, size, error }
}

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
  const change = (next: TypedAmount) => {
    of.setValue(next)
    onTyped(next)
  }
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
        onChange={(e) => change({ ...value, text: e.currentTarget.value })}
      />
      {others.length > 0 && (
        <NativeSelect
          w="8.5rem"
          // stands beside the field, whose label is above both
          label={'\u00a0'}
          aria-label={unitLabel}
          data={units.map((u) => u.name)}
          value={value.unit}
          onChange={(e) => change({ ...value, unit: units[e.currentTarget.selectedIndex]?.name ?? value.unit })}
        />
      )}
    </Group>
  )
}
