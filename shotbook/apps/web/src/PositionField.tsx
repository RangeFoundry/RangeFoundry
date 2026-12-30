/** How a group, or all groups of a session, were shot: the position and what the weapon lay on, in one row that opens a sheet. */
import { TextInput } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { placeKeys, plainText, positions, rests, type Setup, type SetupChange } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { Choices } from './Choices.tsx'
import { DetailsRow } from './DetailsRow.tsx'
import { usePlaceWord } from './setup-text.ts'

addEnglish(enAmmunition)

const words = { position: positions, rest: rests }

/** Buttons for the usual words, of which another tap takes one away again, and a field for any other. */
function PlaceChoice(props: {
  of: (typeof placeKeys)[number]
  value: string | undefined
  onChange: (value: string | undefined, isTyped?: boolean) => void
}): ReactElement {
  const { of, value, onChange } = props
  const t = useText()
  const inWords = usePlaceWord()
  const isWord = words[of].some((word) => word === value)
  const typed = isWord ? '' : (value ?? '')
  return (
    <>
      <Choices
        label={t(`${of}.of`)}
        of={words[of].map((word) => ({ value: word, text: inWords(word) ?? word }))}
        value={words[of].find((word) => word === value)}
        onChoose={(word) => onChange(word === value ? undefined : word)}
        cols={2}
      />
      <TextInput
        label={t('position.own')}
        placeholder={t('weapon.optional')}
        autoComplete="off"
        value={typed}
        onChange={(e) => onChange(e.currentTarget.value || undefined, true)}
        // a phone adds a space after a word; one of the usual words is that one
        onBlur={() => {
          const known = words[of].find((word) => plainText(inWords(word)) === plainText(typed))
          const next = known ?? (typed.trim() || undefined)
          if (typed !== '' && next !== typed) onChange(next, true)
        }}
      />
    </>
  )
}

export function PositionField(props: {
  now: Setup
  onChange: (values: SetupChange, options?: { field: string }) => void
}): ReactElement {
  const { now, onChange } = props
  const t = useText()
  const inWords = usePlaceWord()
  return (
    <DetailsRow
      label={t('setup.position')}
      value={placeKeys.flatMap((key) => inWords(now[key]) ?? []).join(', ')}
      empty={t('weapon.optional')}
    >
      {placeKeys.map((key) => (
        <PlaceChoice
          key={key}
          of={key}
          value={now[key]}
          onChange={(value, isTyped) => onChange({ [key]: value }, isTyped ? { field: key } : undefined)}
        />
      ))}
    </DetailsRow>
  )
}
