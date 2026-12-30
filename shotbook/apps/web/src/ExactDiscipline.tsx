/** Where the discipline of a session stood for several: the exact ones to take in its place, with one tap. */
import { Box, Button, Group, Text } from '@mantine/core'
import type { Discipline } from '@rangefoundry/range-catalog'
import { colon, unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, withSession } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { useBook } from './book.tsx'
import { useFitCatalog } from './catalog.ts'
import { focusTitle } from './focus-title.ts'
import { DisciplinePicker, SessionOffer, useDisciplinePick } from './SetupBar.tsx'
import { moreExactly } from './session-discipline.ts'
import { wrapping } from './ui.tsx'
import type { Change } from './undo.tsx'

/** The number and the name without the distance, which all of them share: "1.10 Luftgewehr, 40 Schuss". */
const shortName = ({ number, name, distance }: Discipline): string =>
  `${number} ${name
    .replace(`${distance.value / 1000} m`, '')
    .replace('  ', ' ')
    .replace(' ,', ',')
    .trim()}`

/** What each button says: only the programme where that alone tells them apart. */
function textsOf(offered: readonly Discipline[]): { full: string; text: string }[] {
  const names = offered.map(shortName)
  const [first = '', ...others] = names.map((n) => n.split(', ')[0])
  const isAlike = others.length > 0 && others.every((n) => n === first)
  return names.map((full) => ({ full, text: isAlike ? full.slice(first.length + 2) : full }))
}

/** Runs what takes the tapped button away. */
function thenTitle(run: () => void): void {
  flushSync(run)
  focusTitle()
}

export function ExactDiscipline({ session }: { session: Session }): ReactElement | null {
  const t = useText()
  const { update } = useBook()
  const catalog = useFitCatalog()
  const change: Change<Session> = (edit, kind) => update((f) => withSession(f, session.id, edit), kind?.done)
  const { offer, endOffer, pick } = useDisciplinePick({ session, change })
  const exact = catalog ? moreExactly(session, catalog) : []
  if (exact.length === 0 && !offer) return null
  const title = t('discipline.exact')
  const offered = exact.slice(0, 3)
  const texts = textsOf(offered)
  return (
    <Box className="on-screen">
      {exact.length > 0 && (
        <Group component="section" className="exact-discipline" gap={6} aria-label={title}>
          <Text size="sm" c="dimmed">
            {`${title}${colon(t)}`.trimEnd()}
          </Text>
          {offered.map(({ id }, i) => (
            <Button
              key={id}
              {...wrapping}
              variant="default"
              aria-label={texts[i]?.full}
              onClick={() => thenTitle(() => pick(id))}
            >
              {unbroken(texts[i]?.text ?? '')}
            </Button>
          ))}
          <DisciplinePicker
            place={{ session }}
            value={undefined}
            action={t('discipline.other')}
            top={{ title, ids: exact.map((d) => d.id) }}
            onChange={(id) => thenTitle(() => pick(id))}
          />
        </Group>
      )}
      <SessionOffer offer={offer} change={change} onEnd={() => thenTitle(endOffer)} />
    </Box>
  )
}
