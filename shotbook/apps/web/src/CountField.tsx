/** A whole number in a form, which may stay empty. */
import { TextInput } from '@mantine/core'
import { formatNumber, plainNumber } from '@rangefoundry/locale-format'
import { readNumber, useText } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, type RefObject, useRef, useState } from 'react'
import { useSettings } from './settings.tsx'

const most = 1_000_000

export interface Count {
  field: RefObject<HTMLInputElement | null>
  text: string
  setText: (text: string) => void
  /** Undefined while it is empty or wrong. */
  n: number | undefined
  error: string | undefined
}

export function useCount(first: number | undefined, least = 1): Count {
  const t = useText()
  const { language } = useSettings().display
  const field = useRef<HTMLInputElement>(null)
  const [text, setText] = useState(first === undefined ? '' : plainNumber(first, language))
  const isEmpty = text.trim() === ''
  const read = isEmpty ? undefined : readNumber(text, language)
  const n = read !== undefined && Number.isInteger(read) && read >= least && read <= most ? read : undefined
  const range = { min: String(least), max: formatNumber(most, 0, language) }
  return { field, text, setText, n, error: isEmpty || n !== undefined ? undefined : t('field.range', range) }
}

export function CountField(props: {
  of: Count
  label: string
  /** Stands below it. */
  about?: ReactNode
  /** What is wrong with it is said only once the user has tried to save. */
  isTried: boolean
  onTyped: () => void
}): ReactElement {
  const { of, label, about, isTried, onTyped } = props
  const t = useText()
  return (
    <TextInput
      ref={of.field}
      label={label}
      placeholder={t('weapon.optional')}
      autoComplete="off"
      inputMode="numeric"
      value={of.text}
      error={isTried && of.error}
      description={about}
      inputWrapperOrder={['label', 'input', 'error', 'description']}
      onChange={(e) => {
        of.setText(e.currentTarget.value)
        onTyped()
      }}
    />
  )
}
