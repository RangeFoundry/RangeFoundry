import { Box, Button, Flex, Group, Paper, Stack, Text } from '@mantine/core'
import { type DisciplineResult, isFinal, type SessionResults } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement, ReactNode } from 'react'
import {
  aboutText,
  colon,
  type Display,
  ofProgramme,
  outOf,
  resultName,
  scoreTexts,
  soFar,
  unbrokenName,
} from './format.ts'
import { useText } from './text.ts'

/** "25 of 40 shots: 15 missing (Duell)", with the stages that lack them or have too many where there are several; while targets wait to count, from how many the sum is, as no shot that is saved is missing. */
export function stateText(result: DisciplineResult, t: Translate): string | undefined {
  const { stages, state } = result
  const part = (of: 'incomplete' | 'tooMany', key: 'score.missing' | 'score.tooMany') => {
    const its = stages.filter((s) => s.state === of)
    if (its.length === 0) return []
    const n = its.reduce((sum, s) => sum + Math.abs(s.shots - (s.programme ?? 0)), 0)
    const names = stages.length > 1 ? its.flatMap((s) => s.names).join(', ') : ''
    return [`${t(key, { n })}${names && ` (${names})`}`]
  }
  if (result.waiting > 0) return [soFar(result, t), ...part('tooMany', 'score.tooMany')].join(' · ')
  if (state === undefined) return undefined
  const lacks = [...part('tooMany', 'score.tooMany'), ...part('incomplete', 'score.missing')]
  return [ofProgramme(result, t), lacks.join(', ')].filter(Boolean).join(colon(t))
}

/** What is to be said of `result`: whether its shots are complete, which of them count, and what it rests on. */
export const resultNotes = (result: DisciplineResult, t: Translate): string[] =>
  [
    stateText(result, t),
    result.best !== undefined &&
      result.waiting === 0 &&
      result.programme !== undefined &&
      t(result.state === 'complete' ? 'score.best' : 'score.bestLater', { n: result.best, all: result.programme }),
    result.stageOf !== undefined && t('score.alsoOwn'),
    result.cartridgeOpen && t('score.cartridgeOpen'),
  ].filter((note) => typeof note === 'string')

/** The name of each of `results`: its discipline, or that it has none. */
export const resultNames = (
  results: readonly DisciplineResult[],
  names: Pick<NameProps, 'disciplineName' | 'faceName'>,
  t: Translate,
): string[] =>
  results.map((result) => {
    const { disciplineId: id } = result
    if (id === undefined) return t(results.length > 1 ? 'session.noDiscipline' : 'stat.score')
    return resultName(names.disciplineName(id), result, results, names.faceName)
  })

/** A name, and its value at the right, a `final` one large; `small` goes under the value. */
function Line(props: { name: ReactNode; value: string | undefined; small?: string | undefined; final: boolean }) {
  const { name, value, small, final } = props
  return (
    // with large text the value goes below the name
    <Flex justify="space-between" columnGap="md" wrap="wrap">
      <Text fw={700} lh={1.35} flex="1 1 6rem" style={{ overflowWrap: 'anywhere' }}>
        {name}
      </Text>{' '}
      <Box flex="none" maw="100%" ml="auto" ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value !== undefined && <Text {...(final ? { size: 'xl', fw: 700, lh: 1.2 } : { lh: 1.35 })}>{value}</Text>}
        {small && (
          <Text size="xs" c="dimmed" lh={1.3}>
            {small}
          </Text>
        )}
      </Box>
    </Flex>
  )
}

interface NameProps {
  display: Display
  disciplineName: (id: string) => string
  faceName: (id: string) => string
  /** Counts a shot of this group that missed the paper; none where nothing can be changed. */
  onMiss?: ((groupId: string) => void) | undefined
  groupName?: ((id: string) => string) | undefined
  /** How many tens, nines and so on a result has. */
  tally?: ((result: DisciplineResult) => string | undefined) | undefined
  /** The same as bars, of a result with many shots, under it. */
  bars?: ((result: DisciplineResult) => ReactNode) | undefined
  /** The way to say what a score rests on, beside the first that says it rests on an assumption. */
  assumed?: ReactNode
  /** Makes the name of a result the way to its discipline. */
  link?: ((result: DisciplineResult, name: string) => ReactNode) | undefined
}

/** Where shots are missing: one of them missed the paper. Only where it can be of one group alone. */
function Miss({ result, onMiss, groupName }: Pick<NameProps, 'onMiss' | 'groupName'> & { result: DisciplineResult }) {
  const t = useText()
  const [stage, ...others] = result.stages.filter((s) => s.state === 'incomplete' && s.shots > 0)
  const id = stage?.lacking
  // the shots of a stage that counts twice are those of the whole beside it
  if (!onMiss || id === undefined || others.length > 0 || result.stageOf !== undefined || result.waiting > 0)
    return null
  return (
    <Button className="words-wrap" variant="subtle" px="xs" onClick={() => onMiss(id)}>
      {[groupName?.(id), t('score.miss')].filter(Boolean).join(colon(t))}
    </Button>
  )
}

/** Under a score: how many tens, nines and so on; it breaks between two of them. */
export const Tally = ({ of }: { of: string | undefined }): ReactElement | null =>
  of === undefined ? null : (
    <Text size="sm" lh={1.35} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {of}
    </Text>
  )

/** A stage that counts as a discipline of its own: its name and score in a line, and in words what it lacks. */
function AlsoCounts(props: {
  result: DisciplineResult
  name: ReactNode
  final: boolean
  display: Display
}): ReactElement {
  const { result, name, final, display } = props
  const t = useText()
  const [before, after] = t('score.countsAlso', { name: '\n' }).split('\n')
  return (
    <Box component="li">
      <Flex justify="space-between" columnGap="md" wrap="wrap">
        <Text size="sm" flex="1 1 6rem" style={{ overflowWrap: 'anywhere' }}>
          {before}
          {name}
          {after}
        </Text>{' '}
        <Text fw={final ? 700 : 400} ml="auto" style={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
          {outOf(result, display, t)}
        </Text>
      </Flex>
      {result.state !== 'complete' && (
        <Text size="sm" c="dimmed" lh={1.35}>
          {stateText(result, t)}
        </Text>
      )}
    </Box>
  )
}

/** One discipline: its total, in words whether its shots are complete, and how many tens it has. Its stages stand over their groups. */
function OneResult(props: NameProps & { result: DisciplineResult; name: ReactNode; final: boolean }): ReactElement {
  const { result, name, final, display, tally } = props
  const t = useText()
  const { score, state } = result
  const tenths = score && scoreTexts(score, display).tenths
  const stands = stateText(result, t)
  const open = result.cartridgeOpen ? t('score.cartridgeOpen') : undefined
  const first = [stands, tally?.(result)].filter(Boolean).join(' · ')
  return (
    <Box component="li">
      <Line
        name={name}
        value={outOf(result, display, t)}
        small={tenths && `${aboutText(tenths, result.estimated)} ${t('score.inTenths')}`}
        final={final}
      />
      {[first, ...resultNotes(result, t).filter((note) => note !== stands && note !== open)]
        .filter(Boolean)
        .map((note) => (
          <Text key={note} size="sm" c="dimmed" lh={1.35}>
            {note}
          </Text>
        ))}
      {open && !props.assumed && (
        <Text size="sm" c="dimmed" lh={1.35}>
          {open}
        </Text>
      )}
      {open && props.assumed && (
        <Group className="assumed-line score-assumed" gap="0 0.25rem">
          <Text span size="sm" c="dimmed" lh={1.35}>
            {open.replace(/\.$/, '')}
            <span className="on-screen"> ·</span>
          </Text>
          <span className="on-screen">{props.assumed}</span>
        </Group>
      )}
      {props.bars?.(result)}
      <Miss {...props} />
      {/* asks for a tap: not on paper */}
      {state === 'tooMany' && (
        <Text size="sm" c="dimmed" lh={1.35} className="on-screen">
          {t('score.sighters', { flyer: t('shots.flyer') })}
        </Text>
      )}
    </Box>
  )
}

export type SessionResultProps = NameProps & { of: SessionResults }

/** The score of a session by discipline, each out of the most its programme allows; nothing while no group has one. */
export function SessionResult({ of, link, assumed, ...names }: SessionResultProps): ReactElement | null {
  const t = useText()
  const { results, scored, groups, waiting } = of
  if (results.length === 0) return null
  const nameOf = resultNames(results, names, t)
  const isOpen = results.findIndex((r) => r.cartridgeOpen && r.stageOf === undefined)
  return (
    <Paper withBorder px="xs" py={{ base: 'xs', md: 4 }} component="section" aria-label={t('stat.score')}>
      <Stack component="ul" gap="xs" p={0} m={0} style={{ listStyle: 'none' }}>
        {results.map((result, i) => {
          const name = unbrokenName(nameOf[i] ?? '')
          const parts = { result, name: link ? link(result, name) : name, final: isFinal(result, of) }
          return result.stageOf === undefined ? (
            <OneResult key={nameOf[i]} {...names} {...parts} assumed={i === isOpen && assumed} />
          ) : (
            <AlsoCounts key={nameOf[i]} {...parts} display={names.display} />
          )
        })}
      </Stack>
      {scored + waiting < groups && (
        <Text size="sm" c="dimmed" mt={4}>
          {`${t('stat.score')} ${t('sessions.scoreIn', { n: scored, all: groups })}`}
        </Text>
      )}
    </Paper>
  )
}
