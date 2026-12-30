import { Anchor, Box, Group as Row, Stack, Table, Text, Title, VisuallyHidden } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { findById, type TargetFace } from '@rangefoundry/range-catalog'
import type { Group, Session } from '@rangefoundry/session-model'
import {
  countedShots,
  faceOpen,
  type GroupSection,
  type GroupStats,
  type Score,
  type Size,
} from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { fixedColumn } from './fixed-column.ts'
import {
  aboutText,
  colon,
  type Display,
  forSizes,
  onlySighters,
  outOf,
  scoreTexts,
  shown,
  shownTo,
  unbroken,
} from './format.ts'
import { TargetThumb } from './TargetView.tsx'
import { useText } from './text.ts'

/** Keeps a value and its unit in one line, also beside a long setup. */
const whole = { whiteSpace: 'nowrap' } as const

export interface GroupListProps {
  session: Session
  /** Its groups, each once, under their stages. */
  sections: readonly GroupSection[]
  /** The statistics of each group of `session`, in its order. */
  stats: readonly GroupStats[]
  display: Display
  /** The link of a group, such as "#/sessions/abc/groups/def". */
  href: (id: string) => string
  /** The load or the ammunition that tells a group from the others, in place of the name that the app gave it. */
  ownText: (group: Group) => string | undefined
  /** What of its setup is not said above the list. */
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

/** At the right of a row: the score of a group, lighter while its cartridge is not confirmed; the size of one without a score. */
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
    <Box flex="none" ta="right" pos="relative">
      <Text fw={isOpen ? 400 : 700} lh={1.3} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Text>{' '}
      {total ? (
        // the sums above it are of the same kind
        <VisuallyHidden component="span">{t('stat.score')}</VisuallyHidden>
      ) : (
        <Text size="xs" c="dimmed" lh={1.3}>
          {t('stat.extremeSpread')}
        </Text>
      )}
    </Box>
  )
}

/** The heading of a section: its stage and the face, or the face alone; none for groups without a face that stand alone. */
function useHeadOf({ sections, faces = [] }: Pick<GroupListProps, 'sections' | 'faces'>) {
  const t = useText()
  return ({ stage, faceId }: GroupSection): { name: string; face?: string | undefined } | undefined => {
    if (faceId === undefined)
      return sections.length > 1 ? { name: [t('setup.face'), t('setup.notGiven')].join(colon(t)) } : undefined
    // its room, until the faces are loaded
    const face = findById(faces, faceId)?.name ?? '\u00a0'
    const name = stage?.names.join(', ')
    return name ? { name, face } : { name: face }
  }
}

const HeadText = ({ name, face }: { name: string; face?: string | undefined }) => (
  <>
    {name}
    {face && (
      <Text span size="sm" c="dimmed" fw={400}>
        {' '}
        {face}
      </Text>
    )}
  </>
)

const countText = (shots: number, velocities: number | undefined, t: Translate) =>
  shots === 0 && velocities ? t('count.velocities', { n: velocities }) : t('count.shots', { n: shots })

/** What a group is listed as, and its name below that where it is another. */
function titleOf({ ownText }: Pick<GroupListProps, 'ownText'>, g: Group, t: Translate) {
  const [own, name] = [ownText(g), g.name || t('group.unnamed')]
  return own === undefined ? { title: name } : { title: own, below: name }
}

const inOneLine = (texts: readonly (string | false | undefined)[]) =>
  texts
    .filter((text) => typeof text === 'string')
    .map(unbroken)
    .join('\u00a0· ')

/** The groups in rows for a phone, under their stage and its sum: each a link with its shots, its size, its velocity and what it alone was shot with, and at the right its score, else its size. */
function Rows(props: GroupListProps): ReactElement {
  const { session, sections, stats, display: d, href, setupText, score, waits, faces } = props
  const t = useText()
  const headOf = useHeadOf(props)
  const row = (g: Group) => {
    const st = stats[session.groups.indexOf(g)]
    const { estimated, velocity } = st ?? {}
    const fired = st ? countedShots(st) : 0
    const total = score(g)
    const size = st && sizeText(st.extremeSpread, forSizes(d, st.measured), estimated)
    const count = onlySighters(st, t) ?? countText(fired, velocity?.count, t)
    const setup = setupText(g)
    const { title, below } = titleOf(props, g, t)
    return (
      <li key={g.id}>
        <a className="session-card group-row" href={href(g.id)}>
          <TargetThumb
            face={g.faceId === undefined || !faces ? undefined : findById(faces, g.faceId)}
            shots={g.shots.filter((s) => !s.excluded)}
          />
          <Box flex="1 1 6rem" miw={0}>
            <Text fw={700} lh={1.3} style={{ overflowWrap: 'anywhere' }}>
              {title}
            </Text>{' '}
            <Text size="sm" c="dimmed" lh={1.3}>
              {inOneLine([
                below,
                waits(g) && `${t('stat.score')} ${t('score.open')}`,
                count,
                total && size && `${t('stat.extremeSpread')} ${size}`,
                velocity && shown('velocity', d, velocity.mean),
              ])}
            </Text>{' '}
            {setup && (
              <Text size="sm" c="dimmed" lh={1.3} style={{ overflowWrap: 'anywhere' }}>
                {setup}
              </Text>
            )}
          </Box>{' '}
          <First {...{ total, estimated, d }} {...(size && { size })} isOpen={props.cartridgeOpen(g)} />
        </a>
      </li>
    )
  }
  return (
    <Stack component="section" aria-label={t('session.groups')} gap="xs">
      {sections.map((section) => {
        const head = headOf(section)
        const { stage, groups } = section
        return (
          <div key={groups[0]?.id}>
            {head && (
              <Row className="group-section" justify="space-between" gap="sm" wrap="nowrap">
                <Title order={3} size="md" style={{ overflowWrap: 'anywhere' }}>
                  <HeadText {...head} />
                </Title>
                {stage?.score && (
                  <Text fw={700} style={whole}>
                    {outOf({ ...stage, max: undefined }, d, t)}
                  </Text>
                )}
              </Row>
            )}
            <Box component="ul" p={0} m={0} style={{ listStyle: 'none' }}>
              {groups.map(row)}
            </Box>
          </div>
        )
      })}
    </Stack>
  )
}

const sizeText = (size: Size | undefined, d: Display, estimated?: number) =>
  size && aboutText(shown('length', d, size.length), estimated)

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

/** The sizes and velocities that at least one group has. */
const columnsOf = ({ stats, display: d }: GroupListProps, t: Translate) =>
  [
    {
      label: t('stat.extremeSpread'),
      of: (st: GroupStats) => sizeText(st.extremeSpread, forSizes(d, st.measured), st.estimated),
    },
    {
      label: t('stat.meanRadius'),
      of: (st: GroupStats) => sizeText(st.meanRadius, forSizes(d, st.measured), st.estimated),
    },
    { label: t('stat.velocity'), of: ({ velocity: v }: GroupStats) => v && shown('velocity', d, v.mean) },
    {
      label: t('stat.sd'),
      of: ({ velocity: v }: GroupStats) =>
        v?.standardDeviation === undefined ? undefined : shownTo('velocity', d, v.standardDeviation, 1),
    },
  ].filter(({ of }) => stats.some((st) => of(st) !== undefined))

/** One group in the table. */
function StringRow(
  props: GroupListProps & { of: Group; hasScore: boolean; columns: ReturnType<typeof columnsOf> },
): ReactElement {
  const { of: g, hasScore, columns, session, stats, display: d, href, setupText, score, waits, faces } = props
  const t = useText()
  const st = stats[session.groups.indexOf(g)]
  const { title, below } = titleOf(props, g, t)
  const setup = [onlySighters(st, t), setupText(g)].filter(Boolean).join(' · ')
  return (
    <Table.Tr>
      <Table.Th scope="row" className="link-line" style={fixedColumn}>
        <Row gap="xs" wrap="nowrap" className="link-line">
          <TargetThumb
            face={g.faceId === undefined || !faces ? undefined : findById(faces, g.faceId)}
            shots={g.shots.filter((s) => !s.excluded)}
          />
          <Anchor href={href(g.id)} style={{ overflowWrap: 'anywhere', hyphens: 'auto', minWidth: '7rem' }}>
            <span>
              {title}{' '}
              {below && (
                <Text span display="block" size="xs" c="dimmed">
                  {below}
                </Text>
              )}
            </span>
          </Anchor>
        </Row>
        {setup && (
          <Text size="xs" c="dimmed">
            {setup}
          </Text>
        )}
      </Table.Th>
      <Table.Td style={whole}>{st ? countedShots(st) : 0}</Table.Td>
      {hasScore && (
        <ScoreCell total={score(g)} d={d} estimated={st?.estimated} isOpen={props.cartridgeOpen(g)} waits={waits(g)} />
      )}
      {columns.map(({ label, of }) => (
        <Table.Td key={label} style={whole}>
          {(st && of(st)) ?? '–'}
        </Table.Td>
      ))}
    </Table.Tr>
  )
}

/** One row per group under the row of its stage with the sum; a value that no group has gets no column. */
function Strings(props: GroupListProps): ReactElement {
  const { session, sections, display: d, score, waits } = props
  const t = useText()
  const headOf = useHeadOf(props)
  const hasScore = session.groups.some((g) => score(g) !== undefined || waits(g))
  const columns = columnsOf(props, t)
  // beside the rail of a tablet the velocities take the room of "of 200"; Mantine's `md`
  const hasRoom = useMediaQuery('(min-width: 62em)', false, { getInitialValueInEffect: false }) || columns.length < 3
  return (
    <Table.ScrollContainer
      pos="relative"
      type="native"
      minWidth={520}
      tabIndex={0}
      role="region"
      aria-label={t('session.groups')}
    >
      <Table className="group-table" verticalSpacing={4} style={{ fontVariantNumeric: 'tabular-nums' }}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th scope="col" style={fixedColumn}>
              {t('group.title')}
            </Table.Th>
            <Table.Th scope="col">{t('stat.shots')}</Table.Th>
            {hasScore && <Table.Th scope="col">{t('stat.score')}</Table.Th>}
            {columns.map(({ label }) => (
              <Table.Th key={label} scope="col">
                {label}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        {sections.map((section) => {
          const head = headOf(section)
          const { stage, groups } = section
          return (
            <Table.Tbody key={groups[0]?.id}>
              {head && (
                <Table.Tr className="group-section">
                  <Table.Th
                    scope="rowgroup"
                    style={{ position: 'sticky', left: 0, overflowWrap: 'anywhere', hyphens: 'auto' }}
                  >
                    <HeadText {...head} />
                  </Table.Th>
                  <Table.Td fw={700}>{stage?.shots}</Table.Td>
                  {hasScore && (
                    <Table.Td fw={700} style={whole}>
                      {stage && outOf(hasRoom ? stage : { ...stage, max: undefined }, d, t)}
                    </Table.Td>
                  )}
                  {columns.length > 0 && <Table.Td colSpan={columns.length} />}
                </Table.Tr>
              )}
              {groups.map((g) => (
                <StringRow key={g.id} {...props} of={g} {...{ hasScore, columns }} />
              ))}
            </Table.Tbody>
          )
        })}
      </Table>
    </Table.ScrollContainer>
  )
}

/** The groups of a session, each with a link: rows on a phone, a table where the app shows its side rail. */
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
      {wide ? <Strings {...props} /> : <Rows {...props} />}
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
