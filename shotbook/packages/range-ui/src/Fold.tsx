import { Paper, UnstyledButton } from '@mantine/core'
import { type ReactElement, type ReactNode, useId, useState } from 'react'
import { LineIcon } from './LineIcon.tsx'

/** A row that shows what is under it once it is tapped; with `open` it always does, and is no button. */
export function Fold(props: {
  head: ReactNode
  open?: boolean
  /** What is under it shows at first. */
  startsOpen?: boolean
  /** With a class it can be found, and take the focus. */
  className?: string
  children: ReactNode
}): ReactElement {
  const { head, open = false, startsOpen = false, className, children } = props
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
          onClick={() => setOpened(!opened)}
        >
          {head}
          <LineIcon path={opened ? 'M6 15l6-6l6 6' : 'M6 9l6 6l6-6'} />
        </UnstyledButton>
      )}
      <div id={content} className="fold-body" hidden={!open && !opened}>
        {(open || opened) && children}
      </div>
    </Paper>
  )
}
