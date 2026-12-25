/** Date, place, weather and the next setup of a session, saved as they are typed: rows that each open a sheet. */
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import {
  ConditionField,
  conditionText,
  Sheet,
  shownTo,
  TemperatureField,
  useText,
  ValueButton,
} from '@rangefoundry/range-ui'
import { nextSetup, type Session, suggestionsFor, withField, withSetup } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import { useBook } from './book.tsx'
import { useDisciplines } from './catalog.ts'
import { DateField } from './DateField.tsx'
import { SetupBar } from './SetupBar.tsx'
import { useSettings } from './settings.tsx'
import { useSetupText } from './setup-text.ts'
import { useUnsaved } from './unsaved.ts'

interface DetailsProps {
  session: Session
  edit: (change: (s: Session) => Session) => void
}

/** When and where it was. */
function PlaceFields({ session, edit }: DetailsProps): ReactElement {
  const t = useText()
  return (
    <>
      <DateField value={session.date} onChange={(date) => edit((s) => ({ ...s, date }))} />
      <TextInput
        label={t('session.place')}
        value={session.place ?? ''}
        onChange={(e) => {
          // the value, not the event: an edit may run after it, when its currentTarget is null
          const { value } = e.currentTarget
          edit((s) => withField(s, 'place', value))
        }}
      />
    </>
  )
}

function ConditionFields({ session, edit }: DetailsProps): ReactElement {
  const { display } = useSettings()
  const conditions = session.conditions ?? {}
  const setCondition = <K extends keyof typeof conditions>(key: K, value: (typeof conditions)[K] | undefined) =>
    edit((s) => {
      const next = withField(s.conditions ?? {}, key, value)
      return withField(s, 'conditions', Object.keys(next).length > 0 ? next : undefined)
    })
  return (
    <>
      <TemperatureField
        value={conditions.temperature}
        onChange={(v) => setCondition('temperature', v)}
        display={display}
      />
      <ConditionField kind="light" value={conditions.light} onChange={(v) => setCondition('light', v)} />
      <ConditionField kind="wind" value={conditions.wind} onChange={(v) => setCondition('wind', v)} />
    </>
  )
}

/** Says that there is no need to save, but for a group that is in no file yet. */
export function SavedAsTyped(): ReactElement {
  const t = useText()
  const isSaved = useUnsaved() === undefined
  return (
    <Text size="sm" c="dimmed" flex="1 1 10rem">
      {isSaved && t('group.details.saved')}
    </Text>
  )
}

/** What some fields say in one line; a tap opens them in a sheet. */
export function DetailsRow(props: {
  /** What the row shows. */
  label: string
  /** What its sheet holds, when that is more. */
  title?: string
  value: string
  suggestion?: string
  onConfirm?: () => void
  /** What the row says while it is empty. */
  empty?: string
  twoLines?: boolean
  /** Closes the sheet with `close` once nothing in it is left to save. */
  onClosing?: (close: () => void) => void
  children: ReactNode
}): ReactElement {
  const { label, title = label, value, suggestion, onConfirm, empty, twoLines, children } = props
  const { onClosing = (go) => go() } = props
  const t = useText()
  const [open, setOpen] = useState(false)
  const close = () => onClosing(() => setOpen(false))
  return (
    <>
      <ValueButton
        label={label}
        value={value || undefined}
        suggestion={suggestion || undefined}
        partly
        empty={empty}
        twoLines={twoLines}
        onClick={() => setOpen(true)}
        {...(onConfirm && { onConfirm })}
      />
      <Sheet title={title} opened={open} onClose={close}>
        <Stack gap="sm">
          {children}
          <Group justify="space-between" gap="sm">
            <SavedAsTyped />
            <Button onClick={close}>{t('done')}</Button>
          </Group>
        </Stack>
      </Sheet>
    </>
  )
}

/** Where the session was, and its weather, the same on the session and on each group. */
export function PlaceAndWeather({ session, edit }: DetailsProps): ReactElement {
  const t = useText()
  return (
    <DetailsRow
      label={t('session.placeAndWeather')}
      value={[session.place, useWeather(session)].filter(Boolean).join(' · ')}
      empty={t('session.placeAndWeather.add')}
    >
      <PlaceFields session={session} edit={edit} />
      <ConditionFields session={session} edit={edit} />
    </DetailsRow>
  )
}

/** The conditions of `session` in one line. */
function useWeather({ conditions }: Session): string {
  const t = useText()
  const { display } = useSettings()
  const { temperature, wind, light } = conditions ?? {}
  const windText = conditionText('wind', wind, t)
  return [
    temperature !== undefined && shownTo('temperature', display, temperature, 0),
    windText && `${t('session.wind')}: ${windText}`,
    conditionText('light', light, t),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What the next target of the session is offered, which its user changes here or on the last group. */
export function NextSetup({ session, edit }: DetailsProps): ReactElement {
  const t = useText()
  const { file } = useBook()
  const suggested = suggestionsFor(file, session, undefined, useDisciplines())
  const offered = nextSetup(session)
  return (
    <DetailsRow label={t('session.next')} value={useSetupText()(offered)}>
      <SetupBar
        session={withSetup(session, offered)}
        suggested={suggested}
        // the values that are not touched stay with the one that is
        change={(next) => edit((s) => next(withSetup(s, nextSetup(s))))}
        column
      />
    </DetailsRow>
  )
}
