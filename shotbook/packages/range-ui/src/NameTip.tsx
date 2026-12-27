import { Popover } from '@mantine/core'
import { useWindowEvent } from '@mantine/hooks'
import { cloneElement, type HTMLAttributes, type ReactElement, useState } from 'react'

/** Shows `label` over its child while the mouse is on either or a key brought the focus there, until Escape; without a label, never. Mantine's Tooltip would add 6 kB to the first screen, which has its Popover already. */
export function NameTip(props: {
  label: string | undefined
  children: ReactElement<HTMLAttributes<HTMLElement>>
}): ReactElement {
  const { label, children } = props
  const [named, setNamed] = useState(false)
  useWindowEvent('keydown', (e) => e.key === 'Escape' && setNamed(false))
  return (
    <Popover
      opened={named && label !== undefined}
      position="top"
      shadow="none"
      withRoles={false}
      transitionProps={{ duration: 100 }}
    >
      <Popover.Target>
        {cloneElement(children, {
          onPointerEnter: (e) => setNamed(e.pointerType === 'mouse'),
          onPointerLeave: () => setNamed(false),
          onFocus: (e) => setNamed(e.currentTarget.matches(':focus-visible')),
          onBlur: () => setNamed(false),
        })}
      </Popover.Target>
      <Popover.Dropdown
        role="tooltip"
        px="xs"
        py={4}
        fz="sm"
        onPointerEnter={() => setNamed(true)}
        onPointerLeave={() => setNamed(false)}
      >
        {label}
      </Popover.Dropdown>
    </Popover>
  )
}
