/** What can be done with one session: save it to a file of its own, its shots to a table, compare it, duplicate it, delete it. */
import { ActionIcon, Group } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { NameTip, sessionLabel, useText } from '@rangefoundry/range-ui'
import { sessionFileName, withAdded } from '@rangefoundry/session-file'
import { newId, type Session } from '@rangefoundry/session-model'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useRef, useState } from 'react'
import { type Action, ActionMenu } from './ActionMenu.tsx'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { copyPhotos, takePhotos } from './photos.ts'
import { useSettings } from './settings.tsx'
import { useShotsCsv } from './shots-csv.ts'
import { Confirm, Icon } from './ui.tsx'

const icons = {
  save: <Icon d="M12 4v11M7 11l5 5l5-5M4 20h16" size={20} />,
  table: <Icon d="M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14" size={20} />,
  compare: <Icon d="M4 4h7v16H4zM13 4h7v16h-7z" size={20} />,
  duplicate: <Icon d="M9 9h11v11H9zM5 15H4V4h11v1" size={20} />,
  delete: <Icon d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" size={20} />,
}

/** The look of the buttons beside the title of a session, which stays the first thing seen. */
const quiet = { variant: 'subtle', color: 'gray', c: 'dimmed' } as const

const iconOf = (a: Action) => (
  <NameTip key={a.label} label={a.label}>
    <ActionIcon {...quiet} aria-label={a.label} onClick={a.run} disabled={a.disabled ?? false}>
      {a.icon}
    </ActionIcon>
  </NameTip>
)

/** Buttons where there is room; on a phone one button that opens them in a sheet. `leave` goes to the list after a change: it shows the result and the Undo. */
export function SessionActions(props: { session: Session; leave?: boolean; print?: Action | undefined }): ReactElement {
  const { session, leave = false, print } = props
  const t = useText()
  const { update, saveSession } = useBook()
  const saveCsv = useShotsCsv()
  const { display } = useSettings()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const more = useRef<HTMLButtonElement>(null)
  // only the ones shown: each card of a long list has them
  const phone = useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })
  // once there the menu stays, hidden on a wide screen: a turned phone leaves its sheet open
  const [menu, setMenu] = useState(phone)
  if (phone && !menu) setMenu(true)
  const toList = async () => {
    if (leave) await navigate({ to: '/sessions' })
  }
  const duplicate = () => {
    const id = newId()
    update((f) => withAdded(f, session, id, t('session.copy')), {
      text: t('session.duplicated'),
      action: t('undo'),
      focus: focusTitle,
      flip: copyPhotos(session, id),
    })
    void toList()
  }
  const remove = () => {
    update((f) => ({ ...f, sessions: f.sessions.filter((s) => s.id !== session.id) }), {
      text: t('session.deleted'),
      action: t('undo.delete'),
      focus: focusTitle,
      flip: takePhotos(session.id, session.groups),
    })
    // the button that had the focus goes with the session
    void toList().then(focusTitle)
  }
  const actions: Action[] = [
    { label: t('session.saveFile'), icon: icons.save, run: () => void saveSession(session) },
    {
      label: t('file.csv'),
      icon: icons.table,
      run: () => saveCsv?.([session], sessionFileName(session, '.csv')),
      disabled: !saveCsv,
    },
    {
      label: t('compare.this'),
      icon: icons.compare,
      run: () => void navigate({ to: '/compare', search: { kind: 'sessions', pick: [session.id] } }),
      disabled: session.groups.length === 0,
    },
    ...(print ? [print] : []),
    { label: t('session.duplicate'), icon: icons.duplicate, run: duplicate },
    { label: t('delete'), icon: icons.delete, run: () => setConfirmDelete(true) },
  ]
  const of = { session: sessionLabel(session, display.language) }
  return (
    <>
      {!phone && (
        <Group gap={0} wrap="nowrap" role="group" aria-label={t('session.actions', of)}>
          {actions.map(iconOf)}
        </Group>
      )}
      {menu && (
        <ActionMenu ref={more} label={t('session.actions', of)} title={of.session} actions={actions} hiddenFrom="sm" />
      )}
      <Confirm
        opened={confirmDelete}
        title={t('session.delete.title')}
        subject={of.session}
        text={t('session.delete.text')}
        action={t('delete')}
        onConfirm={remove}
        onClose={() => {
          setConfirmDelete(false)
          // on a phone the question was asked from the sheet, which is gone; elsewhere this button is hidden and takes no focus
          more.current?.focus()
        }}
      />
    </>
  )
}
