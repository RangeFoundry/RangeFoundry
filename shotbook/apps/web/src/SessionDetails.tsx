/** Date, place, weather and the setup of a session, saved as they are typed: rows that each open a sheet. */
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { ConditionField, Sheet, TemperatureField, unbroken, useText, ValueButton } from '@rangefoundry/range-ui'
import {
  disciplineOf,
  offered,
  type Session,
  type Setup,
  setupKeys,
  sharedOf,
  withField,
  withSetup,
} from '@rangefoundry/session-model'
import { type ReactElement, type ReactNode, useState } from 'react'
import { DateField } from './DateField.tsx'
import { type Draft, useDraft } from './draft.tsx'
import { focusTitle } from './focus-title.ts'
import { SessionDiscipline, SessionDistance, SetupBar } from './SetupBar.tsx'
import { useSettings } from './settings.tsx'
import { useSetupText } from './setup-text.ts'
import { useSessionDistance } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import type { Change } from './undo.tsx'
import { useUnsaved } from './unsaved.ts'
import { useWeather } from './weather.ts'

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
  /** Where the suggestion comes from, or all that is suggested. */
  mark?: ReactNode
  id?: string
  onConfirm?: () => void
  /** What the row says while it is empty. */
  empty?: string
  twoLines?: boolean
  /** What a tap does, at the right. */
  action?: string
  /** Closes the sheet with `close` once nothing in it is left to save. */
  onClosing?: (close: () => void) => void
  /** Stands beside Done, in place of what says that all is saved as it is typed. */
  note?: string
  children: ReactNode
}): ReactElement {
  const { label, title = label, value, suggestion, mark, id, onConfirm, empty, twoLines, action, children } = props
  const { onClosing = (go) => go(), note } = props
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
        action={action}
        onClick={() => setOpen(true)}
        {...(onConfirm && { onConfirm })}
      />
      <Sheet title={title} opened={open} onClose={close}>
        <Stack gap="sm">
          {children}
          <Group className="sheet-foot" justify="space-between" gap="sm">
            {note === undefined ? (
              <SavedAsTyped />
            ) : (
              <Text size="sm" c="dimmed" flex="1 1 10rem">
                {note}
              </Text>
            )}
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

/** What holds for all groups of the session, which its user changes here for all that have no value of their own. `leavesOut`: the discipline is said beside it. */
export function SharedSetup(props: { session: Session; change: Change<Session>; leavesOut: boolean }): ReactElement {
  const { session, leavesOut } = props
  const t = useText()
  const textOf = useSetupText()
  const inWords = useSessionDistance()(session)
  const { from, suggested } = useSuggestions()(session)
  const [cartridgeId, weaponId] = [sharedOf(session, 'cartridgeId'), sharedOf(session, 'weaponId')]
  const shared: Setup = withSetup({}, { cartridgeId, weaponId })
  const change: Change<Session> = (edit, kind) =>
    props.change(edit, {
      ...(session.groups.length > 0 && {
        done: { text: t('session.sharedChanged'), action: t('undo'), focus: focusTitle },
      }),
      ...kind,
    })
  const parts = { session, from, change }
  return (
    <DetailsRow
      label={t('session.shared')}
      value={unbroken(
        textOf(withSetup(shared, { disciplineId: leavesOut ? undefined : disciplineOf(session) }), undefined, inWords),
      )}
      empty={[t('setup.cartridge'), t('setup.distance'), t('setup.weapon')].join(', ')}
      twoLines
      action={t('edit')}
    >
      <SessionDiscipline {...parts} suggested={suggested} />
      {session.groups.length > 1 && <Text size="sm">{t('session.sharedOwn')}</Text>}
      <SessionDistance {...parts} suggested={suggested} />
      <SetupBar
        {...parts}
        suggested={offered(suggested, {
          leftOpen: ['distance', 'disciplineId', ...setupKeys.filter((key) => shared[key] !== undefined)],
        })}
        column
      />
    </DetailsRow>
  )
}
