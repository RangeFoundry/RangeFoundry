/** Entering, changing and deleting a change of a weapon: what it was, from which day on, and what held before and after it. */
import { Button, Group, NativeSelect, Stack, Text, Textarea, TextInput } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import {
  canBeOn,
  type DatedKey,
  type DatedValues,
  isShotOn,
  newId,
  type OwnWeapon,
  partKeys,
  today,
  valuesAfter,
  valuesBefore,
  type WeaponChange,
  weaponOn,
  weaponParts,
  withEntered,
  withOwnWeapon,
  withoutChange,
} from '@rangefoundry/session-model'
import { type FormEvent, type ReactElement, useRef, useState } from 'react'
import { type Amount, AmountField, heldIn, quantity, useAmount } from './AmountField.tsx'
import { inchesFirst, lengthUnits, triggerUnits } from './amounts.ts'
import { useBook } from './book.tsx'
import { useChangeText, useHeldText, useStaysText } from './change-text.ts'
import { useCopying } from './copying.tsx'
import { DateField } from './DateField.tsx'
import { filled } from './filled.ts'
import { OpticField, type PickedOptic } from './SuggestField.tsx'
import { useSettings } from './settings.tsx'
import { clickUnits } from './sight.ts'
import { Confirm } from './ui.tsx'
import { countsOf, DayQuestion, type DaySide } from './WhenQuestion.tsx'
import { useOwnOptics } from './weapon-form.ts'

/** What held before a change, or after it, as it is typed. */
function useSide(first: DatedValues) {
  const { display } = useSettings()
  const [texts, setTexts] = useState({ optic: first.optic ?? '', muzzle: first.muzzle ?? '' })
  const clicks = clickUnits(display)
  const sizes = {
    click: useAmount(first.click ?? undefined, clicks),
    clickAcross: useAmount(first.clickAcross ?? undefined, clicks),
    triggerPull: useAmount(first.triggerPull ?? undefined, triggerUnits(display)),
    barrelLength: useAmount(first.barrelLength ?? undefined, lengthUnits(display, 'barrelLength')),
    twist: useAmount(first.twist ?? undefined, inchesFirst),
  }
  const { click, clickAcross, triggerPull, barrelLength, twist } = sizes
  const isTyped = useRef(false)
  /** Whether the clicks came with an optic picked here. */
  const [hasPicked, setPicked] = useState(false)
  const { copy, typed, question } = useCopying<Pick<PickedOptic, 'click' | 'across'>>(
    { click: heldIn<'angle'>(click), across: heldIn<'angle'>(clickAcross) },
    {},
    (values) => {
      if ('click' in values) click.setSize(values.click)
      if ('across' in values) clickAcross.setSize(values.across)
    },
  )
  return {
    question,
    /** Its clicks come along. */
    onOptic: ({ click: one, across }: PickedOptic) => {
      setPicked(true)
      copy({ click: quantity<'angle'>(one), across: quantity<'angle'>(across) })
    },
    /** The clicks of the optic picked before go with its name; those the user entered stay. */
    onOpticTyped: () => {
      if (hasPicked) copy({ click: undefined, across: undefined })
      setPicked(false)
    },
    texts,
    sizes,
    touch: (key: DatedKey) => {
      isTyped.current = true
      if (key === 'click') typed('click')
      if (key === 'clickAcross') typed('across')
    },
    write: (key: 'optic' | 'muzzle', text: string) => {
      isTyped.current = true
      setTexts((all) => ({ ...all, [key]: text }))
    },
    /** What holds on another day, while the user has typed nothing else. */
    hold: (held: DatedValues) => {
      if (isTyped.current) return
      setTexts({ optic: held.optic ?? '', muzzle: held.muzzle ?? '' })
      click.setSize(held.click ?? undefined)
      clickAcross.setSize(held.clickAcross ?? undefined)
      triggerPull.setSize(held.triggerPull ?? undefined)
      barrelLength.setSize(held.barrelLength ?? undefined)
      twist.setSize(held.twist ?? undefined)
    },
    /** Those of `keys`, without the empty ones. */
    values: (keys: readonly DatedKey[]): DatedValues => {
      const all = filled<DatedValues>({
        optic: texts.optic.trim() || undefined,
        muzzle: texts.muzzle.trim() || undefined,
        click: quantity(click.size),
        clickAcross: quantity(clickAcross.size),
        triggerPull: quantity(triggerPull.size),
        barrelLength: quantity(barrelLength.size),
        twist: quantity(twist.size),
      })
      return Object.fromEntries(keys.flatMap((key) => (key in all ? [[key, all[key]]] : [])))
    },
    wrong: (keys: readonly DatedKey[]): Amount['field'] | undefined =>
      Object.entries(sizes).find(([key, a]) => a.error && keys.some((k) => k === key))?.[1].field,
  }
}

type Side = ReturnType<typeof useSide>

const sizeLabels = {
  click: 'weapon.click',
  clickAcross: 'weapon.clickAcross',
  triggerPull: 'weapon.triggerPull',
  barrelLength: 'weapon.barrelLength',
  twist: 'weapon.twist',
} as const

function SideFields(props: {
  of: Side
  title: string
  keys: readonly DatedKey[]
  weaponId: string
  isTried: boolean
  onTyped: () => void
}): ReactElement {
  const { of, title, keys, weaponId, isTried, onTyped } = props
  const t = useText()
  const own = useOwnOptics(weaponId)
  const write = (key: 'optic' | 'muzzle') => (text: string) => {
    of.write(key, text)
    onTyped()
  }
  return (
    <Stack gap="xs" role="group" aria-label={title}>
      <Text fw={700} mt="xs">
        {title}
      </Text>
      {of.question}
      {keys.map((key) => {
        if (key === 'optic')
          return (
            <OpticField
              key={key}
              label={t('weapon.optic')}
              value={of.texts.optic}
              own={own}
              onChange={write(key)}
              onPick={of.onOptic}
              onTyped={of.onOpticTyped}
            />
          )
        if (key === 'muzzle')
          return (
            <TextInput
              key={key}
              label={t('weapon.muzzle')}
              placeholder={t('weapon.optional')}
              autoComplete="off"
              value={of.texts.muzzle}
              onChange={(e) => write(key)(e.currentTarget.value)}
            />
          )
        if (key === 'otherShots') return null
        return (
          <AmountField
            key={key}
            of={of.sizes[key]}
            label={t(sizeLabels[key])}
            isTried={isTried}
            onTyped={() => {
              of.touch(key)
              onTyped()
            }}
          />
        )
      })}
    </Stack>
  )
}

interface FormProps {
  weapon: OwnWeapon
  change: WeaponChange | undefined
  isTyped: boolean
  onTyped: () => void
  onSave: (weapon: OwnWeapon) => void
  onDelete: () => void
}

/** The values of `parts` to ask for: a click across only where the weapon has or had one, or a side has. */
function keysOf(weapon: OwnWeapon, parts: WeaponChange['parts'], sides: readonly Side[]): DatedKey[] {
  const hasAcross =
    [weapon, ...(weapon.changes ?? []).map((c) => c.was)].some((v) => typeof v.clickAcross === 'number') ||
    sides.some((s) => s.sizes.clickAcross.size !== undefined)
  return parts.flatMap((p) => partKeys[p]).filter((key) => key !== 'clickAcross' || hasAcross)
}

/** Compares what was typed with what `held` anyway, for a new change of today or later: `isSame` where it says nothing else, and `before` with the first value, which else would be taken for not known on the days before. */
function comparedWith(held: DatedValues, keys: readonly DatedKey[], was: DatedValues, is: DatedValues) {
  const isSame =
    keys.length > 0 &&
    keys.every((key) => (is[key] ?? null) === (held[key] ?? null) && (was[key] ?? is[key]) === is[key])
  const first = isSame ? keys[0] : undefined
  return { isSame, before: first && held[first] ? { [first]: held[first], ...was } : was }
}

/** The values of the form, first those of `change`, or of one of today. */
function useChange({ weapon, change }: Pick<FormProps, 'weapon' | 'change'>) {
  const { file } = useBook()
  const staysText = useStaysText()
  const first = change ?? { parts: [], date: today(), note: '', was: {} }
  const [part, setPart] = useState<WeaponChange['parts'][number]>(first.parts[0] ?? 'optic')
  const [date, setDate] = useState(first.date)
  const [note, setNote] = useState(first.note ?? '')
  const [side, setSide] = useState<DaySide | undefined>(change && (change.counts ?? 'both'))
  const heldOn = (day: string): DatedValues => ({
    ...weaponOn(weapon, day),
    ...(change && valuesAfter(weapon, change.id)),
  })
  const before = useSide(first.was)
  const now = useSide(heldOn(date))
  const parts = change?.parts ?? [part]
  const keys = keysOf(weapon, parts, [before, now])
  const isAsked = isShotOn(file.sessions, weapon.id, date)
  const held = heldOn(date)
  const [was, is] = [before.values(keys), now.values(keys)]
  const compared = !change && date >= today() ? comparedWith(held, keys, was, is) : { isSame: false, before: was }
  const text = note.trim()
  return {
    part,
    setPart,
    date,
    setDate: (day: string) => {
      setDate(day)
      setSide(undefined)
      if (!change) now.hold(heldOn(day))
    },
    note,
    setNote,
    side,
    setSide,
    before,
    now,
    keys,
    isAsked,
    isBetween: change !== undefined && !canBeOn(weapon, change.id, date),
    /** What the optic of before leaves to the other one. */
    stays: staysText({ ...(change ? change.was : held), ...was }, is),
    /** All of it holds already; a new barrel, or what has no values, may look the same. */
    isNothing: part !== 'barrel' && text === '' && compared.isSame,
    isUnsaid: part === 'other' && text === '',
    kept: () =>
      withEntered(
        weapon,
        {
          id: change?.id ?? newId(),
          date,
          parts: [...parts],
          ...(text && { note: text }),
          ...countsOf(isAsked ? side : undefined),
        },
        { before: compared.before, now: is },
      ),
  }
}

/** The day of the change, and on which side of it the sessions of that day are. */
function DayFields({ of, onTyped }: { of: ReturnType<typeof useChange>; onTyped: () => void }): ReactElement {
  const t = useText()
  const { date, side, isAsked, isBetween } = of
  return (
    <>
      <DateField
        label={t('change.from')}
        value={date}
        onChange={(day) => {
          of.setDate(day)
          onTyped()
        }}
      />
      {isBetween && (
        <Text size="sm" c="var(--mantine-color-error)" role="status">
          {t('change.between')}
        </Text>
      )}
      {isAsked && !isBetween && (
        <DayQuestion
          value={side}
          onChoose={(next) => {
            of.setSide(next)
            onTyped()
          }}
        />
      )}
    </>
  )
}

function ChangeForm(props: FormProps): ReactElement {
  const { weapon, change, isTyped, onTyped, onSave, onDelete } = props
  const t = useText()
  const form = useChange(props)
  const { part, note, side, before, now, keys, isAsked, isBetween, isUnsaid, stays } = form
  const [isTried, setTried] = useState(false)
  const isNothing = change ? !isTyped : form.isNothing
  const noteField = useRef<HTMLTextAreaElement>(null)
  const save = (e: FormEvent) => {
    e.preventDefault()
    const wrong = before.wrong(keys) ?? now.wrong(keys) ?? (isUnsaid ? noteField : undefined)
    if (!wrong && !isNothing) return onSave(form.kept())
    setTried(true)
    wrong?.current?.focus()
  }
  const sideProps = { keys, weaponId: weapon.id, isTried, onTyped }
  return (
    <form noValidate onSubmit={save}>
      <Stack gap="sm">
        {!change && (
          <NativeSelect
            label={t('change.what')}
            data={weaponParts.map((p) => ({ value: p, label: t(`change.${p}`) }))}
            value={part}
            onChange={(e) => {
              form.setPart(weaponParts[e.currentTarget.selectedIndex] ?? part)
              onTyped()
            }}
          />
        )}
        <DayFields of={form} onTyped={onTyped} />
        {keys.length > 0 && (
          <>
            <SideFields of={before} title={t('change.was')} {...sideProps} />
            <SideFields of={now} title={t('change.now')} {...sideProps} />
            {stays.map((text) => (
              <Text key={text} size="sm">
                {text}
              </Text>
            ))}
          </>
        )}
        <Textarea
          ref={noteField}
          label={t('weapon.notes')}
          size="md"
          autosize
          minRows={1}
          value={note}
          error={isTried && isUnsaid && t('field.missing')}
          onChange={(e) => {
            form.setNote(e.currentTarget.value)
            onTyped()
          }}
        />
        <Group className="sheet-foot" grow>
          {isTried && isNothing && (
            <Text role="alert" size="sm" flex="1 0 100%" maw="none">
              {t('change.nothing')}
            </Text>
          )}
          {change && (
            <Button className="words-wrap" variant="default" color="red" onClick={onDelete}>
              {t('delete')}
            </Button>
          )}
          <Button className="words-wrap" type="submit" disabled={isBetween || (isAsked && side === undefined)}>
            {t('change.save')}
          </Button>
        </Group>
      </Stack>
    </form>
  )
}

/** The sheet for a new change of `weapon`, or to change or delete `change`. */
export function ChangeSheet(props: {
  opened: boolean
  onClose: () => void
  weapon: OwnWeapon
  change?: WeaponChange | undefined
  onDeleted?: () => void
}): ReactElement {
  const { opened, onClose, weapon, change, onDeleted } = props
  const t = useText()
  const { update } = useBook()
  const heldText = useHeldText()
  const changeText = useChangeText()
  const [typed, setTyped] = useState(false)
  const [asking, setAsking] = useState<'discard' | 'delete'>()
  const close = () => {
    setTyped(false)
    setAsking(undefined)
    onClose()
  }
  const store = (next: OwnWeapon, text: string) =>
    update((f) => withOwnWeapon(f, next), { text, action: t('undo'), focus: () => undefined })
  const values = change ? heldText(valuesBefore(weapon, change.id)) : ''
  return (
    <>
      <Sheet
        title={change ? t('change.edit') : t('change.add')}
        opened={opened}
        onClose={() => (typed ? setAsking('discard') : close())}
        closeOnEscape={!asking}
        // one tap beside it is soon done, and no wish to stop
        closeOnClickOutside={false}
      >
        <ChangeForm
          weapon={weapon}
          change={change}
          isTyped={typed}
          onTyped={() => setTyped(true)}
          onSave={(next) => {
            store(next, t('change.saved'))
            close()
          }}
          onDelete={() => setAsking('delete')}
        />
      </Sheet>
      <Confirm
        opened={asking === 'discard'}
        title={t('face.discard.title')}
        text={t('change.discard')}
        action={t('velocities.discard.action')}
        onConfirm={close}
        onClose={() => setAsking(undefined)}
      />
      {change && (
        <Confirm
          opened={asking === 'delete'}
          title={t('change.delete.title')}
          subject={changeText(weapon, change).title}
          text={values ? t('change.delete', { values }) : t('change.delete.none')}
          action={t('delete')}
          onConfirm={() => {
            store(withoutChange(weapon, change.id), t('change.deleted'))
            close()
            onDeleted?.()
          }}
          onClose={() => setAsking(undefined)}
        />
      )}
    </>
  )
}
