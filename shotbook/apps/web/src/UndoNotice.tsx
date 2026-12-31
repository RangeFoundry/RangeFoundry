/** The notice with an Undo, apart from the steps of a group: the first screen shows it, and needs none of those. */
import { Button, CloseButton, Group, Paper, Text } from '@mantine/core'
import { LineIcon, useText } from '@rangefoundry/range-ui'
import { type ReactElement, useState } from 'react'
import type { Book } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import type { Undo } from './undo.tsx'

/** Says what was just deleted or added, with an Undo where there is one, wherever the page is scrolled to; `inPage` as a quiet line of the page, which covers no button below it. */
export function UndoNotice(props: {
  undo: Pick<Undo, 'undo' | 'notice'> & Partial<Pick<Book, 'closeNotice'>>
  inPage?: boolean
}): ReactElement {
  const { undo, notice, closeNotice } = props.undo
  const t = useText()
  const [closed, setClosed] = useState<typeof notice>()
  const said = notice && notice !== closed && (
    <Paper {...(!props.inPage && { withBorder: true, shadow: 'md' })} className="notice">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text size="sm">
          {props.inPage && <LineIcon path="M5 12.5l4.5 4.5L19 7.5" />}
          {notice.text}
        </Text>
        {notice.action !== undefined && (
          <Button
            variant="default"
            onClick={() => {
              notice.focus()
              undo()
            }}
          >
            {notice.action}
          </Button>
        )}
        <CloseButton
          aria-label={t('close')}
          onClick={() => {
            if (notice.action === undefined) focusTitle()
            else notice.focus()
            setClosed(notice)
            closeNotice?.()
          }}
        />
      </Group>
    </Paper>
  )
  return (
    <div role="status" className={props.inPage ? 'undo-line' : 'undo-notice'}>
      {said}
    </div>
  )
}
