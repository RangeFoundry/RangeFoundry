/** Entering, changing and deleting a weapon of the user's own. */
import { Box, Button, Group, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { CatalogPicker, Sheet, useText } from '@rangefoundry/range-ui'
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
import { type FormEvent, type ReactElement, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { type Amount, AmountField, heldIn, useAmount } from './AmountField.tsx'
import { lengthUnits } from './amounts.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { useCopying } from './copying.tsx'
import { Fold } from './Fold.tsx'
import { focusTitle } from './focus-title.ts'
import { GunQuestions } from './GunQuestions.tsx'
import { type CopiedGun, type ListedGun, settledGun, useGunList } from './listed-guns.ts'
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

/** The length of its barrel and its variant, folded away until one of them `isSet`. */
function More(props: {
  isSet: boolean
  barrel: Amount
  isTried: boolean
  onTyped: () => void
  variant: string | undefined
  onVariant: (variant: string) => void
}): ReactElement {
  const { isSet, barrel, isTried, onTyped, variant, onVariant } = props
  const t = useText()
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

/** Picks a gun whose values the form takes. */
function FromList({ onPick }: { onPick: (gun: ListedGun) => void }): ReactElement {
  const t = useText()
  const list = useGunList()
  return (
    <CatalogPicker
      label={t('setup.weapon')}
      action={t('list.choose')}
      value={undefined}
      onChange={(id) => {
        const gun = list.find(id)
        if (gun) onPick(gun)
      }}
      records={list.choices}
      note={list.note}
      onOpen={list.onOpen}
    />
  )
}

const withCopied = (weapon: Omit<OwnWeapon, 'id'>, { name, ...values }: Partial<CopiedGun>) => {
  const named = name === undefined ? weapon : { ...weapon, name }
  const fired = 'cartridgeId' in values ? withField(named, 'cartridgeId', values.cartridgeId) : named
  const long = 'barrelLength' in values ? withField(fired, 'barrelLength', values.barrelLength) : fired
  return 'click' in values ? withField(long, 'click', values.click) : long
}

interface FormProps {
  weapon: OwnWeapon | undefined
  name: string
  listed: ListedGun | undefined
  onTyped: () => void
  /** The gun picked in the form whose barrel or cartridge the user still has to say. */
  picked: ListedGun | undefined
  onPicked: (gun: ListedGun | undefined) => void
}

/** The form's values, first those of `weapon`, or of a new one like `listed` or called `name`. */
function useValues({ weapon, name, listed, onTyped }: FormProps) {
  const { display } = useSettings()
  const [settled] = useState(() => (weapon || !listed ? {} : settledGun(listed, display)))
  const [first] = useState(() => weapon ?? withCopied({ name }, settled ?? {}))
  const [draft, setDraft] = useState(first)
  /** `listed` until its barrel and cartridge are said. */
  const [open, setOpen] = useState(settled ? undefined : listed)
  const [hasMore, setHasMore] = useState((first.barrelLength ?? first.variant) !== undefined)
  const click = useAmount(first.click, clickUnits(display))
  const barrel = useAmount(first.barrelLength, lengthUnits(display, 'barrelLength'))
  const change = (next: typeof draft) => {
    setDraft(next)
    onTyped()
  }
  const { copy, typed, question } = useCopying<CopiedGun>(
    {
      name: draft.name,
      cartridgeId: draft.cartridgeId,
      barrelLength: heldIn<'length'>(barrel),
      click: heldIn<'angle'>(click),
    },
    settled ?? {},
    (values) => {
      change(withCopied(draft, values))
      if ('barrelLength' in values) barrel.setSize(values.barrelLength)
      if ('click' in values) click.setSize(values.click)
      if (values.barrelLength !== undefined) setHasMore(true)
    },
  )
  /** What the user does to an amount the list may give. */
  const ofListed = (key: 'click' | 'barrelLength') => () => {
    typed(key)
    onTyped()
  }
  return { draft, change, typed, ofListed, open, setOpen, hasMore, click, barrel, copy, question }
}

/** All below the name. */
function Fields(props: { of: ReturnType<typeof useValues>; isTried: boolean; hasNote: boolean }): ReactElement {
  const { of, isTried, hasNote } = props
  const { draft, change, typed, ofListed, hasMore, click, barrel } = of
  const t = useText()
  return (
    <>
      <CartridgePicker
        place={nowhere}
        value={draft.cartridgeId}
        empty={t('weapon.optional')}
        onChange={(id) => {
          typed('cartridgeId')
          change(withField(draft, 'cartridgeId', id))
        }}
      />
      <AmountField
        of={click}
        label={t('weapon.click')}
        unitLabel={t('weapon.clickUnit')}
        isTried={isTried}
        onTyped={ofListed('click')}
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
        barrel={barrel}
        onTyped={ofListed('barrelLength')}
        isSet={hasMore}
        isTried={isTried}
        variant={draft.variant}
        onVariant={(variant) => change(withField(draft, 'variant', variant))}
      />
    </>
  )
}

function WeaponForm(
  props: FormProps & { hasNote: boolean; onSave: (weapon: Omit<OwnWeapon, 'id'>) => void },
): ReactElement {
  const { weapon, hasNote, picked, onPicked, onSave } = props
  const t = useText()
  const { display } = useSettings()
  const form = useValues(props)
  const { draft, change, typed, open, setOpen, click, barrel, copy, question } = form
  const [tried, setTried] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const asked = picked ?? open
  // the form is there again once this runs, after the answers and after going back
  useEffect(() => (asked ? () => field.current?.focus() : undefined), [asked])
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
    <>
      {asked && (
        <GunQuestions
          key={asked.id}
          gun={asked}
          onDone={(values) => {
            // the form has the focus before it may ask what to replace
            flushSync(() => {
              setOpen(undefined)
              onPicked(undefined)
            })
            copy(values)
          }}
        />
      )}
      <Box component="form" noValidate onSubmit={save} hidden={asked !== undefined}>
        {question}
        <Stack gap="sm">
          {!weapon && (
            <FromList
              onPick={(gun) => {
                const settled = settledGun(gun, display)
                if (settled) copy(settled)
                else onPicked(gun)
              }}
            />
          )}
          <TextInput
            ref={field}
            data-autofocus={!asked || undefined}
            label={t('session.name')}
            value={draft.name}
            maxLength={maxNameLength}
            autoComplete="off"
            error={tried && !name && t('field.missing')}
            onChange={(e) => {
              typed('name')
              change({ ...draft, name: e.currentTarget.value })
            }}
          />
          <Fields of={form} isTried={tried} hasNote={hasNote} />
          <Group className="sheet-foot" grow>
            <Button className="words-wrap" type="submit">
              {t('weapon.save')}
            </Button>
          </Group>
        </Stack>
      </Box>
    </>
  )
}

/** The sheet for a new weapon, or to change `weapon`; `onSaved` gets it as it is kept. */
export function OwnWeaponSheet(props: {
  opened: boolean
  onClose: () => void
  weapon?: OwnWeapon
  /** What a new one is called at first. */
  name?: string
  /** What a new one is copied from. */
  listed?: ListedGun | undefined
  /** Off where a weapon is only to be chosen: its page has the note. */
  hasNote?: boolean
  onSaved?: (weapon: OwnWeapon) => void
}): ReactElement {
  const { opened, onClose, weapon, name = '', listed, hasNote = true, onSaved } = props
  const t = useText()
  const { update } = useBook()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState(false)
  const [picked, setPicked] = useState<ListedGun>()
  const close = () => {
    setTyped(false)
    onClose()
  }
  return (
    <>
      <Sheet
        title={t(weapon ? 'weapon.edit' : 'weapon.add')}
        opened={opened}
        onClose={() => {
          if (picked) setPicked(undefined)
          else if (typed) setAsking(true)
          else close()
        }}
        closeOnEscape={!asking}
        // one tap beside it is soon done, and no wish to stop
        closeOnClickOutside={false}
      >
        <WeaponForm
          weapon={weapon}
          name={name}
          listed={listed}
          hasNote={hasNote}
          onTyped={() => setTyped(true)}
          picked={picked}
          onPicked={setPicked}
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
