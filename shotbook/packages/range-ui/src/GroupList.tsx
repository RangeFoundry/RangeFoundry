import { Anchor, Box, Paper, Group as Row, Stack, Table, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import { countedShots, faceOpen, type GroupStats, type Score, type Size } from '@rangefoundry/session-stats'
import type { ReactElement } from 'react'
import { fixedColumn } from './fixed-column.ts'
import { aboutText, colon, type Display, forSizes, scoreTexts, shown, shownTo } from './format.ts'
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
  /** Whether that score is from the hole of an event while nobody has said the cartridge. */
  cartridgeOpen: (group: Group) => boolean
  /** Whether a group has no score yet, as what it is shot with is not confirmed. */
  waits: (group: Group) => boolean
  /** Whether a group is on a face that its discipline is not shot on. */
  offFace: (group: Group) => boolean
  /** The faces of the groups, once they are loaded. */
  faces?: readonly TargetFace[] | undefined
}

/** The score of a group: tenths of shots with an `estimated` place are about so. */
const totalText = (total: Score, d: Display, estimated: number | undefined) =>
  aboutText(scoreTexts(total, d).counted, total.countsTenths && estimated)

/** At the right of a card: the score of a group large, less so while its cartridge is not confirmed; the size of one without a score. */
function First(props: {
  total: Score | undefined
  estimated: number | undefined
  isOpen: boolean
  size?: string
  d: Display
}) {
  const { total, estimated, isOpen, size, d } = props
  const t = useText()
  const value = total ? totalText(total, d, estimated) : size
  if (value === undefined) return null
  return (
    <Box flex="none" ta="right">
      <Text
        fw={isOpen ? 400 : 700}
        size={total && !isOpen ? 'xl' : 'md'}
        lh={1.3}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {value}
      </Text>
      <Text size="xs" c="dimmed" lh={1.3}>
        {t(total ? 'stat.score' : 'stat.extremeSpread')}
      </Text>
    </Box>
  )
}

/** The groups as cards for a phone: each a link with its shots, its velocity, what it was shot with, and large its score, else its size. */
function Cards(props: GroupListProps): ReactElement {
  const { session, stats, display: d, href, setupText, score, waits, faces } = props
  const t = useText()
  return (
    <Box component="section" aria-label={t('session.groups')}>
      <Stack gap="xs" component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
        {session.groups.map((g, i) => {
          const { shotCount = 0, missCount = 0, extremeSpread, measured, estimated, velocity } = stats[i] ?? {}
          const fired = countedShots({ shotCount, missCount })
          const total = score(g)
          const size = extremeSpread && shown('length', forSizes(d, measured), extremeSpread.length)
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
                        waits(g) && `${t('stat.score')} ${t('score.open')}`,
                        count,
                        total && size && `${t('stat.extremeSpread')} ${size}`,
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
                  <First {...{ total, estimated, d }} {...(size && { size })} isOpen={props.cartridgeOpen(g)} />
                </Row>
              </Paper>
            </li>
          )
        })}
      </Stack>
    </Box>
  )
}

const sizeText = (size: Size | undefined, d: Display, estimated?: number) =>
  size ? aboutText(shown('length', d, size.length), estimated) : '–'

interface ScoreCellProps {
  total: Score | undefined
  estimated: number | undefined
  isOpen: boolean
  waits: boolean
  d: Display
}

/** The score of a group in the table, bold once its cartridge is confirmed, or that it is still open. */
function ScoreCell({ total, estimated, isOpen, waits, d }: ScoreCellProps) {
  const t = useText()
  return (
    <Table.Td style={whole} fw={total && !isOpen ? 700 : undefined}>
      {(total && totalText(total, d, estimated)) ?? (waits ? t('score.open') : '–')}
    </Table.Td>
  )
}

/** One row per group, the strings table: shots, sizes and velocities. */
function Strings(props: GroupListProps): ReactElement {
  const { session, stats, display: d, href, setupText, score, waits } = props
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
                  <ScoreCell
                    {...{ total, d }}
                    estimated={st?.estimated}
                    isOpen={props.cartridgeOpen(g)}
                    waits={waits(g)}
                  />
                )}
                <Table.Td style={whole}>{sizeText(st?.extremeSpread, sizes)}</Table.Td>
                <Table.Td style={whole}>{sizeText(st?.meanRadius, sizes, st?.estimated)}</Table.Td>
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
