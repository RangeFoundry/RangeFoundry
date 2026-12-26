/** Types the velocities of a group, several at once. */
import { Button, Stack, Textarea } from '@mantine/core'
import { type Display, twoReadings, useText } from '@rangefoundry/range-ui'
import type { Reading } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { readVelocityList, velocityRanges } from '@rangefoundry/velocity-import'
import { type ReactElement, useRef, useState } from 'react'
import { useLeaving } from './leaving.ts'
import { Confirm } from './ui.tsx'

/** A field for a list of velocities in the display unit, and a button that adds them. `finish` adds them too before it goes on, and asks only before it drops a text that cannot be read. */
export function useVelocityEntry(
  display: Display,
  onAdd: (velocities: Reading[]) => void,
): { field: ReactElement; finish: (goOn: () => void) => void } {
  const t = useText()
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const field = useRef<HTMLTextAreaElement>(null)
  const unit = display.units.velocity
  const symbol = unit.symbol === 'ft/s' ? 'ft/s' : 'm/s'
  const { values, unread, unended } = readVelocityList(text, display.language, symbol)
  const [low, high] = velocityRanges[symbol]
  const add = () => {
    onAdd(values.map((v) => ({ velocity: si(unit.toSi(v)) })))
    setText('')
  }
  const typed = values.length > 0 || unread !== undefined
  // the sheet handles Back; another way out closes it, which adds the values, and waits here for a text it cannot read
  const { leave, stay } = useLeaving(typed, () => unread !== undefined)
  const [closing, setClosing] = useState<() => void>()
  const finish = (goOn: () => void) => {
    if (unread !== undefined) return setClosing(() => goOn)
    if (values.length > 0) add()
    goOn()
  }
  const entry = (
    <Stack gap="xs">
      <Textarea
        ref={field}
        label={t('velocities.field', { unit: unit.symbol })}
        description={t('velocities.hint')}
        error={
          unread !== undefined &&
          // the last word may become one while it is typed
          !(focused && unended) &&
          (twoReadings(unread, display.language, t) ??
            t('velocities.unread', { text: unread.slice(0, 40), low, high, unit: symbol }))
        }
        autosize
        minRows={1}
        maxRows={6}
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      <Button
        h={52}
        px="xs"
        fz="lg"
        disabled={values.length === 0 || unread !== undefined}
        onClick={() => {
          add()
          field.current?.focus()
        }}
      >
        {t('import.add', { n: values.length })}
      </Button>
      <Confirm
        opened={(closing ?? leave) !== undefined}
        title={t('velocities.discard.title')}
        text={t('velocities.discard', { text: unread?.slice(0, 40) ?? '' })}
        action={t('velocities.discard.action')}
        onConfirm={() => {
          setText('')
          closing?.()
          leave?.()
        }}
        onClose={() => {
          setClosing(undefined)
          stay()
        }}
      />
    </Stack>
  )
  return { field: entry, finish }
}
