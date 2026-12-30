/** A part of a form, folded away: its row says what is in it. */
import { Stack, Text } from '@mantine/core'
import { Fold } from '@rangefoundry/range-ui'
import type { ReactElement, ReactNode } from 'react'

/** What a fold says of its values, or the names of its fields where it has none. */
export const saysOf = (values: readonly (string | undefined)[], names: readonly string[]): string =>
  values.filter(Boolean).join(' · ') || names.join(', ')

export function PartFold(props: {
  title: string
  /** What is set in it, or what may be set there. */
  says?: string | undefined
  /** Shows what is wrong in it. */
  open?: boolean
  onOpen?: () => void
  children: ReactNode
}): ReactElement {
  const { title, says, open = false, onOpen, children } = props
  return (
    <Fold
      open={open}
      onOpen={onOpen}
      head={
        <span style={{ paddingBlock: '0.4rem', minWidth: 0, overflowWrap: 'anywhere' }}>
          <b>{title}</b>
          {says && (
            <Text component="span" display="block" size="sm" lh={1.3} c="dimmed">
              {says}
            </Text>
          )}
        </span>
      }
    >
      <Stack gap="sm">{children}</Stack>
    </Fold>
  )
}
