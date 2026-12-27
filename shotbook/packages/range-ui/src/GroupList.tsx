import { Anchor, Box, Paper, Group as Row, Stack, Table, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { countedShots, faceOpen, type GroupStats, type Score, type Size } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { fixedColumn } from './fixed-column.ts'
import { colon, type Display, forSizes, scoreTexts, shown, shownTo } from './format.ts'
import { TargetThumb } from './TargetView.tsx'
import { useText } from './text.ts'

/** Keeps a value and its unit in one line, also beside a long setup. */
const whole = { whiteSpace: 'nowrap' } as const

export interface GroupListProps {
  session: Session
  /** The statistics of each group of `session`, in its order. */
  stats: readonly GroupStats[]
  display: Display
  /** The link of a group, such as "#/sessions/abc/groups/def". */
  href: (id: string) => string
  /** What a group is shot with, as far as it is set. */
  setupText: (group: Group) => string
  /** The ring score of a group, when it has one. */
  score: (group: Group) => Score | undefined
  /** Whether a group has no score yet, as what it is shot with is not confirmed. */
  waits: (group: Group) => boolean
  /** Whether a group is on a face that its discipline is not shot on. */
  offFace: (group: Group) => boolean
  /** The faces of the groups, once they are loaded. */
  faces?: readonly TargetFace[] | undefined
}

/** The groups as cards for a phone: each a link with its shots, its velocity, what it was shot with and its size. */
function Cards({ session, stats, display: d, href, setupText, score, waits, faces }: GroupListProps): ReactElement {
  const t = useText()
  return (
    <Box component="section" aria-label={t('session.groups')}>
      <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
        {session.groups.map((g, i) => {
          const { shotCount = 0, missCount = 0, extremeSpread, measured, velocity } = stats[i] ?? {}
          const fired = countedShots({ shotCount, missCount })
          const total = score(g)
          const count =
            fired === 0 && velocity ? t('count.velocities', { n: velocity.count }) : t('count.shots', { n: fired })
          return (
            <li key={g.id}>
              <Paper
                withBorder
                radius="md"
                component="a"
                className="session-card"
                href={href(g.id)}
                display="block"
                p="xs"
                td="none"
                c="inherit"
              >
                <Row gap="sm">
                  <TargetThumb
                    face={g.faceId === undefined || !faces ? undefined : findById(faces, g.faceId)}
                    shots={g.shots.filter((s) => !s.excluded)}
                  />
                  <Box flex="1 1 6rem" miw={0}>
                    <Text fw={700} lh={1.3} style={{ overflowWrap: 'anywhere' }}>
                      {g.name || t('group.unnamed')}
                    </Text>
                    <Text size="sm" c="dimmed" lh={1.3}>
                      {[
                        total && `${t('stat.score')} ${scoreTexts(total, d).counted}`,
                        waits(g) && `${t('stat.score')} ${t('score.open')}`,
                        count,
                        velocity && shown('velocity', d, velocity.mean),
                      ]
                        .filter(Boolean)
                        // a value stays beside its unit
                        .map((text) => text && text.replaceAll(' ', '\u00a0'))
                        .join(' · ')}
                    </Text>
                    <Text size="sm" c="dimmed" lh={1.3} style={{ overflowWrap: 'anywhere' }}>
                      {setupText(g)}
                    </Text>
                  </Box>
                  {extremeSpread && (
                    <Box flex="none" ta="right">
                      <Text fw={700} lh={1.3} style={{ fontVariantNumeric: 'tabular-nums' }}>
                        {shown('length', forSizes(d, measured), extremeSpread.length)}
                      </Text>
                      <Text size="xs" c="dimmed" lh={1.3}>
                        {t('stat.extremeSpread')}
                      </Text>
                    </Box>
                  )}
                </Row>
              </Paper>
            </li>
          )
        })}
      </Stack>
    </Box>
  )
}

const sizeText = (size: Size | undefined, d: Display) => (size ? shown('length', d, size.length) : '–')

/** One row per group, the strings table: shots, sizes and velocities. */
function Strings({ session, stats, display: d, href, setupText, score, waits }: GroupListProps): ReactElement {
  const t = useText()
  const scores = session.groups.map(score)
  const hasScore = scores.some(Boolean) || session.groups.some(waits)
  return (
    <Table.ScrollContainer
      pos="relative"
      type="native"
      minWidth={520}
      tabIndex={0}
      role="region"
      aria-label={t('session.groups')}
    >
      <Table verticalSpacing={4} style={{ fontVariantNumeric: 'tabular-nums' }}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th scope="col" style={fixedColumn}>
              {t('group.title')}
            </Table.Th>
            <Table.Th scope="col">{t('stat.shots')}</Table.Th>
            {hasScore && <Table.Th scope="col">{t('stat.score')}</Table.Th>}
            <Table.Th scope="col">{t('stat.extremeSpread')}</Table.Th>
            <Table.Th scope="col">{t('stat.meanRadius')}</Table.Th>
            <Table.Th scope="col">{t('stat.velocity')}</Table.Th>
            <Table.Th scope="col">{t('stat.sd')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {session.groups.map((g, i) => {
            const st = stats[i]
            const total = scores[i]
            const sizes = forSizes(d, st?.measured)
            return (
              <Table.Tr key={g.id}>
                <Table.Th scope="row" className="link-line" style={fixedColumn}>
                  <Anchor href={href(g.id)} style={{ overflowWrap: 'anywhere' }}>
                    {g.name || t('group.unnamed')}
                  </Anchor>
                  <Text size="xs" c="dimmed">
                    {setupText(g)}
                  </Text>
                </Table.Th>
                <Table.Td style={whole}>{st ? countedShots(st) : 0}</Table.Td>
                {hasScore && (
                  <Table.Td style={whole}>
                    {(total && scoreTexts(total, d).counted) ?? (waits(g) ? t('score.open') : '–')}
                  </Table.Td>
                )}
                <Table.Td style={whole}>{sizeText(st?.extremeSpread, sizes)}</Table.Td>
                <Table.Td style={whole}>{sizeText(st?.meanRadius, sizes)}</Table.Td>
                <Table.Td style={whole}>{st?.velocity ? shown('velocity', d, st.velocity.mean) : '–'}</Table.Td>
                <Table.Td style={whole}>
                  {st?.velocity?.standardDeviation === undefined
                    ? '–'
                    : shownTo('velocity', d, st.velocity.standardDeviation, 1)}
                </Table.Td>
              </Table.Tr>
            )
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  )
}

/** The groups of a session, each with a link: cards on a phone, a table where the app shows its side rail. */
export function GroupList(props: GroupListProps): ReactElement {
  const t = useText()
  // Mantine's `sm`, the width of the side rail
  const wide = useMediaQuery('(min-width: 48em)', false, { getInitialValueInEffect: false })
  const { groups } = props.session
  if (groups.length === 0) return <Text c="dimmed">{t('session.noGroups')}</Text>
  const namesOf = (of: readonly Group[]) => of.map((g) => g.name || t('group.unnamed')).join(', ')
  const notes = [
    [groups.filter((_, i) => props.stats[i]?.failed), t('stat.failed')],
    [groups.filter((g) => faceOpen(g, props)), t('stat.faceOpen')],
    [groups.filter(props.offFace), t('setup.offFace')],
  ] as const
  return (
    <>
      {wide ? <Strings {...props} /> : <Cards {...props} />}
      {notes.map(
        ([of, says], i) =>
          of.length > 0 && (
            <Text key={says} size="sm" {...(i === 0 && { fw: 700 })}>
              {`${namesOf(of)}${colon(t)}${says}`}
            </Text>
          ),
      )}
    </>
  )
}
