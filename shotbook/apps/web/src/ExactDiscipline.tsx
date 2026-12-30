/** Where the discipline of a session stood for several: the exact ones to take in its place, with one tap. */
import { Button, Group, Text } from '@mantine/core'
import { colon, unbrokenName, useText } from '@rangefoundry/range-ui'
import { type Session, withDiscipline, withSession } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { useBook } from './book.tsx'
import { useFitCatalog } from './catalog.ts'
import { focusTitle } from './focus-title.ts'
import { DisciplinePicker } from './SetupBar.tsx'
import { moreExactly } from './session-discipline.ts'
import { wrapping } from './ui.tsx'

export function ExactDiscipline({ session }: { session: Session }): ReactElement | null {
  const t = useText()
  const { update } = useBook()
  const catalog = useFitCatalog()
  const exact = catalog ? moreExactly(session, catalog) : []
  if (exact.length === 0) return null
  const title = t('discipline.exact')
  // shortcut: does not offer the distance of one picked from the whole list, use the offer of SessionDiscipline once that is asked for
  const pick = (id: string | undefined) => {
    flushSync(() =>
      update((f) => withSession(f, session.id, (s) => withDiscipline(s, id)), {
        text: t('session.disciplineChanged'),
        action: t('undo.discipline'),
        focus: focusTitle,
      }),
    )
    // what was tapped goes with the offer
    focusTitle()
  }
  return (
    <Group component="section" gap={6} aria-label={title}>
      <Text size="sm" c="dimmed">
        {`${title}${colon(t)}`.trimEnd()}
      </Text>
      {exact.slice(0, 3).map((d) => (
        <Button key={d.id} {...wrapping} size="sm" px="sm" mih={44} variant="default" onClick={() => pick(d.id)}>
          {unbrokenName(`${d.number} ${d.name}`)}
        </Button>
      ))}
      <DisciplinePicker
        place={{ session }}
        value={undefined}
        action={t('discipline.other')}
        top={{ title, ids: exact.map((d) => d.id) }}
        onChange={pick}
      />
    </Group>
  )
}
