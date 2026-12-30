/** The fields of a weapon of the user's own below its name: first the sight and the trigger, then the rest in parts that are folded away. */
import { Button, Checkbox, Group, Stack, Textarea, TextInput } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { unbroken, useText } from '@rangefoundry/range-ui'
import { newSession, withField } from '@rangefoundry/session-model'
import { addEnglish, enChange } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { type Amount, AmountField } from './AmountField.tsx'
import { amountText } from './amounts.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { CountField } from './CountField.tsx'
import { PartFold, saysOf } from './PartFold.tsx'
import { OpticField } from './SuggestField.tsx'
import { useSettings } from './settings.tsx'
import type { WeaponForm } from './weapon-form.ts'
import { barrelShots } from './weapon-use.ts'

addEnglish(enChange)

/** Its cartridge goes with nothing else set. */
const nowhere = { session: newSession('') }

interface Props {
  of: WeaponForm
  isTried: boolean
}

function useSizeSaid(): (amount: Amount) => string | undefined {
  const { language } = useSettings().display
  return ({ size, units }) => (size === undefined ? undefined : unbroken(amountText(size, units, language)))
}

function Sight({ of, isTried }: Props): ReactElement {
  const t = useText()
  const { draft, change, sizes, typed, isAcross } = of
  const { click, clickAcross } = sizes
  const onSized = (key: 'click' | 'clickAcross') => () => {
    typed(key)
    change(draft)
  }
  return (
    <>
      <OpticField
        label={t('weapon.optic')}
        value={draft.optic ?? ''}
        own={of.ownOptics}
        onChange={(optic) => change(withField(draft, 'optic', optic))}
        onPick={of.onOptic}
        onTyped={of.onOpticTyped}
      />
      <AmountField
        of={click}
        label={t('weapon.click')}
        unitLabel={t('weapon.clickUnit')}
        isTried={isTried}
        onTyped={onSized('click')}
      />
      <Checkbox
        size="md"
        label={t('weapon.across')}
        checked={isAcross}
        onChange={(e) => of.setAcross(e.currentTarget.checked)}
      />
      {isAcross && (
        <AmountField
          of={clickAcross}
          label={t('weapon.clickAcross')}
          isTried={isTried}
          onTyped={onSized('clickAcross')}
        />
      )}
    </>
  )
}

function Barrel({ of, isTried }: Props): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { language } = useSettings().display
  const said = useSizeSaid()
  const { id, draft, change, sizes, typed, otherShots, shotsNow } = of
  const { barrelLength, twist } = sizes
  const turn = said(twist)
  const { n } = barrelShots(file, { ...draft, id })
  return (
    <PartFold
      title={t('weapon.barrel')}
      says={saysOf(
        [
          said(barrelLength),
          turn && unbroken(t('weapon.twist.of', { twist: turn })),
          shotsNow && t('count.shots', { n: shotsNow.count }),
        ],
        [t('weapon.barrelLength'), t('weapon.twist.short'), t('weapon.otherShots')],
      )}
      open={isTried && [barrelLength, twist, otherShots].some((a) => a.error !== undefined)}
    >
      <AmountField
        of={barrelLength}
        label={t('weapon.barrelLength')}
        isTried={isTried}
        onTyped={() => {
          typed('barrelLength')
          change(draft)
        }}
      />
      <AmountField of={twist} label={t('weapon.twist')} isTried={isTried} onTyped={() => change(draft)} />
      <CountField
        of={otherShots}
        label={t('weapon.otherShots')}
        about={
          shotsNow &&
          t('weapon.otherShots.date', { date: dayText(shotsNow.date, language), n: formatNumber(n, 0, language) })
        }
        isTried={isTried}
        onTyped={() => change(draft)}
      />
      {id !== undefined && (
        <Group>
          <Button
            className="words-wrap"
            variant={of.isNewBarrel ? 'light' : 'default'}
            aria-pressed={of.isNewBarrel}
            onClick={() => {
              of.setNewBarrel(!of.isNewBarrel)
              change(draft)
            }}
          >
            {t('change.barrel')}
          </Button>
        </Group>
      )}
    </PartFold>
  )
}

function Rest({ of, isTried }: Props): ReactElement {
  const t = useText()
  const said = useSizeSaid()
  const { draft, change, sizes } = of
  const text = (key: 'muzzle' | 'variant') => (
    <TextInput
      label={t(`weapon.${key}`)}
      placeholder={t('weapon.optional')}
      autoComplete="off"
      value={draft[key] ?? ''}
      onChange={(e) => change(withField(draft, key, e.currentTarget.value))}
    />
  )
  const { zeroDistance } = sizes
  return (
    <PartFold
      title={t('weapon.part.rest')}
      says={[draft.muzzle, draft.variant, said(zeroDistance)].filter(Boolean).join(' · ')}
      open={isTried && zeroDistance.error !== undefined}
    >
      {text('muzzle')}
      {text('variant')}
      <AmountField of={zeroDistance} label={t('weapon.zeroDistance')} isTried={isTried} onTyped={() => change(draft)} />
    </PartFold>
  )
}

export function WeaponFields({ of, isTried, hasNote }: Props & { hasNote: boolean }): ReactElement {
  const t = useText()
  const { draft, change, typed, sizes } = of
  return (
    <Stack gap="sm">
      <CartridgePicker
        place={nowhere}
        value={draft.cartridgeId}
        empty={t('weapon.optional')}
        onChange={(id) => {
          typed('cartridgeId')
          change(withField(draft, 'cartridgeId', id))
        }}
      />
      <Sight of={of} isTried={isTried} />
      <AmountField
        of={sizes.triggerPull}
        label={t('weapon.triggerPull')}
        isTried={isTried}
        onTyped={() => change(draft)}
      />
      <Barrel of={of} isTried={isTried} />
      <Rest of={of} isTried={isTried} />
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
    </Stack>
  )
}
