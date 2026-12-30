/** A day picked in a calendar in the language of the app. */
import '@mantine/dates/styles.css'
import { DatePickerInput } from '@mantine/dates'
import { dayText } from '@rangefoundry/locale-format'
import { useText, useWindow } from '@rangefoundry/range-ui'
import dayjs from 'dayjs'
import cs from 'dayjs/locale/cs'
import de from 'dayjs/locale/de'
import es from 'dayjs/locale/es'
import fr from 'dayjs/locale/fr'
import it from 'dayjs/locale/it'
import pl from 'dayjs/locale/pl'
import sv from 'dayjs/locale/sv'
import { type ReactElement, useRef, useState } from 'react'
import { useSettings } from './settings.tsx'

// month and day names; English is built in, and the calendar's week starts on Monday, as in all eight languages
for (const locale of [cs, de, es, fr, it, pl, sv]) dayjs.locale(locale, undefined, true)

/** `label` says what day it is, that of the session unless given. */
export function DateField(props: {
  value: string | undefined
  onChange: (day: string) => void
  label?: string
}): ReactElement {
  const { value = '', onChange } = props
  const t = useText()
  const { label = t('session.date') } = props
  const { display } = useSettings()
  const day = dayText(value, display.language)
  const [open, setOpen] = useState(false)
  // the calendar cannot be closed from outside: a new one is closed
  const [round, setRound] = useState(0)
  const button = useRef<HTMLButtonElement>(null)
  useWindow(open, () => {
    setOpen(false)
    setRound((n) => n + 1)
    requestAnimationFrame(() => button.current?.focus())
  })
  return (
    <DatePickerInput
      key={round}
      ref={button}
      popoverProps={{
        onOpen: () => setOpen(true),
        onClose: () => setOpen(false),
        // where a month fits neither above nor below the date, it slides over it rather than out of the window
        middlewares: { shift: { crossAxis: true } },
      }}
      label={label}
      // a button takes its name from the label alone, without the day
      aria-label={`${label}: ${day}`}
      {...(value === '' && { placeholder: t('weapon.optional') })}
      size="md"
      locale={display.language}
      valueFormatter={() => day}
      maxLevel="year"
      hideOutsideDates
      getDayProps={(d) => (d === value ? { 'aria-pressed': true } : {})}
      ariaLabels={{
        previousMonth: t('date.previousMonth'),
        nextMonth: t('date.nextMonth'),
        previousYear: t('date.previousYear'),
        nextYear: t('date.nextYear'),
      }}
      value={value || null}
      onChange={(next) => next && onChange(next)}
    />
  )
}
