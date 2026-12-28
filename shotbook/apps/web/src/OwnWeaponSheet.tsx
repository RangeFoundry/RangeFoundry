/** Entering, changing and deleting a weapon of the user's own. */
import { Button, Group, Stack, Text, Textarea, TextInput } from '@mantine/core'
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
import { si } from '@rangefoundry/units'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, type ReactElement, useRef, useState } from 'react'
import { type Amount, AmountField, useAmount } from './AmountField.tsx'
import { lengthUnits } from './amounts.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { Fold } from './Fold.tsx'
import { focusTitle } from './focus-title.ts'
import { useSettings } from './settings.tsx'
import { clickUnits } from './sight.ts'
import { Confirm } from './ui.tsx'

addEnglish(enFace)
addEnglish(enWeapon)

/** Its cartridge goes with nothing else set. */
const nowhere = { session: newSession('') }

/** `draft` as it is kept, with its sizes in SI. */
function keptOf(draft: Omit<OwnWeapon, 'id'>, click: number | undefined, barrel: number | undefined) {
  const said = withField({ ...draft, name: draft.name.trim() }, 'notes', draft.notes?.trim())
  const sized = withField(said, 'click', click === undefined ? undefined : si(click))
  const long = withField(sized, 'barrelLength', barrel === undefined ? undefined : si(barrel))
  return withField(long, 'variant', draft.variant?.trim())
}

/** The length of its barrel and its variant, folded away until `weapon` has one of them. */
function More(props: {
  weapon: OwnWeapon | undefined
  barrel: Amount
  isTried: boolean
  onTyped: () => void
  variant: string | undefined
  onVariant: (variant: string) => void
}): ReactElement {
  const { weapon, barrel, isTried, onTyped, variant, onVariant } = props
  const t = useText()
  const [isSet] = useState((weapon?.barrelLength ?? weapon?.variant) !== undefined)
  return (
    <Fold head={t('weapon.more')} open={isSet || (isTried && barrel.error !== undefined)}>
      <Stack gap="sm">
        <AmountField of={barrel} label={t('weapon.barrelLength')} isTried={isTried} onTyped={onTyped} />
        <TextInput
          label={t('weapon.variant')}
          placeholder={t('weapon.optional')}
          autoComplete="off"
          value={variant ?? ''}
          onChange={(e) => onVariant(e.currentTarget.value)}
        />
      </Stack>
    </Fold>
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
  const click = useAmount(weapon?.click, clickUnits(display))
  const barrel = useAmount(weapon?.barrelLength, lengthUnits(display, 'barrelLength'))
  const change = (next: typeof draft) => {
    setDraft(next)
    onTyped()
  }
  const name = draft.name.trim()
  const save = (e: FormEvent) => {
    e.preventDefault()
    const wrong = name ? [click, barrel].find((a) => a.error)?.field : field
    if (wrong) {
      setTried(true)
      // one that was folded away is there with the next picture
      setTimeout(() => wrong.current?.focus())
      return
    }
    onSave(keptOf(draft, click.size, barrel.size))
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
        <AmountField
          of={click}
          label={t('weapon.click')}
          unitLabel={t('weapon.clickUnit')}
          isTried={tried}
          onTyped={onTyped}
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
        <More
          {...{ weapon, barrel, onTyped }}
          isTried={tried}
          variant={draft.variant}
          onVariant={(variant) => change(withField(draft, 'variant', variant))}
        />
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
