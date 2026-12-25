/** The one note of a session, on its screen and on that of each group: a row with up to two lines of it, or `short` one, that opens it in a sheet. */
import { NoteField, useText } from '@rangefoundry/range-ui'
import { type Session, usedNotes } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useBook } from './book.tsx'
import { DetailsRow } from './SessionDetails.tsx'

export function SessionNote(props: {
  session: Session
  onChange: (text: string) => void
  short?: boolean
}): ReactElement {
  const { session, onChange, short = false } = props
  const t = useText()
  const { file } = useBook()
  return (
    <DetailsRow
      label={t('session.notes')}
      // blanks and empty lines around it would take the place of the words
      value={session.notes?.trim() ?? ''}
      empty={t('note.add')}
      twoLines={!short}
    >
      <NoteField
        value={session.notes}
        onChange={onChange}
        // without this session: its chips stay in place while it is typed in
        earlier={usedNotes(file.sessions.filter((s) => s.id !== session.id))}
      />
    </DetailsRow>
  )
}
