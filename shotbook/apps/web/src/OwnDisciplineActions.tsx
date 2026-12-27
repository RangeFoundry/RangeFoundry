/** Below the record of a discipline of the user's own: where it is kept, the buttons to change it, and its sessions. */
import { Button, Group, Text } from '@mantine/core'
import type { Discipline } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { newestFirst, sessionsIn, shotsFired, withoutOwnDiscipline } from '@rangefoundry/session-model'
import { addEnglish, enDiscipline, enWeapon } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { SessionRows } from './SessionRows.tsx'
import { useShareEntry } from './ShareEntry.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { ButtonLink, Confirm } from './ui.tsx'

addEnglish(enDiscipline)
addEnglish(enWeapon)

export function OwnDisciplineActions({ discipline }: { discipline: Discipline }): ReactElement {
  const { id, name } = discipline
  const t = useText()
  const book = useBook()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const share = useShareEntry('disciplines', discipline)
  const button = { className: 'words-wrap', variant: 'default' } as const
  return (
    <>
      <Text mb="md">{t('discipline.kept')}</Text>
      <Group gap="xs">
        {share.button}
        <ButtonLink {...button} to="/library/design" search={{ edit: id }}>
          {t('discipline.edit')}
        </ButtonLink>
        <ButtonLink {...button} to="/library/design" search={{ from: id }}>
          {t('discipline.template')}
        </ButtonLink>
        <Button {...button} color="red" onClick={() => setDeleting(true)}>
          {t('delete')}
        </Button>
      </Group>
      {share.said}
      <SessionRows
        sessions={sessionsIn({ sessions: newestFirst(book.file) }, id)}
        none={t('weapon.noSessions')}
        shots={(s) => s.groups.filter((g) => g.disciplineId === id).reduce((n, g) => n + shotsFired(g), 0)}
      />
      <Confirm
        opened={deleting}
        title={t('discipline.delete.title')}
        subject={name}
        text={t('discipline.delete.text')}
        action={t('delete')}
        onConfirm={() => {
          const done = { text: t('discipline.deleted'), action: t('undo.delete'), focus: focusTitle }
          book.update((f) => withoutOwnDiscipline(f, id), done)
          void navigate({ to: '/library', search: { kind: 'disciplines' }, replace: true })
        }}
        onClose={() => setDeleting(false)}
      />
      <UndoNotice undo={book} />
    </>
  )
}
