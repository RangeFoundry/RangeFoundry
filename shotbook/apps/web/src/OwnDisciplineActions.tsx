/** Under the name of a discipline of the user's own: where it is kept, and the buttons to change it. */
import { Button, Group, Text } from '@mantine/core'
import type { Discipline } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { withoutOwnDiscipline } from '@rangefoundry/session-model'
import { addEnglish, enDiscipline } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useState } from 'react'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { useShareEntry } from './ShareEntry.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { ButtonLink, Confirm } from './ui.tsx'

addEnglish(enDiscipline)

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
      <Group gap="xs" mb="lg">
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
