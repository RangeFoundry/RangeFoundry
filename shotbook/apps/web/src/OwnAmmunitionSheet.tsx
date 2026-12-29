/** Entering, changing and deleting ammunition of the user's own. */
import { Button, Group, NativeSelect, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { CatalogPicker, Sheet, useText } from '@rangefoundry/range-ui'
import {
  ammunitionKinds,
  idsUsed,
  type Load,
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
import { AmountField, heldIn, quantity, useAmount } from './AmountField.tsx'
import { weightLabel } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { useCopying } from './copying.tsx'
import { Fold } from './Fold.tsx'
import { focusTitle } from './focus-title.ts'
import { useAmmunitionList } from './listed-ammunition.ts'
import { useAmmunitionUnits } from './load-text.ts'
import type { AmmunitionValues } from './product-lists.ts'
import { BulletField, PowderField } from './SuggestField.tsx'
import { Confirm, Question, wrapping } from './ui.tsx'

addEnglish(enAmmunition)
addEnglish(enFace)
addEnglish(enWeapon)

/** Its cartridge goes with nothing else set. */
const nowhere = { session: newSession('') }
/** The lot is what tells one of these from the next. */
const byLot = '22-long-rifle'

/** All values side by side, as the form has them. */
type Values = { [K in keyof (Omit<OwnAmmunition, 'id' | 'load'> & Load)]: (OwnAmmunition & Load)[K] | undefined } & {
  name: string
  kind: OwnAmmunition['kind']
}

/** The values a list may say. */
type Copied = Pick<Values, keyof AmmunitionValues>

/** All that `listed` says, and what it leaves open. */
const copiedOf = ({ name, kind, cartridgeId, bullet, bulletWeight, headSize }: AmmunitionValues): Copied => ({
  name,
  kind,
  cartridgeId,
  bullet,
  bulletWeight,
  headSize,
})

/** `values` without those that are empty. */
function filled<T extends object>(values: { [K in keyof T]: T[K] | undefined }): T {
  const all = Object.entries(values).map(([key, x]) => [key, typeof x === 'string' ? x.trim() : x])
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only optional fields may be empty: the name is checked before
  return Object.fromEntries(all.filter(([, x]) => x !== undefined && x !== '')) as T
}

/** `values` as they are kept, without those that ammunition of its kind does not have. */
function keptOf(values: Values): Omit<OwnAmmunition, 'id'> {
  const { name, kind, cartridgeId, bullet, bulletWeight, headSize, lot, notes } = values
  const { powder, charge, overallLength, baseToOgive, primer, case: brass } = values
  const load = filled<Load>({ powder, charge, overallLength, baseToOgive, primer, case: brass })
  return filled<Omit<OwnAmmunition, 'id'>>({
    name,
    kind,
    cartridgeId,
    bullet: kind === 'pellet' ? undefined : bullet,
    bulletWeight,
    headSize: kind === 'pellet' ? headSize : undefined,
    lot,
    notes,
    load: kind === 'load' && Object.keys(load).length > 0 ? load : undefined,
  })
}

/** Whether `next` is another ammunition than `before`: a name and a note say nothing of what was shot. */
const isOther = ({ load, ...before }: OwnAmmunition, next: Omit<OwnAmmunition, 'id'>): boolean =>
  JSON.stringify(keptOf({ ...before, ...load, name: '', notes: '' })) !==
  JSON.stringify(keptOf({ ...next, ...next.load, name: '', notes: '' }))

interface FormProps {
  ammunition: OwnAmmunition | undefined
  name: string
  listed: AmmunitionValues | undefined
  /** The cartridge the lists go by while none is set. */
  likely: string | undefined
  onTyped: () => void
}

/** The form's values, first those of `ammunition`, or of a new one like `listed` or called `name`. */
function useValues({ ammunition, name, listed, likely, onTyped }: FormProps) {
  const units = useAmmunitionUnits()
  const [first] = useState((): Values => {
    const start = ammunition ?? (listed ? copiedOf(listed) : { name, kind: 'factory' as const })
    return { ...start, ...ammunition?.load }
  })
  const [draft, setDraft] = useState(first)
  const [lengthKey, setLengthKey] = useState<'overallLength' | 'baseToOgive'>(
    first.baseToOgive === undefined ? 'overallLength' : 'baseToOgive',
  )
  const weight = useAmount(first.bulletWeight, units.bulletWeight)
  const head = useAmount(first.headSize, units.headSize)
  const charge = useAmount(first.charge, units.charge)
  // each keeps its number while the other is shown
  const overall = useAmount(first.overallLength, units.overallLength)
  const ogive = useAmount(first.baseToOgive, units.baseToOgive)
  const length = lengthKey === 'baseToOgive' ? ogive : overall
  const [tried, setTried] = useState(false)
  const { kind } = draft
  const shown = [weight, ...(kind === 'pellet' ? [head] : []), ...(kind === 'load' ? [charge, length] : [])]
  const { copy, typed, question } = useCopying<Copied>(
    { ...draft, bulletWeight: heldIn<'mass'>(weight), headSize: heldIn<'length'>(head) },
    listed && !ammunition ? copiedOf(listed) : { kind: first.kind },
    (values) => {
      setDraft((d) => ({ ...d, ...values }))
      if ('bulletWeight' in values) weight.setSize(values.bulletWeight)
      if ('headSize' in values) head.setSize(values.headSize)
      onTyped()
    },
  )
  return {
    first,
    draft,
    copy,
    question,
    /** What the lists go by. */
    listedFor: draft.cartridgeId ?? likely,
    change: (next: Partial<Values>) => {
      setDraft((d) => ({ ...d, ...next }))
      for (const key of ['name', 'kind', 'cartridgeId', 'bullet'] as const) if (key in next) typed(key)
      onTyped()
    },
    lengthKey,
    setLengthKey: (key: typeof lengthKey) => {
      setLengthKey(key)
      onTyped()
    },
    amounts: { weight, head, charge, length },
    /** What is wrong is said from now on. */
    tryIt: () => setTried(true),
    ofAmount: { isTried: tried, onTyped },
    /** For an amount that a list may say. */
    ofListed: (key: 'bulletWeight' | 'headSize') => ({
      isTried: tried,
      onTyped: () => {
        typed(key)
        onTyped()
      },
    }),
    wrong: shown.find((a) => a.error),
    kept: () =>
      keptOf({
        ...draft,
        bulletWeight: quantity<'mass'>(weight.size),
        headSize: quantity<'length'>(head.size),
        charge: quantity<'mass'>(charge.size),
        overallLength: undefined,
        baseToOgive: undefined,
        [lengthKey]: quantity<'length'>(length.size),
      }),
  }
}

type Form = ReturnType<typeof useValues>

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

/** The bullet; one of the list for an own load brings its weight along, which goes again with another name. */
function Bullet({ of }: { of: Form }): ReactElement {
  const t = useText()
  const { draft, change, copy, amounts } = of
  if (draft.kind !== 'load') return <TextField of={of} name="bullet" />
  return (
    <BulletField
      label={t('ammunition.bullet')}
      value={draft.bullet ?? ''}
      cartridgeId={of.listedFor}
      onChange={(bullet) => change({ bullet })}
      onPick={({ weight }) => copy({ bulletWeight: weight })}
      // one the user entered stays
      onTyped={() => {
        if (amounts.weight.size !== undefined) copy({ bulletWeight: undefined })
      }}
    />
  )
}

function TextField({ of, name }: { of: Form; name: 'bullet' | 'primer' | 'case' | 'lot' }): ReactElement {
  const t = useText()
  return (
    <TextInput
      label={t(`ammunition.${name}`)}
      placeholder={t('weapon.optional')}
      autoComplete="off"
      value={of.draft[name] ?? ''}
      onChange={(e) => of.change({ [name]: e.currentTarget.value })}
    />
  )
}

/** The powder with its charge, and the one length, measured as the user chooses. */
function LoadFields({ of }: { of: Form }): ReactElement {
  const t = useText()
  const { draft, change, lengthKey, setLengthKey, amounts, ofAmount } = of
  return (
    <>
      <PowderField
        label={t('ammunition.powder')}
        value={draft.powder ?? ''}
        onChange={(powder) => change({ powder })}
      />
      <AmountField of={amounts.charge} label={t('ammunition.charge')} {...ofAmount} />
      <NativeSelect
        label={t('ammunition.length')}
        data={[
          { value: 'overallLength', label: t('ammunition.overallLength') },
          { value: 'baseToOgive', label: t('ammunition.baseToOgive') },
        ]}
        value={lengthKey}
        onChange={(e) => setLengthKey(e.currentTarget.value === 'baseToOgive' ? 'baseToOgive' : 'overallLength')}
      />
      <AmountField key={lengthKey} of={amounts.length} label={t(`ammunition.${lengthKey}`)} {...ofAmount} />
    </>
  )
}

/** What few need; the lot only where it `hasLot`. */
function More({ of, hasLot }: { of: Form; hasLot: boolean }): ReactElement {
  const t = useText()
  const { first, draft, change } = of
  const [isSet] = useState(
    [first.primer, first.case, first.notes, hasLot ? first.lot : undefined].some((x) => x !== undefined),
  )
  return (
    <Fold head={t('weapon.more')} open={isSet}>
      <Stack gap="sm">
        {draft.kind === 'load' && (
          <>
            <TextField of={of} name="primer" />
            <TextField of={of} name="case" />
          </>
        )}
        {hasLot && <TextField of={of} name="lot" />}
        <Textarea
          label={t('weapon.notes')}
          size="md"
          autosize
          minRows={1}
          value={draft.notes ?? ''}
          onChange={(e) => change({ notes: e.currentTarget.value })}
        />
      </Stack>
    </Fold>
  )
}

function AmmunitionForm(props: FormProps & { onSave: (ammunition: Omit<OwnAmmunition, 'id'>) => void }): ReactElement {
  const t = useText()
  const form = useValues(props)
  const { draft, change, amounts, ofAmount } = form
  const { kind } = draft
  const field = useRef<HTMLInputElement>(null)
  const isNamed = draft.name.trim() !== ''
  const hasLotOpen = kind === 'factory' && draft.cartridgeId === byLot
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (isNamed && !form.wrong) return props.onSave(form.kept())
    form.tryIt()
    const wrong = isNamed ? form.wrong?.field : field
    wrong?.current?.focus()
  }
  return (
    <form noValidate onSubmit={save}>
      {form.question}
      <Stack gap="sm">
        {!props.ammunition && kind !== 'load' && <FromList of={form} />}
        <TextInput
          ref={field}
          data-autofocus
          label={t('session.name')}
          value={draft.name}
          maxLength={maxNameLength}
          autoComplete="off"
          error={ofAmount.isTried && !isNamed && t('field.missing')}
          onChange={(e) => change({ name: e.currentTarget.value })}
        />
        <NativeSelect
          label={t('ammunition.kind')}
          data={ammunitionKinds.map((k) => ({ value: k, label: t(`ammunition.kind.${k}`) }))}
          value={kind}
          onChange={(e) => change({ kind: ammunitionKinds[e.currentTarget.selectedIndex] ?? kind })}
        />
        <CartridgePicker
          place={nowhere}
          value={draft.cartridgeId}
          empty={t('weapon.optional')}
          onChange={(id) => change({ cartridgeId: id })}
        />
        {hasLotOpen && <TextField of={form} name="lot" />}
        {kind !== 'pellet' && <Bullet of={form} />}
        <AmountField of={amounts.weight} label={t(weightLabel(kind))} {...form.ofListed('bulletWeight')} />
        {kind === 'pellet' && (
          <AmountField of={amounts.head} label={t('ammunition.headSize')} {...form.ofListed('headSize')} />
        )}
        {kind === 'load' && <LoadFields of={form} />}
        <More of={form} hasLot={!hasLotOpen} />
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
        <Button {...wrapping} onClick={() => changed && save(changed, newId())}>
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

/** Below what is known of `ammunition`: where it is kept, and the buttons to change it. */
export function OwnAmmunitionActions({ ammunition }: { ammunition: OwnAmmunition }): ReactElement {
  const t = useText()
  const { update } = useBook()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  return (
    <>
      <Text mb="md">{t('ammunition.kept')}</Text>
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
