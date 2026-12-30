/** A row that says what some fields hold, and opens them in a sheet, saved as they are typed. */
import { Button, Group, Stack, Text } from '@mantine/core'
import { Sheet, useText, ValueButton } from '@rangefoundry/range-ui'
import { type ReactElement, type ReactNode, useState } from 'react'
import { useUnsaved } from './unsaved.ts'

/** Says that there is no need to save, but for a group that is in no file yet. */
export function SavedAsTyped(): ReactElement {
  const t = useText()
  const isSaved = useUnsaved() === undefined
  return (
    <Text size="sm" c="dimmed" flex="1 1 10rem">
      {isSaved && t('group.details.saved')}
    </Text>
  )
}

/** The fields of a row in their sheet, which a page with another way to them opens without the row. */
export function DetailsSheet(props: {
  title: string
  opened: boolean
  onClose: () => void
  /** Stands beside Done, in place of what says that all is saved as it is typed. */
  note?: string | undefined
  children: ReactNode
}): ReactElement {
  const { title, opened, onClose, note, children } = props
  const t = useText()
  return (
    <Sheet title={title} opened={opened} onClose={onClose}>
      <Stack gap="sm">
        {children}
        <Group className="sheet-foot" justify="space-between" gap="sm">
          {note === undefined ? (
            <SavedAsTyped />
          ) : (
            <Text size="sm" c="dimmed" flex="1 1 10rem">
              {note}
            </Text>
          )}
          <Button onClick={onClose}>{t('done')}</Button>
        </Group>
      </Stack>
    </Sheet>
  )
}

/** What some fields say in one line; a tap opens them in a sheet. */
export function DetailsRow(props: {
  /** What the row shows, and its sheet holds. */
  label: string
  /** The title of the sheet, where the row says more. */
  title?: string
  value: string
  suggestion?: string
  /** Where the suggestion comes from, or all that is suggested. */
  mark?: ReactNode
  id?: string
  onConfirm?: () => void
  /** What the row says while it is empty. */
  empty?: string
  twoLines?: boolean
  /** What a tap does, at the right. */
  action?: string
  /** Closes the sheet with `close` once nothing in it is left to save. */
  onClosing?: (close: () => void) => void
  note?: string
  children: ReactNode
}): ReactElement {
  const { label, value, suggestion, mark, id, onConfirm, empty, twoLines, action, children } = props
  const { onClosing = (go) => go(), note } = props
  const [open, setOpen] = useState(false)
  const close = () => onClosing(() => setOpen(false))
  return (
    <>
      <ValueButton
        label={label}
        value={value || undefined}
        suggestion={suggestion || undefined}
        mark={mark}
        id={id}
        partly
        empty={empty}
        twoLines={twoLines}
        action={action}
        onClick={() => setOpen(true)}
        {...(onConfirm && { onConfirm })}
      />
      <DetailsSheet title={props.title ?? label} opened={open} onClose={close} note={note}>
        {children}
      </DetailsSheet>
    </>
  )
}
