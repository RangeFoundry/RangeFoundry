/** Entering, changing and deleting ammunition of the user's own. */
import { Button, Group, NativeSelect, Stack, Text, TextInput } from '@mantine/core'
import { CatalogPicker, Fold, Sheet, useText } from '@rangefoundry/range-ui'
import {
  ammunitionKinds,
  idsUsed,
  maxNameLength,
  newId,
  newSession,
  type OwnAmmunition,
  withOwnAmmunition,
  withoutOwnAmmunition,
} from '@rangefoundry/session-model'
import { addEnglish, enAmmunition, enFace, enWeapon } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, type ReactElement, useRef, useState } from 'react'
import { type Form, type FormProps, useAmmunitionForm } from './ammunition-form.ts'
import { weightLabel } from './ammunition-text.ts'
import { copiedOf, hasLots, isOther, lastLoad, recipeOf } from './ammunition-values.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { focusTitle } from './focus-title.ts'
import { LoadFields, NoteField, SizeField, TextField } from './LoadFields.tsx'
import { useAmmunitionList } from './listed-ammunition.ts'
import type { AmmunitionValues } from './product-lists.ts'
import { Confirm, Question, wrapping } from './ui.tsx'

addEnglish(enAmmunition)
addEnglish(enFace)
addEnglish(enWeapon)

/** Its cartridge goes with nothing else set. */
const nowhere = { session: newSession('') }
/** The lot is what tells one of these from the next. */
const byLot = '22-long-rifle'

/** What only the picker or the typed text of one kind of ammunition needs. */
function KindFields({ of }: { of: Form }): ReactElement {
  const t = useText()
  const { kind } = of.draft
  if (kind === 'load') return <LoadFields of={of} />
  return (
    <>
      {of.hasLotOpen && <TextField of={of} name="lot" />}
      {kind !== 'pellet' && <TextField of={of} name="bullet" />}
      <SizeField of={of} name="bulletWeight" label={t(weightLabel(kind))} />
      {kind === 'pellet' && <SizeField of={of} name="headSize" />}
    </>
  )
}

/** What few need of bought ammunition; the lot only where it `hasLot`. */
function More({ of }: { of: Form }): ReactElement {
  const t = useText()
  const { first, hasLotOpen } = of
  const [isSet] = useState([first.notes, hasLotOpen ? undefined : first.lot].some((x) => x !== undefined))
  return (
    <Fold head={t('weapon.more')} open={isSet}>
      <Stack gap="sm">
        {!hasLotOpen && <TextField of={of} name="lot" />}
        <NoteField of={of} />
      </Stack>
    </Fold>
  )
}

/** Picks factory ammunition whose values the form takes. */
function FromList({ of }: { of: Form }): ReactElement {
  const t = useText()
  const list = useAmmunitionList(of.listedFor, of.draft.kind)
  return (
    <CatalogPicker
      label={t(`ammunition.kind.${of.draft.kind}`)}
      action={t('list.choose')}
      value={undefined}
      onChange={(id) => {
        const listed = list.find(id)
        if (listed) of.copy(copiedOf(listed))
      }}
      records={list.choices}
      first={[list.fits]}
      note={list.note}
      onOpen={list.onOpen}
    />
  )
}

/** Takes over how the last load was made, but for its name, its note and its lots. */
function CopyLast({ of }: { of: Form }): ReactElement | null {
  const t = useText()
  const { file } = useBook()
  const last = lastLoad(file, of.listedFor)
  if (!last) return null
  return (
    <Button className="words-wrap" variant="default" onClick={() => of.copy(recipeOf(last))}>
      {t('ammunition.copyLast')}
    </Button>
  )
}

function AmmunitionForm(props: FormProps & { onSave: (ammunition: Omit<OwnAmmunition, 'id'>) => void }): ReactElement {
  const { ammunition, onSave } = props
  const t = useText()
  const { file } = useBook()
  const form = useAmmunitionForm(props, byLot)
  const { draft, change, isTried } = form
  const { kind } = draft
  const field = useRef<HTMLInputElement>(null)
  const isNamed = draft.name.trim() !== ''
  // bought ammunition has one lot itself: those of its groups would be gone
  const keepsKind = ammunition?.kind === 'load' && hasLots(file, ammunition)
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (isNamed && !form.wrong) return onSave(form.kept())
    form.tryIt()
    const wrong = isNamed ? form.wrong : field
    // one that was folded away is there with the next picture
    setTimeout(() => wrong?.current?.focus())
  }
  return (
    <form noValidate onSubmit={save}>
      {form.question}
      <Stack gap="sm">
        {!ammunition && kind !== 'load' && <FromList of={form} />}
        {!ammunition && <CopyLast of={form} />}
        <TextInput
          ref={field}
          data-autofocus
          label={t('session.name')}
          value={draft.name}
          maxLength={maxNameLength}
          autoComplete="off"
          error={isTried && !isNamed && t('field.missing')}
          onChange={(e) => change({ name: e.currentTarget.value })}
        />
        <NativeSelect
          label={t('ammunition.kind')}
          data={ammunitionKinds.map((k) => ({ value: k, label: t(`ammunition.kind.${k}`) }))}
          value={kind}
          disabled={keepsKind}
          description={keepsKind && t('ammunition.kind.hasLots')}
          inputWrapperOrder={['label', 'input', 'description']}
          onChange={(e) => change({ kind: ammunitionKinds[e.currentTarget.selectedIndex] ?? kind })}
        />
        <CartridgePicker
          place={nowhere}
          value={draft.cartridgeId}
          empty={t('weapon.optional')}
          onChange={(id) => change({ cartridgeId: id })}
        />
        <KindFields of={form} />
        {kind !== 'load' && <More of={form} />}
        <Text size="sm" c="dimmed">
          {t('ammunition.unchecked')}
        </Text>
        <Group className="sheet-foot" grow>
          <Button className="words-wrap" type="submit">
            {t('ammunition.save')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

/** As new ammunition it was loaded no time yet. */
const withoutBatches = ({ batches: _, ...ammunition }: Omit<OwnAmmunition, 'id'>) => ammunition

/** The sheet for new ammunition, or to change `ammunition`; `onSaved` gets it as it is kept, under a new id where the old results keep the old one. */
export function OwnAmmunitionSheet(props: {
  opened: boolean
  onClose: () => void
  ammunition?: OwnAmmunition
  /** What a new one is called at first. */
  name?: string
  /** What a new one is copied from. */
  listed?: AmmunitionValues | undefined
  /** The cartridge it is most likely of: the lists show what fits it first. */
  likely?: string | undefined
  onSaved?: (ammunition: OwnAmmunition) => void
}): ReactElement {
  const { opened, onClose, ammunition, name = '', listed, likely, onSaved } = props
  const t = useText()
  const { file, update } = useBook()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState(false)
  /** The change to ammunition that was shot already, until the user has said what it is. */
  const [changed, setChanged] = useState<Omit<OwnAmmunition, 'id'>>()
  const close = () => {
    setTyped(false)
    setChanged(undefined)
    onClose()
  }
  const save = (next: Omit<OwnAmmunition, 'id'>, id: string) => {
    const saved = { ...next, id }
    const text = id === ammunition?.id ? t('ammunition.changed') : t('ammunition.added')
    update((f) => withOwnAmmunition(f, saved), ammunition && { text, action: t('undo'), focus: focusTitle })
    close()
    onSaved?.(saved)
  }
  return (
    <>
      <Sheet
        title={t(ammunition ? 'ammunition.edit' : 'ammunition.add')}
        opened={opened}
        onClose={() => (typed ? setAsking(true) : close())}
        closeOnEscape={!asking && !changed}
        // one tap beside it is soon done, and no wish to stop
        closeOnClickOutside={false}
      >
        <AmmunitionForm
          ammunition={ammunition}
          name={name}
          listed={listed}
          likely={likely}
          onTyped={() => setTyped(true)}
          onSave={(next) => {
            const wasShot = ammunition && idsUsed(file, 'ammunitionId').has(ammunition.id)
            if (wasShot && isOther(ammunition, next)) setChanged(next)
            else save(next, ammunition?.id ?? newId())
          }}
        />
      </Sheet>
      <Question
        opened={changed !== undefined}
        onClose={() => setChanged(undefined)}
        title={t('ammunition.change.title')}
        closeButtonProps={{ 'aria-label': t('close') }}
        text={
          <>
            <Text>{t('ammunition.change.typo')}</Text>
            <Text>{t('ammunition.change.new')}</Text>
          </>
        }
      >
        <Button {...wrapping} variant="default" onClick={() => changed && ammunition && save(changed, ammunition.id)}>
          {t('ammunition.change.asTypo')}
        </Button>
        <Button {...wrapping} onClick={() => changed && save(withoutBatches(changed), newId())}>
          {t('ammunition.change.asNew')}
        </Button>
      </Question>
      <Confirm
        opened={asking}
        title={t('face.discard.title')}
        text={t('ammunition.discard')}
        action={t('velocities.discard.action')}
        onConfirm={close}
        onClose={() => setAsking(false)}
      />
    </>
  )
}

/** Below what is known of `listed`, ammunition of the list: what it is, and the way to one of the user's own. */
export function ListedAmmunitionActions({ listed }: { listed: AmmunitionValues }): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const [copying, setCopying] = useState(false)
  return (
    <>
      <Text mb="md">{t('ammunition.listed')}</Text>
      <Button className="words-wrap" variant="default" onClick={() => setCopying(true)}>
        {t('ammunition.copy')}
      </Button>
      <OwnAmmunitionSheet
        opened={copying}
        onClose={() => setCopying(false)}
        listed={listed}
        onSaved={({ id }) => void navigate({ to: '/library/ammunition/$ammunitionId', params: { ammunitionId: id } })}
      />
    </>
  )
}

/** Below what is known of `ammunition`: the buttons to change it. */
export function OwnAmmunitionActions({ ammunition }: { ammunition: OwnAmmunition }): ReactElement {
  const t = useText()
  const { update } = useBook()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <Group gap="xs">
        <Button className="words-wrap" variant="default" onClick={() => setEditing(true)}>
          {t('ammunition.edit')}
        </Button>
        <Button className="words-wrap" variant="default" color="red" onClick={() => setDeleting(true)}>
          {t('delete')}
        </Button>
      </Group>
      <OwnAmmunitionSheet
        opened={editing}
        onClose={() => setEditing(false)}
        ammunition={ammunition}
        onSaved={({ id }) => {
          if (id !== ammunition.id)
            void navigate({ to: '/library/ammunition/$ammunitionId', params: { ammunitionId: id }, replace: true })
        }}
      />
      <Confirm
        opened={deleting}
        title={t('ammunition.delete.title')}
        subject={ammunition.name}
        text={t('ammunition.delete.text')}
        action={t('delete')}
        onConfirm={() => {
          const done = { text: t('ammunition.deleted'), action: t('undo.delete'), focus: focusTitle }
          update((f) => withoutOwnAmmunition(f, ammunition.id), done)
          void navigate({ to: '/library', search: { kind: 'ammunition' }, replace: true })
        }}
        onClose={() => setDeleting(false)}
      />
    </>
  )
}
