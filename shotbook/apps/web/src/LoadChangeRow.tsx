/** What a group was loaded with in place of what its ammunition says. */
import { Button, Group, NativeSelect, Stack } from '@mantine/core'
import { Sheet, useText, ValueButton } from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  inGroup,
  type LoadChange,
  type Session,
  type Group as ShotGroup,
  withField,
} from '@rangefoundry/session-model'
import { addEnglish, enAmmunition, enWeapon } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type FormEvent, type ReactElement, useState } from 'react'
import { type Amount, AmountField, useAmount } from './AmountField.tsx'
import { useBook } from './book.tsx'
import { type Draft, useDraft } from './draft.tsx'
import { useAmmunitionUnits, useLoadChangeText } from './load-text.ts'
import { readAmount } from './read-amount.ts'
import { useSettings } from './settings.tsx'
import type { Change } from './undo.tsx'

addEnglish(enAmmunition)
addEnglish(enWeapon)

const keys = ['charge', 'overallLength', 'baseToOgive'] as const satisfies readonly (keyof LoadChange)[]

type Read = Pick<Partial<Amount>, 'size' | 'error'>

function ChangeForm(props: {
  value: LoadChange | undefined
  /** Hears of what is typed and not set yet. */
  onDraft: (draft: Draft) => void
  onSave: (value: LoadChange | undefined) => void
}): ReactElement {
  const { value = {}, onDraft, onSave } = props
  const t = useText()
  const units = useAmmunitionUnits()
  const held = keys.find((k) => value[k] !== undefined) ?? 'charge'
  const [key, setKey] = useState<keyof LoadChange>(held)
  /** The one typed in last. */
  const [typed, setTyped] = useState(held)
  const amounts = {
    charge: useAmount(value.charge, units.charge),
    overallLength: useAmount(value.overallLength, units.overallLength),
    baseToOgive: useAmount(value.baseToOgive, units.baseToOgive),
  }
  const [tried, setTried] = useState(false)
  const { language } = useSettings().display
  /** The value that counts of `all`: an empty field that is only looked at takes nothing away. */
  const chosenOf = (all: Record<keyof LoadChange, Read>, last: keyof LoadChange) =>
    [key, last, held].find((k) => all[k].error !== undefined || all[k].size !== undefined)
  const set = (of: keyof LoadChange | undefined, size: number | undefined) =>
    onSave(of === undefined || size === undefined ? undefined : { [of]: si(size) })
  const note = (next: Read) => {
    const all = { ...amounts, [key]: next }
    const of = chosenOf(all, key)
    setTyped(key)
    onDraft(of && all[of].error ? {} : { save: () => set(of, of && all[of].size) })
  }
  const save = (e: FormEvent) => {
    e.preventDefault()
    const of = chosenOf(amounts, typed)
    if (!of || !amounts[of].error) return set(of, of && amounts[of].size)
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
          onChange={(e) => setKey(keys[e.currentTarget.selectedIndex] ?? key)}
        />
        <AmountField
          key={key}
          of={amounts[key]}
          label={t(`ammunition.${key}`)}
          isTried={tried}
          onTyped={(next) => note(readAmount(next, units[key], language, t))}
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
  if (ammunitionOf(file, group)?.kind !== 'load' && !loadChange) return null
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
