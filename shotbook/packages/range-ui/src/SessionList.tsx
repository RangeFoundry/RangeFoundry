import { Box, Flex, Paper, Stack, Text, Title } from '@mantine/core'
import { dayText, monthYearText } from '@rangefoundry/locale-format'
import { newestOf, type Session, shotsFired, shownName, testOf } from '@rangefoundry/session-model'
import {
  type Faces,
  faceOf,
  faceOpen,
  groupStats,
  isFinal,
  type SessionResults,
  smallestOf,
} from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import { memo, type ReactElement, type ReactNode, useMemo } from 'react'
import {
  aboutText,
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

/** A ladder or an ammunition test in a line, and how many loads or groups it has where the line does not say it. */
export interface TestWords {
  name: string
  about: string
  count: string
}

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
  /** What stands in place of the scores of a session that is a ladder or an ammunition test; undefined while it loads. */
  test?: ((session: Session) => TestWords | undefined) | undefined
  /** A heading over the sessions of each month. */
  months?: boolean
  /** The actions of a session, on its card but not in its link: a word and a menu, on a phone the menu alone. */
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

const noResults: SessionResults = { results: [], scored: 0, groups: 0, waiting: 0 }

/** The scores of a session, a line for each: "392 of 400 · 50m Rifle · 401.2 in tenths", one that is not final as small as the rest, with the shots it has: "143 of 400 · 50m Rifle · 15 of 40 shots", or while targets wait to count, with how many the sum is from. */
function Scores({ of, ...p }: CardProps & { of: SessionResults }): ReactElement[] {
  const t = useText()
  return of.results.map((r) => {
    const { disciplineId: id } = r
    const tenths = r.score && scoreTexts(r.score, p.display).tenths
    const name =
      id === undefined ? t('stat.score') : resultName(p.disciplineName?.(id) ?? id, r, of.results, p.faceName)
    const about = [
      name,
      tenths && `${tenths} ${t('score.inTenths')}`,
      soFar(r, t) ?? (r.state !== 'complete' && ofProgramme(r, t)),
    ]
    return (
      <Text key={name} size="sm" style={{ overflowWrap: 'anywhere' }}>
        <Text
          span
          {...(isFinal(r, of) ? { size: 'xl', fw: 700, lh: 1.3 } : { size: 'sm' })}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {unbroken(outOf(r, p.display, t) ?? '–')}
        </Text>
        {unbroken(['', ...about.filter(Boolean)].join(' · '))}
      </Text>
    )
  })
}

/** What `s` holds, and small its smallest group where the scores come first. */
function countLine(
  s: Session,
  p: CardProps,
  t: Translate,
  { results: of, best, test }: { results: SessionResults; best: Smallest | undefined; test?: TestWords | undefined },
): string {
  const { scored, groups, waiting } = of
  const shots = s.groups.reduce((n, g) => n + shotsFired(g), 0)
  const velocities = s.groups.reduce((n, g) => n + (g.velocities?.length ?? 0), 0)
  return [
    disciplineLine(s, p, of),
    of.results.length === 0 && waiting > 0 && t('score.waiting', { n: waiting }),
    scored > 0 &&
      scored + waiting < groups &&
      `${t('stat.score')} ${t('sessions.scoreIn', { n: scored, all: groups })}`,
    test ? s.groups.length > 0 && test.count : t('count.groups', { n: s.groups.length }),
    // of an empty one its name says enough
    (!test || s.groups.length > 0) && t('count.shots', { n: shots }),
    velocities > 0 && t('count.velocities', { n: velocities }),
    of.results.length > 0 && best && `${t('sessions.bestGroup')} ${sizeWords(best, p.display, t)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}

/** The size of the smallest group, an angle where the distances differ. */
export function bestSize({ by, group }: Smallest, display: Display): string {
  const { length = 0, angle = 0 } = group.extremeSpread ?? {}
  const size =
    by === 'angle' ? shown('correction', display, angle) : shown('length', forSizes(display, group.measured), length)
  return aboutText(size, group.estimated)
}

/** That size in a line, of a few shots with their number. */
const sizeWords = (best: Smallest, display: Display, t: Translate) =>
  [bestSize(best, display), best.group.smallSample && `(${t('count.shots', { n: best.group.shotCount })})`]
    .filter(Boolean)
    .join(' ')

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
  of: {
    results: SessionResults
    best: Smallest | undefined
    test: TestWords | undefined
    open: boolean
    failed: Session['groups']
  },
) {
  return [
    setupLine(s, p),
    countLine(s, p, t, of),
    of.results.results.some((r) => r.cartridgeOpen) && t('score.cartridgeOpen'),
    of.open && t('stat.faceOpen'),
    of.failed.length > 0 &&
      `${of.failed.map((g) => g.name || t('group.unnamed')).join(', ')}${colon(t)}${t('stat.failed')}`,
  ].flatMap((line) => (line ? unbroken(line) : []))
}

/** The words of a ladder or an ammunition test, or its room until they are there. */
function Test({ session, test }: Pick<CardProps, 'test'> & { session: Session }): ReactElement | null {
  if (!testOf(session)) return null
  const { name = '\u00a0', about } = test?.(session) ?? {}
  return (
    <Text size="sm" style={{ overflowWrap: 'anywhere' }}>
      <Text span size="xl" fw={700} lh={1.3}>
        {name}
      </Text>
      {about && unbroken(` · ${about}`)}
    </Text>
  )
}

/** What the card of `s` says of its results; of a ladder or a test no group stands out. */
function resultsFor(s: Session, props: CardProps) {
  const { best: smallest, failed } = sizesOf(s, props.faces)
  if (testOf(s)) return { results: undefined, best: undefined, failed, open: false, test: props.test?.(s) }
  const results = props.results?.(s)
  const best = results === null ? undefined : smallest
  return {
    results,
    best,
    failed,
    open: best !== undefined && s.groups.some((g) => faceOpen(g, props)),
    test: undefined,
  }
}

/** One session: a link over the whole card. */
function SessionCard({ session: s, ...props }: CardProps & { session: Session }) {
  const t = useText()
  const { display } = props
  const { results, best, ...rest } = resultsFor(s, props)
  const name = shownName(s)
  const day = dayText(s.date, display.language)
  const [note] = s.notes?.trim().split('\n') ?? []
  const of = results ?? noResults
  const lines = cardLines(s, props, t, { results: of, best, ...rest })
  return (
    <Paper
      withBorder
      radius="md"
      component="a"
      className="session-card"
      href={props.href(s)}
      py="sm"
      pl="sm"
      // room for the actions, which lie on the card: a menu, and from sm a word beside it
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
        {best !== undefined && of.results.length === 0 && <BestGroup best={best} display={display} />}
      </Flex>
      <Scores {...props} of={of} />
      <Test session={s} test={props.test} />
      {/* its room, so that the cards below stay where they are */}
      {results === null && (
        <Text size="xl" lh={1.3}>
          {'\u00a0'}
        </Text>
      )}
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
