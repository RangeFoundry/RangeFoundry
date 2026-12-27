/** The choice of light, dark or the device's theme; Mantine keeps it in this browser. */
import {
  ActionIcon,
  Box,
  type MantineColorScheme,
  Popover,
  SegmentedControl,
  useMantineColorScheme,
  VisuallyHidden,
} from '@mantine/core'
import { NameTip, useText } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react'
import { Icon } from './ui.tsx'

const icons: Readonly<Record<MantineColorScheme, string>> = {
  light:
    'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  dark: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  auto: 'M3 5h18v11H3ZM8 20h8M12 16v4',
}
const themes = ['light', 'dark', 'auto'] as const

/** The three beside each other, each drawn by `show`; one tap or an arrow key switches. */
function Choice({ show }: { show: (theme: MantineColorScheme, name: string) => ReactNode }): ReactElement {
  const t = useText()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  return (
    <SegmentedControl
      aria-label={t('settings.theme')}
      value={colorScheme}
      onChange={setColorScheme}
      data={themes.map((value) => ({ value, label: show(value, t(`settings.${value}`)) }))}
    />
  )
}

export const ThemeChoice = (): ReactElement => <Choice show={(_, name) => name} />

/** One button that steps through the three, and says the new one for a moment: the three have no room on a phone. */
function ThemeStep(): ReactElement {
  const t = useText()
  const { colorScheme, setColorScheme } = useMantineColorScheme()
  const [said, setSaid] = useState<MantineColorScheme>()
  const over = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(over.current), [])
  const name = t(`settings.${colorScheme}`)
  return (
    <>
      <Popover
        opened={said !== undefined}
        onDismiss={() => setSaid(undefined)}
        position="bottom-end"
        shadow="none"
        withRoles={false}
      >
        <Popover.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            aria-label={`${t('settings.theme')}: ${name}`}
            onClick={() => {
              const next = themes[(themes.indexOf(colorScheme) + 1) % themes.length] ?? 'auto'
              setColorScheme(next)
              setSaid(next)
              clearTimeout(over.current)
              over.current = setTimeout(() => setSaid(undefined), 2000)
            }}
          >
            <Icon d={icons[colorScheme]} />
          </ActionIcon>
        </Popover.Target>
        {/* a tap on it goes to what is under it */}
        <Popover.Dropdown px="xs" py={4} fz="sm" aria-hidden="true" style={{ pointerEvents: 'none' }}>
          {name}
        </Popover.Dropdown>
      </Popover>
      <VisuallyHidden role="status">{said && name}</VisuallyHidden>
    </>
  )
}

/** The theme in the header: the three as icons, or one button on a phone, none there while `crowded`. */
export function ThemeSwitch({ crowded }: { crowded: boolean }): ReactElement {
  return (
    <>
      <Box visibleFrom="sm" className="theme-switch">
        <Choice
          show={(theme, name) => (
            <NameTip label={name}>
              <Box component="span" display="flex">
                <Icon d={icons[theme]} />
                <VisuallyHidden>{name}</VisuallyHidden>
              </Box>
            </NameTip>
          )}
        />
      </Box>
      {!crowded && (
        <Box hiddenFrom="sm">
          <ThemeStep />
        </Box>
      )}
    </>
  )
}
