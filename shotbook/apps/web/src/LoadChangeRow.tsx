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
import { AmountField, useAmount } from './AmountField.tsx'
import { useBook } from './book.tsx'
import { type Draft, useDraft } from './draft.tsx'
import { useAmmunitionUnits, useLoadChangeText } from './load-text.ts'
import { readAmount } from './read-amount.ts'
import { useSettings } from './settings.tsx'
import type { Change } from './undo.tsx'

addEnglish(enAmmunition)
addEnglish(enWeapon)

const keys = ['charge', 'overallLength', 'baseToOgive'] as const satisfies readonly (keyof LoadChange)[]

function ChangeForm(props: {
  value: LoadChange | undefined
  /** Hears of what is typed and not set yet. */
  onDraft: (draft: Draft) => void
  onSave: (value: LoadChange | undefined) => void
}): ReactElement {
  const { value = {}, onDraft, onSave } = props
  const t = useText()
  const units = useAmmunitionUnits()
  const [key, setKey] = useState<keyof LoadChange>(keys.find((k) => value[k] !== undefined) ?? 'charge')
  const charge = useAmount(value.charge, units.charge)
  const length = useAmount(value.overallLength ?? value.baseToOgive, units.overallLength)
  const [tried, setTried] = useState(false)
  const amount = key === 'charge' ? charge : length
  const { language } = useSettings().display
  const set = (of: keyof LoadChange, size: number | undefined) =>
    onSave(size === undefined ? undefined : { [of]: si(size) })
  const note = (of: keyof LoadChange, { size, error }: { size?: number | undefined; error?: string | undefined }) =>
    onDraft(error ? {} : { save: () => set(of, size) })
  const save = (e: FormEvent) => {
    e.preventDefault()
    if (!amount.error) return set(key, amount.size)
    setTried(true)
    amount.field.current?.focus()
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
            note(next, next === 'charge' ? charge : length)
          }}
        />
        <AmountField
          key={key}
          of={amount}
          label={t(`ammunition.${key}`)}
          isTried={tried}
          onTyped={(next) => note(key, readAmount(next, units[key], language, t))}
        />
        <Group className="sheet-foot" grow>
          <Button type="submit">{t('setup.set')}</Button>
        </Group>
      </Stack>
    </form>
  )
}

/** One row where `group` was shot with a load of the user's own, else none. */
export function LoadChangeRow(props: { group: ShotGroup; change: Change<Session> }): ReactElement | null {
  const { group, change } = props
  const t = useText()
  const { file } = useBook()
  const changeText = useLoadChangeText()
  const [opened, setOpened] = useState(false)
  const { setDraft, finish, question } = useDraft()
  if (ammunitionOf(file, group)?.kind !== 'load') return null
  const { loadChange } = group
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
