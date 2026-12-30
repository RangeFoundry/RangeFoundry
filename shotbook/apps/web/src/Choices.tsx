/** A few answers as buttons, of which one holds; each says so to a screen reader. */
import { Button, SimpleGrid, Stack, Text } from '@mantine/core'
import type { ReactElement } from 'react'
import { wrapping } from './ui.tsx'

export function Choices<T extends string>(props: {
  label: string
  /** Off where the title of the window says it. */
  hasLabel?: boolean
  of: readonly { value: T; text: string }[]
  value: T | undefined
  onChoose: (value: T) => void
  cols?: number
}): ReactElement {
  const { label, hasLabel = true, of, value, onChoose, cols = 1 } = props
  return (
    <Stack gap="xs" role="group" aria-label={label}>
      {hasLabel && (
        <Text size="sm" fw={700}>
          {label}
        </Text>
      )}
      <SimpleGrid cols={cols} spacing="xs">
        {of.map((o) => (
          <Button
            key={o.value}
            {...wrapping}
            mih={44}
            px="xs"
            // the longest word has to break on a narrow phone
            styles={{ label: { ...wrapping.styles.label, hyphens: 'auto' } }}
            variant={o.value === value ? 'light' : 'default'}
            aria-pressed={o.value === value}
            onClick={() => onChoose(o.value)}
          >
            {o.text}
          </Button>
        ))}
      </SimpleGrid>
    </Stack>
  )
}
