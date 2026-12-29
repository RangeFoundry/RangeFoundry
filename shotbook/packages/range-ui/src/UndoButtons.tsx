import { ActionIcon, Group, VisuallyHidden } from '@mantine/core'
import { type HotkeyItem, useWindowEvent } from '@mantine/hooks'
import { type ReactElement, type ReactNode, useState } from 'react'
import { onKeys } from './keys.ts'
import { LineIcon } from './LineIcon.tsx'
import { NameTip } from './NameTip.tsx'
import { useText } from './text.ts'
import { isWindowOpen } from './windows.ts'

/** The two ways through the changes. */
export interface History {
  undo: () => void
  canUndo: boolean
  /** What Undo takes back, in words, where that is known. */
  undoes?: string | undefined
  redo: () => void
  canRedo: boolean
  redoes?: string | undefined
  /** The last step, to say it; `n` counts them, so that the same words are said again. */
  said?: { way: 'undo' | 'redo'; n: number } | undefined
}

/** Undo and Redo as two icons, each with what it takes back or brings again and its keys in the tooltip; a screen reader hears each step, by key too. `instead` stands in their place. */
export function UndoButtons({ history: h, instead }: { history: History; instead?: ReactNode }): ReactElement {
  const t = useText()
  const [hasRedo, setHasRedo] = useState(h.canRedo)
  // once there it stays: what a key or a finger is on does not go
  if (h.canRedo && !hasRedo) setHasRedo(true)
  const buttons = [
    {
      name: t('undo'),
      keys: 'Ctrl+Z',
      aria: 'Control+Z Meta+Z',
      icon: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
      on: h.canUndo,
      what: h.undoes,
      run: h.undo,
    },
    {
      name: t('redo'),
      keys: 'Ctrl+Shift+Z, Ctrl+Y',
      aria: 'Control+Shift+Z Meta+Shift+Z Control+Y',
      icon: 'M15 14l5-5l-5-5M20 9H10a6 6 0 0 0 0 12h3',
      on: h.canRedo,
      what: h.redoes,
      run: h.redo,
    },
  ]
  return (
    <Group gap={4} wrap="nowrap">
      {instead ||
        (hasRedo ? buttons : buttons.slice(0, 1)).map(({ name, keys, aria, icon, on, what, run }) => (
          <NameTip key={name} label={`${what === undefined ? name : t('undo.what', { way: name, what })} (${keys})`}>
            {/* not `disabled`, which drops the focus and with it the keys of the screen */}
            <ActionIcon
              variant="default"
              aria-label={name}
              // no part of the name: voice control finds the button by the same one all the time
              aria-description={what}
              aria-keyshortcuts={aria}
              aria-disabled={!on}
              data-disabled={!on}
              onClick={() => on && run()}
            >
              <LineIcon path={icon} size={20} />
            </ActionIcon>
          </NameTip>
        ))}
      <VisuallyHidden role="status">
        {h.said && <span key={h.said.n}>{t(h.said.way === 'undo' ? 'undone' : 'redone')}</span>}
      </VisuallyHidden>
    </Group>
  )
}

/** The keys of Undo and Redo; Cmd works as Ctrl does, but for Y, which is the browser's history there. */
export const undoKeys = (h: Pick<History, 'undo' | 'redo'>): HotkeyItem[] => [
  ['mod+Z', h.undo],
  ['mod+shift+Z', h.redo],
  ['ctrl+Y', h.redo],
]

/** Undo and Redo by key anywhere on the screen while `on`, but not under an open window, also when nothing in it has the focus. */
export function useUndoKeys(h: History, on: boolean): void {
  const onKey = onKeys(undoKeys(h))
  useWindowEvent('keydown', (e) => {
    if (on && !isWindowOpen()) onKey(e)
  })
}
