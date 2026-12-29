/** What a group was loaded with in place of what its ammunition says. */
import { Button, Group, NativeSelect, Stack } from '@mantine/core'
import { Sheet, useText, ValueButton } from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  inGroup,
  type Load,
  type LoadChange,
  type Session,
  type Group as ShotGroup,
  withField,
} from '@rangefoundry/session-model'
import { addEnglish, enAmmunition, enWeapon } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type FormEvent, type ReactElement, useState } from 'react'
import { type Amount, AmountField, useAmount } from './AmountField.tsx'
import { typedAmount } from './amounts.ts'
import { useBook } from './book.tsx'
import { type Draft, useDraft } from './draft.tsx'
import { useAmmunitionUnits, useLoadChangeText } from './load-text.ts'
import { readAmount } from './read-amount.ts'
import { useSettings } from './settings.tsx'
import type { Change } from './undo.tsx'

addEnglish(enAmmunition)
addEnglish(enWeapon)

const keys = ['charge', 'overallLength', 'baseToOgive'] as const satisfies readonly (keyof LoadChange)[]

type Read = Pick<Partial<Amount>, 'size' | 'error'> & Pick<Amount, 'value'>

function ChangeForm(props: {
  value: LoadChange | undefined
  /** What the ammunition says. */
  load: Load | undefined
  /** Hears of what is typed and not set yet. */
  onDraft: (draft: Draft) => void
  onSave: (value: LoadChange | undefined) => void
}): ReactElement {
  const { value = {}, load, onDraft, onSave } = props
  const t = useText()
  const units = useAmmunitionUnits()
  const held = keys.find((k) => value[k] !== undefined) ?? 'charge'
  const [key, setKey] = useState<keyof LoadChange>(held)
  /** The one typed in last, if any. */
  const [typed, setTyped] = useState<keyof LoadChange>()
  const amounts = {
    charge: useAmount(value.charge, units.charge),
    overallLength: useAmount(value.overallLength, units.overallLength),
    baseToOgive: useAmount(value.baseToOgive, units.baseToOgive),
  }
  const [tried, setTried] = useState(false)
  const { language } = useSettings().display
  /** The value that counts of `all`, first the one `shown`: an empty field that is only looked at takes nothing away. */
  const chosenOf = (all: Record<keyof LoadChange, Read>, shown: keyof LoadChange, last = held) =>
    [shown, last, held].find((k) => all[k].error !== undefined || all[k].size !== undefined)
  /** One that reads in the field as that of the ammunition does is no change. */
  const set = (of: keyof LoadChange | undefined, all: Record<keyof LoadChange, Read>) => {
    const size = of && all[of].size
    if (!of || size === undefined) return onSave(undefined)
    const inField = (x: number | undefined) => typedAmount(x, units[of], language, all[of].value.unit).text
    onSave(inField(size) === inField(load?.[of]) ? undefined : { [of]: si(size) })
  }
  /** Closing the sheet sets the same as the button. */
  const note = (all: Record<keyof LoadChange, Read>, shown: keyof LoadChange, last: keyof LoadChange) => {
    const of = chosenOf(all, shown, last)
    onDraft(of && all[of].error ? {} : { save: () => set(of, all) })
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    const of = chosenOf(amounts, key, typed)
    if (!of || !amounts[of].error) return set(of, amounts)
    setKey(of)
    setTried(true)
    // it is there with the next picture
    setTimeout(() => amounts[of].field.current?.focus())
  }
  return (
    <form noValidate onSubmit={save}>
      <Stack gap="sm">
        <NativeSelect
          label={t('ammunition.inGroup.what')}
          data={keys.map((k) => ({ value: k, label: t(`ammunition.${k}`) }))}
          value={key}
          onChange={(e) => {
            const next = keys[e.currentTarget.selectedIndex] ?? key
            setKey(next)
            if (typed) note(amounts, next, typed)
          }}
        />
        <AmountField
          key={key}
          of={amounts[key]}
          label={t(`ammunition.${key}`)}
          isTried={tried}
          onTyped={(next) => {
            setTyped(key)
            note({ ...amounts, [key]: { ...readAmount(next, units[key], language, t), value: next } }, key, key)
          }}
        />
        <Group className="sheet-foot" grow>
          <Button type="submit">{t('setup.set')}</Button>
        </Group>
      </Stack>
    </form>
  )
}

/** One row where `group` was shot with a load of the user's own, or still has a changed one to clear, else none. */
export function LoadChangeRow(props: { group: ShotGroup; change: Change<Session> }): ReactElement | null {
  const { group, change } = props
  const t = useText()
  const { file } = useBook()
  const changeText = useLoadChangeText()
  const [opened, setOpened] = useState(false)
  const { setDraft, finish, question } = useDraft()
  const { loadChange } = group
  const ammunition = ammunitionOf(file, group)
  if (ammunition?.kind !== 'load' && !loadChange) return null
  return (
    <>
      <ValueButton
        label={t('ammunition.inGroup')}
        value={loadChange && changeText(loadChange)}
        empty={t('ammunition.asLoaded')}
        onClick={() => setOpened(true)}
      />
      <Sheet title={t('ammunition.inGroup')} opened={opened} onClose={() => finish(() => setOpened(false))}>
        <ChangeForm
          value={loadChange}
          load={ammunition?.load}
          onDraft={setDraft}
          onSave={(value) => {
            setDraft(undefined)
            change((s) => inGroup(s, group.id, (g) => withField(g, 'loadChange', value)))
            setOpened(false)
          }}
        />
      </Sheet>
      {question}
    </>
  )
}
