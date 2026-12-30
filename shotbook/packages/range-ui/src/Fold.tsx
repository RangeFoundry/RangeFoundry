import { Group, Paper, Text, UnstyledButton } from '@mantine/core'
import { type ReactElement, type ReactNode, useId, useState } from 'react'
import { LineIcon } from './LineIcon.tsx'

/** The head of a {@link Fold} that says how many rows are under it. */
export const CountedHead = ({ title, n }: { title: string; n: number }): ReactElement => (
  <Group justify="space-between" gap="xs" wrap="nowrap" flex={1}>
    <Text fw={700}>{title}</Text>
    <Text c="dimmed">{n}</Text>
  </Group>
)

/** A row that shows what is under it once it is tapped; with `open` it always does, and is no button. */
export function Fold(props: {
  head: ReactNode
  open?: boolean
  /** What is under it shows at first. */
  startsOpen?: boolean
  /** What is under it is there before it is opened, as a sheet in it can be opened from elsewhere. */
  isKept?: boolean
  /** The user opened it. */
  onOpen?: (() => void) | undefined
  /** With a class it can be found, and take the focus. */
  className?: string
  children: ReactNode
}): ReactElement {
  const { head, open = false, startsOpen = false, isKept = false, onOpen, className, children } = props
  const [opened, setOpened] = useState(startsOpen)
  const content = useId()
  return (
    <Paper withBorder radius="md" {...(className !== undefined && { className, tabIndex: -1 })}>
      {open ? (
        <div className="fold-head">{head}</div>
      ) : (
        <UnstyledButton
          className="fold-head"
          aria-expanded={opened}
          aria-controls={content}
          onClick={() => {
            setOpened(!opened)
            if (!opened) onOpen?.()
          }}
        >
          {head}
          <LineIcon path={opened ? 'M6 15l6-6l6 6' : 'M6 9l6 6l6-6'} />
        </UnstyledButton>
      )}
      <div id={content} className="fold-body" hidden={!open && !opened}>
        {(open || opened || isKept) && children}
      </div>
    </Paper>
  )
}
