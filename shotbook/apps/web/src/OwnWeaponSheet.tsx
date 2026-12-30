/** Entering, changing and deleting a weapon of the user's own. */
import { Box, Button, Group, Stack, TextInput } from '@mantine/core'
import { CatalogPicker, Sheet, useText } from '@rangefoundry/range-ui'
import {
  askingKeys,
  maxNameLength,
  newId,
  type OwnWeapon,
  withOwnWeapon,
  withoutOwnWeapon,
} from '@rangefoundry/session-model'
import { addEnglish, enFace, enWeapon } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, type ReactElement, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { type Done, useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { GunQuestions } from './GunQuestions.tsx'
import { type ListedGun, settledGun, useGunList } from './listed-guns.ts'
import { useSettings } from './settings.tsx'
import { Confirm } from './ui.tsx'
import { WeaponFields } from './WeaponFields.tsx'
import { type EditedWeapon, WhenQuestion } from './WhenQuestion.tsx'
import { useWeaponForm, type WeaponFormProps } from './weapon-form.ts'

addEnglish(enFace)
addEnglish(enWeapon)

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

function WeaponForm(
  props: WeaponFormProps & { hasNote: boolean; onSave: (weapon: Omit<OwnWeapon, 'id'>, isNewBarrel: boolean) => void },
): ReactElement {
  const { weapon, hasNote, picked, onPicked, onSave } = props
  const t = useText()
  const { display } = useSettings()
  const form = useWeaponForm(props)
  const { draft, change, typed, open, setOpen, copy, question } = form
  const [tried, setTried] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const asked = picked ?? open
  // the form is there again once this runs, after the answers and after going back
  useEffect(() => (asked ? () => field.current?.focus() : undefined), [asked])
  const name = draft.name.trim()
  const save = (e: FormEvent) => {
    e.preventDefault()
    const wrong = name ? form.wrong : field
    if (wrong) {
      setTried(true)
      // one that was folded away is there with the next picture
      setTimeout(() => wrong.current?.focus())
      return
    }
    onSave(form.kept(), form.isNewBarrel)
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
          <WeaponFields of={form} isTried={tried} hasNote={hasNote} />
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
  const { file, update } = useBook()
  const [edited, setEdited] = useState<EditedWeapon>()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState(false)
  const [picked, setPicked] = useState<ListedGun>()
  const close = () => {
    setTyped(false)
    onClose()
  }
  const store = (saved: OwnWeapon, done?: Done) => {
    update((f) => withOwnWeapon(f, saved), done)
    setEdited(undefined)
    close()
    onSaved?.(saved)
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
          onSave={(next, isNewBarrel) => {
            const saved = { ...next, id: weapon?.id ?? newId() }
            const isShot = file.sessions.some((s) => s.groups.some((g) => g.weaponId === saved.id))
            const isAsked = isNewBarrel || (isShot && weapon && askingKeys(weapon, saved).length > 0)
            if (weapon && isAsked) setEdited({ before: weapon, next: saved, isNewBarrel })
            else store(saved)
          }}
        />
      </Sheet>
      <WhenQuestion
        of={edited}
        onClose={() => setEdited(undefined)}
        onDone={(saved) => store(saved, { text: t('change.saved'), action: t('undo'), focus: () => undefined })}
      />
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
