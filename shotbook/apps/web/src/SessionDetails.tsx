/** Date, place, weather and the next setup of a session, saved as they are typed: rows that each open a sheet. */
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import {
  ConditionField,
  colon,
  conditionText,
  type Display,
  rounded,
  Sheet,
  shownTo,
  TemperatureField,
  useText,
  ValueButton,
} from '@rangefoundry/range-ui'
import { offered, type Session, type SetupKey, withField, withSetup } from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import { DateField } from './DateField.tsx'
import { type Draft, useDraft } from './draft.tsx'
import { SetupBar } from './SetupBar.tsx'
import { useSettings } from './settings.tsx'
import { useSetupMarks, useSetupText } from './setup-text.ts'
import { useSuggestions } from './suggestions.ts'
import type { Change } from './undo.tsx'
import { useUnsaved } from './unsaved.ts'

interface DetailsProps {
  session: Session
  edit: Change<Session>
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
          edit((s) => withField(s, 'place', value), { field: 'place' })
        }}
      />
    </>
  )
}

function ConditionFields({ session, edit, setDraft }: DetailsProps & { setDraft: (draft: Draft | undefined) => void }) {
  const { display } = useSettings()
  const conditions = session.conditions ?? {}
  const setCondition = <K extends keyof typeof conditions>(key: K, value: (typeof conditions)[K] | undefined) =>
    edit(
      (s) => {
        const next = withField(s.conditions ?? {}, key, value)
        return withField(s, 'conditions', Object.keys(next).length > 0 ? next : undefined)
      },
      { field: key },
    )
  return (
    <>
      <TemperatureField
        value={conditions.temperature}
        onChange={(v) => setCondition('temperature', v)}
        onRefused={(isRefused) => setDraft(isRefused ? {} : undefined)}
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
  /** Where the suggestion comes from. */
  mark?: string
  id?: string
  onConfirm?: () => void
  /** What the row says while it is empty. */
  empty?: string
  twoLines?: boolean
  /** Closes the sheet with `close` once nothing in it is left to save. */
  onClosing?: (close: () => void) => void
  children: ReactNode
}): ReactElement {
  const { label, title = label, value, suggestion, mark, id, onConfirm, empty, twoLines, children } = props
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
        mark={mark}
        id={id}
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
  const { setDraft, finish, question } = useDraft()
  return (
    <DetailsRow
      label={t('session.placeAndWeather')}
      value={[session.place, useWeather(session)].filter(Boolean).join(' · ')}
      empty={t('session.placeAndWeather.add')}
      onClosing={finish}
    >
      <PlaceFields session={session} edit={edit} />
      <ConditionFields session={session} edit={edit} setDraft={setDraft} />
      {question}
    </DetailsRow>
  )
}

/** A temperature as it was typed: with a tenth only where it has one. */
function temperatureText(kelvin: number, d: Display): string {
  const isWhole = Number.isInteger(rounded(d.units.temperature.fromSi(kelvin), 1))
  return shownTo('temperature', d, kelvin, isWhole ? 0 : 1)
}

/** The conditions of `session` in one line. */
function useWeather({ conditions }: Session): string {
  const t = useText()
  const { display } = useSettings()
  const { temperature, wind, light } = conditions ?? {}
  const windText = conditionText('wind', wind, t)
  return [
    temperature !== undefined && temperatureText(temperature, display),
    windText && `${t('session.wind')}${colon(t)}${windText}`,
    conditionText('light', light, t),
  ]
    .filter(Boolean)
    .join(' · ')
}

/** What the next target of the session is offered, which its user changes here or on the last group. */
export function NextSetup({ session, edit }: DetailsProps): ReactElement {
  const t = useText()
  const textOf = useSetupText()
  const { from, suggested: all } = useSuggestions()(session)
  // these are of all targets, and set above them
  const besides = { leftOpen: ['distance', 'disciplineId'] as SetupKey[] }
  const suggestions = { from, suggested: offered(all, besides) }
  const { suggested } = suggestions
  const value = textOf(offered(session, besides))
  return (
    <DetailsRow
      label={t('session.next')}
      value={value}
      suggestion={textOf(suggested)}
      mark={useSetupMarks()(suggestions, !value)}
      twoLines={textOf(suggested) !== ''}
      onConfirm={() => edit((s) => withSetup(s, suggested))}
    >
      <SetupBar session={session} {...suggestions} change={edit} column />
    </DetailsRow>
  )
}
