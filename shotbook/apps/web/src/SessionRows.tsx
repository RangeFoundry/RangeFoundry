import { Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { RecordRows, useMoreRows, useText } from '@rangefoundry/range-ui'
import { type Session, shownName } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { useSettings } from './settings.tsx'
import { AnchorLink } from './ui.tsx'

/** The sessions with something of the user's own, on its page: `none` without any, else each with its `shots`; only those with some are counted. */
export function SessionRows(props: {
  sessions: readonly Session[]
  none: string
  shots: (session: Session) => number
}): ReactElement {
  const { sessions, none, shots } = props
  const t = useText()
  const { display } = useSettings()
  const [shown, end] = useMoreRows(sessions.length)
  return (
    <>
      <Title order={2} size="h4" mt="lg" mb="xs">
        {t('nav.sessions')} ({formatNumber(sessions.filter((s) => shots(s) > 0).length, 0, display.language)})
      </Title>
      {sessions.length === 0 && <Text>{none}</Text>}
      <RecordRows
        label={t('nav.sessions')}
        rows={sessions.slice(0, shown).map((s) => {
          const [day, name] = [dayText(s.date, display.language), shownName(s)]
          return {
            id: s.id,
            name: (
              <AnchorLink to="/sessions/$sessionId" params={{ sessionId: s.id }}>
                {name ?? day}
              </AnchorLink>
            ),
            facts: [name && day, s.place, t('count.shots', { n: shots(s) })].filter(Boolean).join(' · '),
          }
        })}
      />
      {end}
    </>
  )
}
