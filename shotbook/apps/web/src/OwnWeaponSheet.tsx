/** Entering, changing and deleting a weapon of the user's own. */
import { Button, Group, NativeSelect, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import {
  maxNameLength,
  newId,
  newSession,
  type OwnWeapon,
  withField,
  withOwnWeapon,
  withoutOwnWeapon,
} from '@rangefoundry/session-model'
import { addEnglish, enFace, enWeapon } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, type ReactElement, type Ref, useRef, useState } from 'react'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { focusTitle } from './focus-title.ts'
import { useSettings } from './settings.tsx'
import { clickUnitNames, readClick, type TypedClick, typedClick } from './sight.ts'
import { Confirm } from './ui.tsx'

addEnglish(enFace)
addEnglish(enWeapon)

/** Its cartridge goes with nothing else set. */
const nowhere = { session: newSession('') }

/** What one click of the sight moves the hits by, in the unit its maker names. */
function ClickField(props: {
  ref: Ref<HTMLInputElement>
  value: TypedClick
  error: string | undefined
  onChange: (value: TypedClick) => void
}): ReactElement {
  const { ref, value, error, onChange } = props
  const t = useText()
  return (
    <Group gap="xs" align="flex-start">
      <TextInput
        ref={ref}
        // the unit goes below it with large text
        flex="1 1 7rem"
        label={t('weapon.click')}
        placeholder={t('weapon.optional')}
        autoComplete="off"
        value={value.text}
        error={error}
        onChange={(e) => onChange({ ...value, text: e.currentTarget.value })}
      />
      <NativeSelect
        w="8.5rem"
        // stands beside the field, whose label is above both
        label={'\u00a0'}
        aria-label={t('weapon.clickUnit')}
        data={[...clickUnitNames]}
        value={value.unit}
        onChange={(e) => onChange({ ...value, unit: clickUnitNames[e.currentTarget.selectedIndex] ?? value.unit })}
      />
    </Group>
  )
}

function WeaponForm(props: {
  weapon: OwnWeapon | undefined
  hasNote: boolean
  onTyped: () => void
  onSave: (weapon: Omit<OwnWeapon, 'id'>) => void
}): ReactElement {
  const { weapon, hasNote, onTyped, onSave } = props
  const t = useText()
  const [draft, setDraft] = useState<Omit<OwnWeapon, 'id'>>(() => weapon ?? { name: '' })
  const [tried, setTried] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const { display } = useSettings()
  const [first] = useState(() => typedClick(weapon?.click, display))
  const [click, setClick] = useState(first)
  const clickField = useRef<HTMLInputElement>(null)
  const change = (next: typeof draft) => {
    setDraft(next)
    onTyped()
  }
  const name = draft.name.trim()
  // one nobody touched stays as it is, however it is shown
  const read = click === first ? { click: weapon?.click, error: undefined } : readClick(click, display.language, t)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (name && !read.error)
      return onSave(withField(withField({ ...draft, name }, 'notes', draft.notes?.trim()), 'click', read.click))
    setTried(true)
    const wrong = name ? clickField : field
    wrong.current?.focus()
  }
  return (
    <form noValidate onSubmit={save}>
      <Stack gap="sm">
        <TextInput
          ref={field}
          data-autofocus
          label={t('session.name')}
          value={draft.name}
          maxLength={maxNameLength}
          autoComplete="off"
          error={tried && !name && t('field.missing')}
          onChange={(e) => change({ ...draft, name: e.currentTarget.value })}
        />
        <CartridgePicker
          place={nowhere}
          value={draft.cartridgeId}
          empty={t('weapon.optional')}
          onChange={(id) => change(withField(draft, 'cartridgeId', id))}
        />
        <ClickField
          ref={clickField}
          value={click}
          error={tried ? read.error : undefined}
          onChange={(next) => {
            setClick(next)
            onTyped()
          }}
        />
        {hasNote && (
          <Textarea
            label={t('weapon.notes')}
            size="md"
            autosize
            minRows={1}
            value={draft.notes ?? ''}
            onChange={(e) => change(withField(draft, 'notes', e.currentTarget.value))}
          />
        )}
        <Group className="sheet-foot" grow>
          <Button className="words-wrap" type="submit">
            {t('weapon.save')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

/** The sheet for a new weapon, or to change `weapon`; `onSaved` gets it as it is kept. */
export function OwnWeaponSheet(props: {
  opened: boolean
  onClose: () => void
  weapon?: OwnWeapon
  /** Off where a weapon is only to be chosen: its page has the note. */
  hasNote?: boolean
  onSaved?: (weapon: OwnWeapon) => void
}): ReactElement {
  const { opened, onClose, weapon, hasNote = true, onSaved } = props
  const t = useText()
  const { update } = useBook()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState(false)
  const close = () => {
    setTyped(false)
    onClose()
  }
  return (
    <>
      <Sheet
        title={t(weapon ? 'weapon.edit' : 'weapon.add')}
        opened={opened}
        onClose={() => (typed ? setAsking(true) : close())}
        closeOnEscape={!asking}
        // one tap beside it is soon done, and no wish to stop
        closeOnClickOutside={false}
      >
        <WeaponForm
          weapon={weapon}
          hasNote={hasNote}
          onTyped={() => setTyped(true)}
          onSave={(next) => {
            const saved = { ...next, id: weapon?.id ?? newId() }
            update((f) => withOwnWeapon(f, saved))
            close()
            onSaved?.(saved)
          }}
        />
      </Sheet>
      <Confirm
        opened={asking}
        title={t('face.discard.title')}
        text={t('weapon.discard')}
        action={t('velocities.discard.action')}
        onConfirm={close}
        onClose={() => setAsking(false)}
      />
    </>
  )
}

/** Below what is known of `weapon`: where it is kept, and the buttons to change it. */
export function OwnWeaponActions({ weapon }: { weapon: OwnWeapon }): ReactElement {
  const t = useText()
  const { update } = useBook()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <Text mb="md">{t('weapon.kept')}</Text>
      <Group gap="xs">
        <Button className="words-wrap" variant="default" onClick={() => setEditing(true)}>
          {t('weapon.edit')}
        </Button>
        <Button className="words-wrap" variant="default" color="red" onClick={() => setDeleting(true)}>
          {t('delete')}
        </Button>
      </Group>
      <OwnWeaponSheet opened={editing} onClose={() => setEditing(false)} weapon={weapon} />
      <Confirm
        opened={deleting}
        title={t('weapon.delete.title')}
        subject={weapon.name}
        text={t('weapon.delete.text')}
        action={t('delete')}
        onConfirm={() => {
          const done = { text: t('weapon.deleted'), action: t('undo.delete'), focus: focusTitle }
          update((f) => withoutOwnWeapon(f, weapon.id), done)
          void navigate({ to: '/library', search: { kind: 'weapons' }, replace: true })
        }}
        onClose={() => setDeleting(false)}
      />
    </>
  )
}
