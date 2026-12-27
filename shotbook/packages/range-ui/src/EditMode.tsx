import { Flex, Group, UnstyledButton } from '@mantine/core'
import type { HotkeyItem } from '@mantine/hooks'
import type { ReactElement } from 'react'
import { NameTip } from './NameTip.tsx'
import type { DragBox } from './photo-window.ts'
import { useText } from './text.ts'

/** What a tap or a drag does on the target and on the marks of a photo; `aim` sets the point of aim. */
export type EditMode = 'add' | 'move' | 'delete' | 'aim'

const modes = [
  { value: 'add', key: 'A', text: 'mode.add', icon: 'M12 5v14M5 12h14' },
  {
    value: 'move',
    key: 'M',
    text: 'mode.move',
    icon: 'M12 3v18M3 12h18M9 6l3-3l3 3M9 18l3 3l3-3M6 9l-3 3l3 3M18 9l3 3l-3 3',
  },
  { value: 'delete', key: 'D', text: 'delete', icon: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5' },
] as const
const aimMode = {
  value: 'aim',
  key: undefined,
  text: 'target.setAim',
  icon: 'M12 2v6M12 16v6M2 12h6M16 12h6M12 6a6 6 0 1 0 0 12a6 6 0 1 0 0-12',
} as const

/** A line drawing on a 24 px grid, in the colour of the text. */
export const LineIcon = ({ path, size = 18 }: { path: string; size?: number }): ReactElement => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
    <path d={path} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** The tools Add, Move, Delete, with Set aim when `aim` is on; Delete is red, and each tooltip names the key and where it works. */
export function ModeSwitch(props: {
  /** The tool that is on, if any. */
  value: EditMode | undefined
  /** A tool was tapped, also the one that is on. */
  onChange: (mode: EditMode) => void
  aim?: boolean
  /** The keys work on a photo, not on the target. */
  onPhoto?: boolean
  /** One below the other, beside the target. */
  vertical?: boolean
}): ReactElement {
  const { value, onChange, aim = false, onPhoto = false, vertical = false } = props
  // four in a row need the width of a half screen
  const wide = aim ? { lg: 'row' as const } : { xs: 'row' as const }
  const inRow = vertical ? {} : wide
  const t = useText()
  return (
    <Group
      className="mode-switch"
      role="group"
      aria-label={t('mode.label')}
      gap={0}
      wrap="nowrap"
      {...(vertical ? { style: { flexDirection: 'column', alignItems: 'stretch' } } : { grow: true, flex: 1 })}
    >
      {(aim ? [...modes, aimMode] : modes).map(({ value: mode, key, text, icon }) => (
        <NameTip key={mode} label={key && t(onPhoto ? 'mode.keyPhoto' : 'mode.key', { mode: t(text), key })}>
          <UnstyledButton data-mode={mode} aria-pressed={value === mode} onClick={() => onChange(mode)}>
            <Flex
              component="span"
              direction={{ base: 'column', ...inRow }}
              align="center"
              justify="center"
              columnGap={6}
            >
              <LineIcon path={icon} />
              <span>{t(text)}</span>
            </Flex>
          </UnstyledButton>
        </NameTip>
      ))}
    </Group>
  )
}

/** The keys of the modes, for the area of the target or the photo; Escape is `off`. On a button a letter does nothing: spoken words come as letters too. */
export const modeKeys = (onChange: (mode: EditMode) => void, off: () => void): HotkeyItem[] => [
  ...modes.map(
    (m): HotkeyItem => [
      m.key,
      (e) => {
        if (!(e.target as Partial<Element> | null)?.closest?.('button')) onChange(m.value)
      },
    ],
  ),
  ['Escape', off],
]

/** The box of Delete while it is dragged. */
export const BoxShape = ({ box: { from, to } }: { box: DragBox }): ReactElement => (
  <rect
    data-delete-box
    aria-hidden="true"
    x={Math.min(from.x, to.x)}
    y={Math.min(from.y, to.y)}
    width={Math.abs(to.x - from.x)}
    height={Math.abs(to.y - from.y)}
    fill="var(--mantine-color-red-filled)"
    fillOpacity={0.15}
    stroke="var(--mantine-color-red-filled)"
    strokeWidth={2}
    strokeDasharray="6 4"
    vectorEffect="non-scaling-stroke"
  />
)
