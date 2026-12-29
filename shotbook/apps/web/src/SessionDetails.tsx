/** Date, place, weather and the setup of a session, saved as they are typed: rows that each open a sheet. */
import { Button, Group, Stack, Text, TextInput } from '@mantine/core'
import { ConditionField, outOf, Sheet, TemperatureField, unbroken, useText, ValueButton } from '@rangefoundry/range-ui'
import { sameSession } from '@rangefoundry/session-file'
import {
  disciplineOf,
  findSession,
  offered,
  type Session,
  type ShotbookFile,
  setupKeys,
  withField,
  withSetup,
} from '@rangefoundry/session-model'
import { sessionResults } from '@rangefoundry/session-stats'
import { type ReactElement, type ReactNode, useEffect, useEffectEvent, useState } from 'react'
import { type Done, useBook } from './book.tsx'
import { DateField } from './DateField.tsx'
import { type Draft, useDraft } from './draft.tsx'
import { focusTitle } from './focus-title.ts'
import { SessionDiscipline, SessionDistance, SetupBar } from './SetupBar.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { useSetupText } from './setup-text.ts'
import { useSessionDistance } from './stages.ts'
import { useSuggestions } from './suggestions.ts'
import type { Change } from './undo.tsx'
import { useUnsaved } from './unsaved.ts'
import { sharedIn } from './use-own-choice.ts'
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

/** The fields of a row in their sheet, which a page with another way to them opens without the row. */
export function DetailsSheet(props: {
  title: string
  opened: boolean
  onClose: () => void
  /** Stands beside Done, in place of what says that all is saved as it is typed. */
  note?: string | undefined
  children: ReactNode
}): ReactElement {
  const { title, opened, onClose, note, children } = props
  const t = useText()
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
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
          <Button onClick={onClose}>{t('done')}</Button>
        </Group>
      </Stack>
    </Sheet>
  )
}

/** What some fields say in one line; a tap opens them in a sheet. */
export function DetailsRow(props: {
  /** What the row shows, and its sheet holds. */
  label: string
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
  note?: string
  children: ReactNode
}): ReactElement {
  const { label, value, suggestion, mark, id, onConfirm, empty, twoLines, action, children } = props
  const { onClosing = (go) => go(), note } = props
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
      <DetailsSheet title={label} opened={open} onClose={close} note={note}>
        {children}
      </DetailsSheet>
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

/** `session` whose groups have only what all of them have of the cartridge, the weapon and the ammunition, to name nothing as that of all which some have not. */
export function withCommon(session: Session): Session {
  const mixed = (['cartridgeId', 'weaponId', 'ammunitionId'] as const).filter(
    (key) => new Set(session.groups.map((g) => g[key])).size > 1,
  )
  const none = Object.fromEntries(mixed.map((key) => [key, undefined]))
  return { ...session, groups: session.groups.map((g) => withSetup(g, none)) }
}

/** The fields of the sheet for all groups. Once that closes, by whatever way, one Undo takes back all that was changed in it, and says how that changed the score. */
function SharedFields(props: { session: Session; change: Change<Session> }): ReactElement {
  const { session } = props
  const t = useText()
  const { offerUndo } = useBook()
  const { display } = useSettings()
  const { faces, disciplines, cartridges } = useScoring()
  const { from, suggested } = useSuggestions()(session)
  const [opened] = useState(session)
  /** The scores, those of a stage that counts twice left out; undefined until the catalogue is there. */
  const scoresIn = (file: ShotbookFile, of: Session): string | undefined => {
    if (!faces || !disciplines) return undefined
    const { results } = sessionResults(file, of, { faces, disciplines, cartridges })
    const scores = results.flatMap((r) =>
      r.stageOf === undefined ? (outOf({ ...r, max: undefined }, display, t) ?? []) : [],
    )
    return scores.join(' · ') || '–'
  }
  // what is typed and not set yet is set as the sheet closes, so only the book has the file with it
  const onClosed = useEffectEvent(() =>
    offerUndo(opened, (before, now): Done | undefined => {
      const [was, is] = [findSession(before, opened.id), findSession(now, opened.id)]
      if (!was || !is || is.groups.length === 0 || sameSession(was, is)) return undefined
      const [old, score] = [scoresIn(before, was), scoresIn(now, is)]
      const rescored = old !== undefined && score !== undefined && old !== score
      const text = [t('session.sharedChanged'), rescored && t('session.rescored', { from: old, to: score })]
      return { text: text.filter(Boolean).join(' '), action: t('undo'), focus: focusTitle }
    }),
  )
  useEffect(() => () => onClosed(), [])
  const shared = sharedIn(session, opened)
  // the notice would lie behind the sheet
  const change: Change<Session> = (edit) => props.change(edit)
  const parts = { session, from, change, opened }
  return (
    <>
      <SessionDiscipline {...parts} suggested={suggested} />
      {session.groups.length > 1 && <Text size="sm">{t('session.sharedOwn')}</Text>}
      <SessionDistance {...parts} suggested={suggested} />
      <SetupBar
        {...parts}
        suggested={offered(suggested, {
          leftOpen: ['distance', 'disciplineId', ...setupKeys.filter((key) => shared[key] !== undefined)],
        })}
      />
    </>
  )
}

/** What holds for all groups of the session, which its user changes here for all that have no value of their own. `leavesOut`: the discipline is said beside it. */
export function SharedSetup(props: { session: Session; change: Change<Session>; leavesOut: boolean }): ReactElement {
  const { session, leavesOut, change } = props
  const t = useText()
  const textOf = useSetupText()
  const inWords = useSessionDistance()(session)
  const { cartridgeId, weaponId, ammunitionId, lot: shared } = sharedIn(withCommon(session))
  // one that not all groups have stands at each
  const lot = session.groups.every((g) => g.lot === shared) ? shared : undefined
  const disciplineId = leavesOut ? undefined : disciplineOf(session)
  return (
    <DetailsRow
      label={t('session.shared')}
      value={unbroken(
        textOf(withSetup({}, { cartridgeId, weaponId, ammunitionId, lot, disciplineId }), undefined, inWords),
      )}
      empty={[t('setup.cartridge'), t('setup.distance'), t('setup.weapon'), t('setup.ammunition')].join(', ')}
      twoLines
      action={t('edit')}
    >
      <SharedFields session={session} change={change} />
    </DetailsRow>
  )
}
