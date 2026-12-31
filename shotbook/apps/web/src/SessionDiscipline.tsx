/** The discipline of a session: its field, or up to three to take with one tap. */
import { Box, Button, Group, Text } from '@mantine/core'
import type { Discipline } from '@rangefoundry/range-catalog'
import { type CatalogPickerProps, colon, unbroken, useText } from '@rangefoundry/range-ui'
import { disciplineOf, disciplinesIn, type Session, withSession } from '@rangefoundry/session-model'
import type { ReactElement } from 'react'
import { flushSync } from 'react-dom'
import { useBook } from './book.tsx'
import { focusTitle } from './focus-title.ts'
import { useBullets } from './OpenValues.tsx'
import { type Programme, withoutDistance } from './programmes.ts'
import {
  DisciplinePicker,
  SessionOffer,
  type SetupBarProps,
  useDisciplinePick,
  useStarredDisciplines,
} from './SetupBar.tsx'
import { useSaidByTargets } from './session-discipline.ts'
import { useNotSet } from './setup-marks.tsx'
import type { Suggested } from './suggestions.ts'
import { wrapping } from './ui.tsx'
import type { Change } from './undo.tsx'

/** The number and the name without the distance, which all of them share: "1.10 Luftgewehr, 40 Schuss". */
const shortName = (d: Discipline): string => `${d.number} ${withoutDistance(d.name, d)}`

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

/** Up to three disciplines to take with one tap, and Other, or Choose where none is offered, which opens the picker with those of `top` first; a programme with several classes opens it with these. */
export function DisciplineButtons(props: {
  session: Session
  title: string
  /** The title is for screen readers only. */
  untitled?: boolean
  offered: readonly (Pick<Programme, 'name' | 'ids'> & { full?: string | undefined })[]
  top: CatalogPickerProps['top']
  /** What stands below. */
  mark?: string | undefined
  /** The picker offers the ladder and the test too. */
  change?: Change<Session> | undefined
  onPick: (id: string | undefined) => void
}): ReactElement {
  const { session, title, offered, top, mark, change, onPick } = props
  const t = useText()
  const picker = { place: { session }, value: undefined, onChange: (id?: string) => thenTitle(() => onPick(id)) }
  return (
    <Group component="section" className="discipline-buttons on-screen" gap={6} aria-label={title}>
      {!props.untitled && (
        <Text size="sm" c="dimmed">
          {`${title}${colon(t)}`.trimEnd()}
        </Text>
      )}
      {offered.map(({ name, ids, full }) => {
        if (ids.length > 1) {
          const text = t('discipline.classes', { name, n: ids.length })
          return <DisciplinePicker key={ids[0]} {...picker} action={unbroken(text)} top={{ title: text, ids }} />
        }
        return (
          <Button
            key={ids[0]}
            {...wrapping}
            variant="default"
            aria-label={full}
            onClick={() => thenTitle(() => onPick(ids[0]))}
          >
            {unbroken(name)}
          </Button>
        )
      })}
      <DisciplinePicker
        {...picker}
        action={t(offered.length > 0 ? 'discipline.other' : 'choose')}
        top={top}
        change={change}
      />
      {mark && (
        <Text size="xs" w="100%">
          {mark}
        </Text>
      )}
    </Group>
  )
}

/** Where the discipline of a session stood for several: the `exact` ones to take in its place. */
export function ExactDiscipline(props: { session: Session; exact: readonly Discipline[] }): ReactElement | null {
  const { session, exact } = props
  const t = useText()
  const { update } = useBook()
  const change: Change<Session> = (edit, kind) => update((f) => withSession(f, session.id, edit), kind?.done)
  const { offer, endOffer, pick } = useDisciplinePick({ session, change })
  if (exact.length === 0 && !offer) return null
  const title = t('discipline.exact')
  const offered = exact.slice(0, 3)
  const texts = textsOf(offered)
  return (
    <Box className="on-screen">
      {exact.length > 0 && (
        <DisciplineButtons
          session={session}
          title={title}
          offered={offered.map(({ id, name }, i) => ({
            name: texts[i]?.text ?? name,
            full: texts[i]?.full,
            ids: [id],
          }))}
          top={{ title, ids: exact.map((d) => d.id) }}
          onPick={pick}
        />
      )}
      <SessionOffer offer={offer} change={change} onEnd={() => thenTitle(endOffer)} />
    </Box>
  )
}

/** The discipline of a session in one row, for all its groups; `noTests` where it can only be one with rings, `asButtons` where up to three that go with its targets stand there to tap. */
export function SessionDiscipline(
  props: Pick<SetupBarProps, 'session' | 'change' | 'opened' | keyof Suggested> & {
    noTests?: boolean
    asButtons?: boolean
  },
): ReactElement {
  const { session, suggested, from, change } = props
  const t = useText()
  const notSet = useNotSet()
  const { offer, endOffer, pick } = useDisciplinePick(props)
  const stars = useStarredDisciplines().favourites
  const differs = disciplinesIn(session).length > 1
  const mark = differs ? undefined : from.disciplineId && notSet(from.disciplineId)
  // an earlier session says nothing where the targets do
  const { buttons, ...byTargets } = useSaidByTargets(session, { bullets: useBullets(session), stars }) ?? {}
  const tests = props.noTests ? undefined : change
  return (
    <>
      {props.asButtons && buttons ? (
        <Box style={{ gridColumn: '1 / -1' }}>
          <DisciplineButtons
            session={session}
            title={t('setup.discipline')}
            untitled
            offered={buttons}
            top={byTargets.top}
            mark={typeof byTargets.mark === 'string' ? byTargets.mark : undefined}
            change={tests}
            onPick={pick}
          />
        </Box>
      ) : (
        <DisciplinePicker
          place={{ session }}
          value={disciplineOf(session)}
          suggestion={differs ? undefined : suggested.disciplineId}
          mark={mark}
          empty={differs ? t('session.disciplines') : undefined}
          clears={disciplinesIn(session).length > 0}
          onChange={pick}
          change={tests}
          {...byTargets}
        />
      )}
      <SessionOffer offer={offer} change={change} opened={props.opened} onEnd={endOffer} />
    </>
  )
}
