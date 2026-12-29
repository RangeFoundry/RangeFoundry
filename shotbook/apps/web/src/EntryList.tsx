/** The shots or the velocities of a group as a list, and the sheet that corrects or deletes one. */
import { Box, Group as MantineGroup, Title } from '@mantine/core'
import { EntryEditor, Sheet, useText } from '@rangefoundry/range-ui'
import type { Reading, Shot } from '@rangefoundry/session-model'
import { useBlocker } from '@tanstack/react-router'
import { type ReactElement, type ReactNode, useRef, useState } from 'react'
import { useSettings } from './settings.tsx'
import { Confirm } from './ui.tsx'
import type { ChangeKind } from './undo.tsx'

/** The entry whose sheet is open. After `open` ends it stays, so the sheet does not go blank while it closes. */
interface Picked<T> {
  entry: T
  index: number
  open: boolean
  /** When it was opened: each opening starts a new sheet, so that none holds the draft of an earlier one. */
  opening: number
  /** Its mark on the target, when that had the focus. */
  mark?: SVGElement | undefined
}

/** The entry of `list` that is open in a sheet. */
export function usePicked<T>(list: readonly T[]): {
  picked: Picked<T> | undefined
  pick: (index: number, mark?: SVGElement) => void
  close: () => void
} {
  const [picked, setPicked] = useState<Picked<T>>()
  return {
    picked,
    pick: (index, mark) => {
      const entry = list[index]
      if (entry) setPicked({ entry, index, open: true, opening: Date.now(), mark })
    },
    close: () => setPicked((p) => p && { ...p, open: false }),
  }
}

/** What an entry is: its texts start with it. */
type EntryKind = 'shot' | 'velocity'

/** A sheet from the bottom to correct or delete the picked entry. Closing it saves what was changed, and asks only before it drops a value that cannot be read. */
function EntrySheet<T extends Shot | Reading>(props: {
  title: string
  picked: Picked<T>
  /** Replaces the entry; without one, deletes it. */
  onChange: (entry?: T) => void
  onClose: () => void
  /** The sheet is gone, and the focus with it. */
  onFocusLost: () => void
}): ReactElement {
  const { title, picked, onChange, onClose, onFocusLost } = props
  const t = useText()
  const { display } = useSettings()
  const [asking, setAsking] = useState(false)
  // what the editor of `of` last told; until it has, there is nothing to save
  const told = useRef({ of: picked.entry, entry: picked.entry, ready: true })
  const draft = () =>
    told.current.of === picked.entry ? told.current : { of: picked.entry, entry: picked.entry, ready: true }
  const finish = (change?: () => void) => {
    // a second tap while the sheet closes changes nothing
    if (!picked.open) return
    change?.()
    onClose()
  }
  const save = (entry: T) => finish(entry === picked.entry ? undefined : () => onChange(entry))
  const close = () => (draft().ready ? save(draft().entry) : setAsking(true))
  // only for closing the tab: the sheet handles Back
  useBlocker({
    disabled: !picked.open,
    shouldBlockFn: () => false,
    enableBeforeUnload: () => !draft().ready || draft().entry !== picked.entry,
  })
  return (
    <>
      <Sheet
        opened={picked.open}
        onClose={close}
        closeOnEscape={!asking}
        onExitTransitionEnd={() => {
          const { activeElement } = document
          if (activeElement === document.body || activeElement?.closest('[role="dialog"]')) onFocusLost()
        }}
        title={title}
      >
        <EntryEditor
          entry={picked.entry}
          display={display}
          onSave={save}
          onDelete={() => finish(() => onChange())}
          onDraft={(entry, ready) => {
            told.current = { of: picked.entry, entry, ready }
          }}
        />
      </Sheet>
      <Confirm
        opened={asking}
        title={t('entry.discard.title')}
        text={t('entry.discard')}
        action={t('entry.discard.action')}
        onConfirm={() => save(draft().entry)}
        onClose={() => setAsking(false)}
      />
    </>
  )
}

/** Focuses `to`, or the target where a phone hides the list while the holes are changed. */
const focusOn = (to: HTMLElement | null) => {
  to?.focus({ preventScroll: true })
  if (document.activeElement !== to)
    document.querySelector<SVGElement>('[data-alone] svg[role="group"]')?.focus({ preventScroll: true })
}

/** A heading and its list of entries; a row opens its sheet. */
export function EntryList<T extends Shot | Reading>(props: {
  title: string
  /** Beside the title. */
  action?: ReactNode
  kind: EntryKind
  /** What to say of the entry at `index` beside its number, in the title of its sheet. */
  sayMore?: (index: number) => string | undefined
  list: readonly T[]
  onChange: (list: T[], kind?: ChangeKind) => void
  picking: ReturnType<typeof usePicked<T>>
  children: ReactNode
}): ReactElement {
  const { title, kind, list, onChange, picking, sayMore } = props
  const t = useText()
  const { picked } = picking
  const area = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusHeading = () => focusOn(heading.current)
  /** The button of the row at `index`, or the heading when the row is gone. */
  const focusRow = (index: number) => {
    const button = area.current?.querySelector<HTMLElement>(`[aria-label="${t(`${kind}.edit`, { n: index + 1 })}"]`)
    focusOn(button ?? heading.current)
  }
  return (
    <Box ref={area} data-list={kind}>
      <MantineGroup justify="space-between" mb={4}>
        <Title order={2} size="h4" ref={heading} tabIndex={-1}>
          {title}
        </Title>
        {props.action}
      </MantineGroup>
      {props.children}
      {picked && (
        <EntrySheet
          key={picked.opening}
          title={[t(`${kind}.title`, { n: picked.index + 1 }), sayMore?.(picked.index)].filter(Boolean).join(' · ')}
          picked={picked}
          onChange={(entry) => {
            // only the entry the sheet was opened for
            const index = list.indexOf(picked.entry)
            if (index < 0) return
            if (entry) return onChange(list.with(index, entry))
            onChange(list.toSpliced(index, 1), {
              done: { text: t(`${kind}.deleted`, { n: index + 1 }), action: t('undo.delete'), focus: focusHeading },
            })
          }}
          onClose={picking.close}
          onFocusLost={() =>
            picked.mark?.isConnected ? picked.mark.focus({ preventScroll: true }) : focusRow(picked.index)
          }
        />
      )}
    </Box>
  )
}
