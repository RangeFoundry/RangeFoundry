import { Text } from '@mantine/core'
import { dayText } from '@rangefoundry/locale-format'
import { outOf, RecordRows, stateText, unbroken, useText } from '@rangefoundry/range-ui'
import { type Group, shotsFired, shownName } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import type { OwnSession } from './OwnStats.tsx'
import type { Row } from './RecordStats.tsx'
import { isDone } from './Results.tsx'
import { useSettings } from './settings.tsx'
import { Part, useFirst } from './UsedWith.tsx'
import { AnchorLink } from './ui.tsx'

/** The sessions of the page of a record, each with its result where one in `rows` is all that the page has of it, else with its shots. */
export function SessionRows(props: {
  sessions: readonly OwnSession[]
  rows: readonly Row[]
  /** Those of the page: on that of a face a row may have results with others. */
  groups: ReadonlySet<Group>
}): ReactElement {
  const { sessions, rows, groups } = props
  const t = useText()
  const { display } = useSettings()
  const [shown, button] = useFirst(sessions)
  const resultOf = ({ session, shots }: OwnSession) => {
    const fits = rows
      .flatMap((row) => row.shots)
      .filter(
        ({ session: of, result }) =>
          of === session &&
          result?.groups.every((g) => groups.has(g)) &&
          result.groups.reduce((n, g) => n + shotsFired(g), 0) === shots,
      )
    // that of a stage only where it is no result of its own
    return (fits.find((s) => s.result?.stageOf === undefined) ?? fits[0])?.result
  }
  const title = t('nav.sessions')
  return (
    <Part title={title}>
      <RecordRows
        label={title}
        rows={shown.map((own) => {
          const { session, shots } = own
          const [day, name] = [dayText(session.date, display.language), shownName(session)]
          const result = resultOf(own)
          const isSet = result !== undefined && isDone(result)
          return {
            id: session.id,
            name: (
              <AnchorLink to="/sessions/$sessionId" params={{ sessionId: session.id }}>
                {name ?? day}
              </AnchorLink>
            ),
            facts: [name && day, session.place].filter(Boolean).join(' · '),
            value: (
              <>
                <Text {...(isSet ? { fw: 700 } : { c: 'dimmed' })}>
                  {unbroken((result && outOf(result, display, t)) ?? t('count.shots', { n: shots }))}
                </Text>
                {result && !isSet && (
                  <Text size="sm" c="dimmed">
                    {[stateText(result, t), result.cartridgeOpen && t('score.cartridgeOpen')]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                )}
              </>
            ),
          }
        })}
      />
      {button}
    </Part>
  )
}
