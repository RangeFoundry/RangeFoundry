/** The actions of a screen or a session on a phone: one button that opens them in a sheet, with their names. */
import { type ActionIconProps, Button, Stack } from '@mantine/core'
import { Sheet } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, type Ref, useState } from 'react'
import { MenuButton, wrapping } from './ui.tsx'

export interface Action {
  label: string
  icon?: ReactNode
  run: () => void
  /** It has to wait. */
  disabled?: boolean
}

/** The sheet of a menu, for a screen that has its button before this file. */
export function ActionSheet(props: {
  title: string
  actions: readonly Action[]
  opened: boolean
  onClose: () => void
}): ReactElement {
  const { title, actions, opened, onClose } = props
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <Stack gap="xs">
        {actions.map((a) => (
          <Button
            key={a.label}
            {...wrapping}
            variant="default"
            justify="flex-start"
            ta="start"
            leftSection={a.icon}
            disabled={a.disabled ?? false}
            onClick={() => {
              onClose()
              a.run()
            }}
          >
            {a.label}
          </Button>
        ))}
      </Stack>
    </Sheet>
  )
}

export function ActionMenu(
  props: Pick<ActionIconProps, 'hiddenFrom'> & {
    /** The name of the button. */
    label: string
    /** The title of the sheet. */
    title: string
    actions: readonly Action[]
    ref?: Ref<HTMLButtonElement>
  },
): ReactElement {
  const { label, title, actions, ...button } = props
  const [opened, setOpened] = useState(false)
  return (
    <>
      <MenuButton aria-label={label} onClick={() => setOpened(true)} {...button} />
      <ActionSheet title={title} actions={actions} opened={opened} onClose={() => setOpened(false)} />
    </>
  )
}
