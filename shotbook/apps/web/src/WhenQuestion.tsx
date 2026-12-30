/** From when a new value of a weapon holds: earlier sessions keep what they were shot with. */
import { Button, Group, Stack, Text } from '@mantine/core'
import { Sheet, useText } from '@rangefoundry/range-ui'
import {
  askingKeys,
  canStartOn,
  isShotOn,
  newId,
  type OwnWeapon,
  today,
  type WeaponChange,
  withEdit,
} from '@rangefoundry/session-model'
import { addEnglish, enChange } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { Choices } from './Choices.tsx'
import { useMovedText, useStaysText } from './change-text.ts'
import { DateField } from './DateField.tsx'

addEnglish(enChange)

/** On which side of a change the sessions of its day are; `both` also where the user does not know. */
export type DaySide = NonNullable<WeaponChange['counts']> | 'both'

/** What a change keeps of the answer. */
export const countsOf = (side: DaySide | undefined): Pick<WeaponChange, 'counts'> =>
  side === undefined || side === 'both' ? {} : { counts: side }

/** Asks it with nothing chosen: a wrong answer would be saved unseen. */
export function DayQuestion(props: { value: DaySide | undefined; onChoose: (side: DaySide) => void }): ReactElement {
  const t = useText()
  return (
    <Choices
      label={t('change.day')}
      of={(['before', 'after', 'both'] as const).map((value) => ({ value, text: t(`change.day.${value}`) }))}
      {...props}
    />
  )
}

/** What the form of a weapon was saved with. */
export interface EditedWeapon {
  before: OwnWeapon
  next: OwnWeapon
  isNewBarrel: boolean
}

function WhenForm({ of, onDone }: { of: EditedWeapon; onDone: (weapon: OwnWeapon) => void }): ReactElement {
  const { before, next, isNewBarrel } = of
  const t = useText()
  const { file } = useBook()
  const movedText = useMovedText()
  const staysText = useStaysText()
  const [when, setWhen] = useState<'today' | 'otherDay' | 'always'>('today')
  const [day, setDay] = useState(today())
  const [side, setSide] = useState<DaySide>()
  const isDated = when !== 'always'
  const date = when === 'otherDay' ? day : today()
  const isAsked = isDated && isShotOn(file.sessions, before.id, date)
  const isTooEarly = isDated && !canStartOn(before, next, { date, isNewBarrel })
  const keys = askingKeys(before, next)
  const was = Object.fromEntries(keys.map((key) => [key, before[key] ?? null]))
  const waits = isTooEarly || (isAsked && side === undefined)
  const answers = isNewBarrel ? (['today', 'otherDay'] as const) : (['today', 'otherDay', 'always'] as const)
  return (
    <Stack gap="sm">
      <div>
        {isNewBarrel && <Text>{t('change.barrel')}</Text>}
        {[...movedText(was, next, true), ...(keys.includes('optic') ? staysText(before, next) : [])].map((text) => (
          <Text key={text} style={{ overflowWrap: 'anywhere' }}>
            {text}
          </Text>
        ))}
      </div>
      <Choices
        label={t('change.when')}
        hasLabel={false}
        of={answers.map((value) => ({ value, text: t(`change.${value}`) }))}
        value={when}
        onChoose={setWhen}
      />
      {when === 'otherDay' && (
        <DateField
          label={t('change.from')}
          value={day}
          onChange={(other) => {
            setDay(other)
            setSide(undefined)
          }}
        />
      )}
      {isTooEarly && (
        <Text size="sm" c="var(--mantine-color-error)" role="status">
          {t('change.tooEarly')}
        </Text>
      )}
      {isAsked && !isTooEarly && <DayQuestion value={side} onChoose={setSide} />}
      <Text size="sm" c="dimmed">
        {t('change.when.why')}
      </Text>
      <Group className="sheet-foot" grow>
        <Button
          className="words-wrap"
          disabled={waits}
          onClick={() =>
            onDone(
              isDated
                ? withEdit(before, next, { id: newId(), date, isNewBarrel, ...countsOf(isAsked ? side : undefined) })
                : next,
            )
          }
        >
          {t('save')}
        </Button>
      </Group>
    </Stack>
  )
}

/** Asks it once a value was changed or taken away; closed without an answer the form is there as it was. */
export function WhenQuestion(props: {
  of: EditedWeapon | undefined
  onClose: () => void
  onDone: (weapon: OwnWeapon) => void
}): ReactElement {
  const { of, onClose, onDone } = props
  const t = useText()
  return (
    <Sheet title={t('change.when')} opened={of !== undefined} onClose={onClose} closeOnClickOutside={false}>
      {of && <WhenForm of={of} onDone={onDone} />}
    </Sheet>
  )
}
