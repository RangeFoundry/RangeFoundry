/** How a group, or all groups of a session, were shot: the position and what the weapon lay on, in one row that opens a sheet. */
import { Button, SimpleGrid, Stack, Text, TextInput } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { placeKeys, plainText, positions, rests, type Setup, type SetupChange } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { DetailsRow } from './DetailsRow.tsx'
import { usePlaceWord } from './setup-text.ts'
import { wrapping } from './ui.tsx'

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
    <Stack gap="xs" role="group" aria-label={t(`${of}.of`)}>
      <Text size="sm" fw={700}>
        {t(`${of}.of`)}
      </Text>
      <SimpleGrid cols={2} spacing="xs">
        {words[of].map((word) => (
          <Button
            key={word}
            {...wrapping}
            mih={44}
            px="xs"
            // the longest word has to break on a narrow phone
            styles={{ label: { ...wrapping.styles.label, hyphens: 'auto' } }}
            variant={word === value ? 'light' : 'default'}
            aria-pressed={word === value}
            onClick={() => onChange(word === value ? undefined : word)}
          >
            {inWords(word)}
          </Button>
        ))}
      </SimpleGrid>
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
    </Stack>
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
