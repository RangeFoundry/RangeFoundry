/** What can be done with one session: save it to a file of its own, its shots to a table, compare it, duplicate it, delete it. */
import { Button, Checkbox, Group, Text } from '@mantine/core'
import { sessionLabel, useText, useWide } from '@rangefoundry/range-ui'
import { hidesLoads, sessionFileName, withAdded } from '@rangefoundry/session-file'
import { newId, type Session } from '@rangefoundry/session-model'
import { addEnglish, enAmmunition } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useRef, useState } from 'react'
import { type Action, ActionMenu } from './ActionMenu.tsx'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { copyPhotos, takePhotos } from './photos.ts'
import { useSettings } from './settings.tsx'
import { useShotsCsv } from './shots-csv.ts'
import { Confirm, Icon, Question, wrapping } from './ui.tsx'

addEnglish(enAmmunition)

const icons = {
  save: <Icon d="M12 4v11M7 11l5 5l5-5M4 20h16" size={20} />,
  table: <Icon d="M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14" size={20} />,
  compare: <Icon d="M4 4h7v16H4zM13 4h7v16h-7z" size={20} />,
  duplicate: <Icon d="M9 9h11v11H9zM5 15H4V4h11v1" size={20} />,
  delete: <Icon d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" size={20} />,
}

/** On a card its name stays the first thing seen. */
const InWords = ({ of, isQuiet }: { of: Action; isQuiet: boolean }): ReactElement => (
  <Button
    {...(isQuiet ? { variant: 'subtle', color: 'gray', c: 'dimmed' } : { variant: 'default' })}
    disabled={of.disabled ?? false}
    onClick={of.run}
  >
    {of.label}
  </Button>
)

/** `save` saves `session` to a file of its own. Where that leaves out how its ammunition was loaded, `question` says so first, and lets the user tick it. */
function useSave(session: Session, onClosed: () => void): { save: () => void; question: ReactElement } {
  const t = useText()
  const { file, saveSession } = useBook()
  const [asking, setAsking] = useState(false)
  const [withLoads, setWithLoads] = useState(false)
  const close = () => {
    setAsking(false)
    setWithLoads(false)
    onClosed()
  }
  const save = () => {
    if (hidesLoads(session, file)) setAsking(true)
    else void saveSession(session)
  }
  const question = (
    <Question
      opened={asking}
      onClose={close}
      title={t('session.saveFile')}
      closeButtonProps={{ 'aria-label': t('close') }}
      text={
        <>
          <Text>{t('ammunition.passOn')}</Text>
          <Checkbox
            label={t('ammunition.passOn.with')}
            checked={withLoads}
            onChange={(e) => setWithLoads(e.currentTarget.checked)}
          />
        </>
      }
    >
      <Button variant="default" onClick={close}>
        {t('cancel')}
      </Button>
      <Button
        {...wrapping}
        onClick={() => {
          void saveSession(session, withLoads)
          close()
        }}
      >
        {t('session.saveFile')}
      </Button>
    </Question>
  )
  return { save, question }
}

/** Compare and Print as words where there is room, and a menu with the others; on a phone the menu has them all. `leave` goes to the list after a change: it shows the result and the Undo. */
export function SessionActions(props: { session: Session; leave?: boolean; print?: Action | undefined }): ReactElement {
  const { session, leave = false, print } = props
  const t = useText()
  const { update } = useBook()
  const saveCsv = useShotsCsv()
  const { display } = useSettings()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const more = useRef<HTMLButtonElement>(null)
  // the button that asked is in the sheet of the menu, which is gone then
  const { save, question } = useSave(session, () => more.current?.focus())
  const wide = useWide()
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
  const first: Action[] = [
    {
      label: t('compare.this'),
      icon: icons.compare,
      run: () => void navigate({ to: '/compare', search: { kind: 'sessions', pick: [session.id] } }),
      disabled: session.groups.length === 0,
    },
    ...(print ? [print] : []),
  ]
  const actions: Action[] = [
    ...(wide ? [] : first),
    { label: t('session.saveFile'), icon: icons.save, run: save },
    {
      label: t('file.csv'),
      icon: icons.table,
      run: () => saveCsv?.([session], sessionFileName(session, '.csv')),
      disabled: !saveCsv,
    },
    { label: t('session.duplicate'), icon: icons.duplicate, run: duplicate },
    { label: t('delete'), icon: icons.delete, run: () => setConfirmDelete(true) },
  ]
  const of = { session: sessionLabel(session, display.language) }
  return (
    <>
      <Group gap="xs" wrap="nowrap" role="group" aria-label={t('session.actions', of)}>
        {wide && first.map((a) => <InWords key={a.label} of={a} isQuiet={!leave} />)}
        <ActionMenu ref={more} label={t('session.actions', of)} title={of.session} actions={actions} />
      </Group>
      {question}
      <Confirm
        opened={confirmDelete}
        title={t('session.delete.title')}
        subject={of.session}
        text={t('session.delete.text')}
        action={t('delete')}
        onConfirm={remove}
        onClose={() => {
          setConfirmDelete(false)
          // the question was asked from the sheet, which is gone
          more.current?.focus()
        }}
      />
    </>
  )
}
