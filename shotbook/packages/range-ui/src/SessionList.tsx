import { Box, Flex, Paper, Stack, Text, Title } from '@mantine/core'
import { dayText, monthYearText } from '@rangefoundry/locale-format'
import { newestOf, type Session, shotsFired, shownName } from '@rangefoundry/session-model'
import { type Faces, faceOf, faceOpen, groupStats, type SessionResults, smallestOf } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { memo, type ReactElement, type ReactNode, useMemo } from 'react'
import {
  colon,
  type Display,
  forSizes,
  ofProgramme,
  outOf,
  resultName,
  scoreTexts,
  shown,
  soFar,
  unbroken,
} from './format.ts'
import { useText } from './text.ts'

export interface SessionListProps {
  sessions: readonly Session[]
  /** Those of `sessions` that a search found; the others are hidden, not taken away, as hundreds of cards take long to draw. All when left out. */
  found?: readonly Session[]
  display: Display
  /** The link of a session, such as "#/sessions/abc". */
  href: (session: Session) => string
  /** The cartridge name of an id, once the catalogue is loaded. */
  cartridgeName?: (id: string) => string | undefined
  /** The discipline name of an id, once the catalogue is loaded. */
  disciplineName?: (id: string) => string | undefined
  /** The name of a target face, once the catalogue is loaded. */
  faceName?: (id: string) => string | undefined
  /** The ring scores of a session by discipline. `null` while they are not known yet, as its faces load: then its smallest group is not shown either. */
  results?: (session: Session) => SessionResults | null | undefined
  /** The faces of the groups, once they are loaded: on a sheet of several bulls a shot counts from its own. */
  faces?: Faces | undefined
  /** A heading over the sessions of each month. */
  months?: boolean
  /** The actions of a session, on its card but not in its link: up to five 44 px buttons, one on a phone. */
  actions?: (session: Session) => ReactNode
}

/** `session` in one line, such as in a question: its name or its place, after its date. */
export const sessionLabel = (session: Session, language: string): string =>
  [dayText(session.date, language), shownName(session) ?? session.place].filter(Boolean).join(', ')

type Smallest = NonNullable<ReturnType<typeof smallestOf>>

/** The smallest of the groups of `session` that can be compared, undefined while no group has 2 shots; and the groups that cannot be worked out. */
export function sizesOf(
  session: Session,
  faces: Faces | undefined,
): { best: Smallest | undefined; failed: Session['groups'] } {
  const stats = session.groups.map((g) => groupStats(g, undefined, faceOf(g, faces)))
  return { best: smallestOf(stats), failed: session.groups.filter((_, i) => stats[i]?.failed) }
}

type CardProps = Omit<SessionListProps, 'sessions' | 'found' | 'months'>

/** The text of each of `values` that is there, once. */
const each = <T,>(values: (T | undefined)[], text: (value: T) => string) =>
  [...new Set(values.flatMap((v) => (v === undefined ? [] : [text(v)])))].join(', ')

/** Where and with what the groups of `s` were shot, in one line: place, cartridges and distances. */
const setupLine = (s: Session, p: Pick<SessionListProps, 'display' | 'cartridgeName'>): string =>
  [
    s.place,
    each(
      s.groups.map((g) => g.cartridgeId),
      (id) => p.cartridgeName?.(id) ?? id,
    ),
    each(
      s.groups.map((g) => g.distance),
      (m) => shown('range', p.display, m),
    ),
  ]
    .filter(Boolean)
    .join(' · ')

/** The disciplines of `s` that have no score. */
const disciplineLine = (s: Session, p: CardProps, { results }: SessionResults): string =>
  each(
    s.groups.map((g) => (results.some((r) => r.disciplineId === g.disciplineId) ? undefined : g.disciplineId)),
    (id) => p.disciplineName?.(id) ?? id,
  )

/** "50m Rifle: 143 of 400 (150.2 in tenths) · 15 of 40 shots" for each discipline, "Score 26 of 30" without one. */
const scoreLines = (p: CardProps, t: Translate, { results }: SessionResults): string[] =>
  results.map((r) => {
    const { disciplineId: id } = r
    const tenths = r.score && scoreTexts(r.score, p.display).tenths
    const name =
      id === undefined
        ? `${t('stat.score')} `
        : `${resultName(p.disciplineName?.(id) ?? id, r, results, p.faceName)}${colon(t)}`
    const total = [outOf(r, p.display, t), tenths && `(${tenths} ${t('score.inTenths')})`].filter(Boolean).join(' ')
    return [`${name}${total}`, soFar(r, t) ?? (r.state !== 'complete' && ofProgramme(r, t))].filter(Boolean).join(' · ')
  })

const noResults: SessionResults = { results: [], scored: 0, groups: 0, waiting: 0 }

/** What `s` was shot for, its scores and what it holds: a line for each score but the last, which goes with the rest. */
function resultLines(s: Session, p: CardProps, t: Translate, of: SessionResults): string[] {
  const { scored, groups, waiting } = of
  const scores = scoreLines(p, t, of)
  const shots = s.groups.reduce((n, g) => n + shotsFired(g), 0)
  const velocities = s.groups.reduce((n, g) => n + (g.velocities?.length ?? 0), 0)
  const last = [
    disciplineLine(s, p, of),
    scores.at(-1),
    scores.length === 0 && waiting > 0 && t('score.waiting', { n: waiting }),
    scored > 0 && scored + waiting < groups && t('sessions.scoreIn', { n: scored, all: groups }),
    t('count.groups', { n: s.groups.length }),
    t('count.shots', { n: shots }),
    velocities > 0 && t('count.velocities', { n: velocities }),
  ]
  return [...scores.slice(0, -1), last.filter(Boolean).join(' · ')]
}

/** The size of the smallest group, an angle where the distances differ. */
export function bestSize({ by, group }: Smallest, display: Display): string {
  const { length = 0, angle = 0 } = group.extremeSpread ?? {}
  return by === 'angle'
    ? shown('correction', display, angle)
    : shown('length', forSizes(display, group.measured), length)
}

/** That size, of a few shots only with their number. */
function BestGroup({ best, display }: { best: Smallest; display: Display }) {
  const t = useText()
  const { group } = best
  return (
    // its label breaks before the size leaves the side of the title, which keeps 6rem and the gap
    <Box flex="none" maw="max(5.5rem, 100% - 7rem)" ta="right">
      <Text fw={700} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {bestSize(best, display)}
      </Text>
      <Text size="xs" c="dimmed">
        {t('sessions.bestGroup')}
        {group.smallSample && (
          // on a line of its own: the date keeps its room
          <>
            {' '}
            <span style={{ display: 'block', whiteSpace: 'nowrap' }}>({t('count.shots', { n: group.shotCount })})</span>
          </>
        )}
      </Text>
    </Box>
  )
}

/** The small lines of a card; `open`: any group may be the smallest once its face is another. */
function cardLines(
  s: Session,
  p: CardProps,
  t: Translate,
  of: { results: SessionResults; open: boolean; failed: Session['groups'] },
) {
  return [
    setupLine(s, p),
    ...resultLines(s, p, t, of.results),
    of.results.results.some((r) => r.cartridgeOpen) && t('score.cartridgeOpen'),
    of.open && t('stat.faceOpen'),
    of.failed.length > 0 &&
      `${of.failed.map((g) => g.name || t('group.unnamed')).join(', ')}${colon(t)}${t('stat.failed')}`,
  ].flatMap((line) => (line ? unbroken(line) : []))
}

/** One session: a link over the whole card. */
function SessionCard({ session: s, ...props }: CardProps & { session: Session }) {
  const t = useText()
  const { display } = props
  const { best: smallest, failed } = sizesOf(s, props.faces)
  const results = props.results?.(s)
  const best = results === null ? undefined : smallest
  const open = best !== undefined && s.groups.some((g) => faceOpen(g, props))
  const name = shownName(s)
  const day = dayText(s.date, display.language)
  const [note] = s.notes?.trim().split('\n') ?? []
  const lines = cardLines(s, props, t, { results: results ?? noResults, open, failed })
  return (
    <Paper
      withBorder
      radius="md"
      component="a"
      className="session-card"
      href={props.href(s)}
      py="sm"
      pl="sm"
      // room for the actions, which lie on the card: one 44 px button on a phone, five from sm
      pr={props.actions ? { base: 56, sm: 236 } : 'sm'}
      display="block"
      mih={56}
      td="none"
      c="inherit"
    >
      <Flex justify="space-between" columnGap="sm" wrap="wrap">
        <Box flex="1 1 6rem" miw={0}>
          <Text fw={700} truncate={name !== undefined}>
            {name ?? day}
          </Text>
          {name && <Text size="sm">{day}</Text>}
        </Box>
        {best !== undefined && <BestGroup best={best} display={display} />}
      </Flex>
      {lines.map((line) => (
        <Text key={line} size="sm" c="dimmed" style={{ overflowWrap: 'anywhere' }}>
          {line}
        </Text>
      ))}
      {note && (
        <Text size="sm" fs="italic" truncate>
          {note}
        </Text>
      )}
    </Paper>
  )
}

/** A card and its actions, drawn anew only when one of its props is another. */
const SessionRow = memo(function SessionRow({ session: s, ...card }: CardProps & { session: Session }) {
  return (
    <>
      <SessionCard session={s} {...card} />
      {card.actions && (
        <Box pos="absolute" top={6} right={6}>
          {card.actions(s)}
        </Box>
      )}
    </>
  )
})

/** Sessions, newest first, each a link with its name or date, place, cartridge, distance, discipline, score, counts, smallest group and the first line of its note. */
export function SessionList({ sessions, found = sessions, months = false, ...card }: SessionListProps): ReactElement {
  const t = useText()
  const { language } = card.display
  const parts = useMemo(() => {
    const sorted = newestOf(sessions)
    return months ? [...Map.groupBy(sorted, (s) => monthYearText(s.date, language))] : [['', sorted] as const]
  }, [sessions, months, language])
  const shows = new Set(found)
  if (sessions.length === 0) return <Text c="dimmed">{t('sessions.none')}</Text>
  return (
    <Stack gap="md">
      {parts.map(([month, of]) => (
        <div key={month} hidden={!of.some((s) => shows.has(s))}>
          {month && (
            <Title order={2} size="sm" c="dimmed" mb={4}>
              {month}
            </Title>
          )}
          <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
            {of.map((s) => (
              <li key={s.id} hidden={!shows.has(s)} style={{ position: 'relative' }}>
                <SessionRow session={s} {...card} />
              </li>
            ))}
          </Stack>
        </div>
      ))}
    </Stack>
  )
}
