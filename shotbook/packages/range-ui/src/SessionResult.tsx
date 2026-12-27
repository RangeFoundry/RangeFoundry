import { Box, Button, Flex, Paper, Stack, Text } from '@mantine/core'
import { type DisciplineResult, isFinal, type SessionResults } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement, ReactNode } from 'react'
import { colon, type Display, ofProgramme, outOf, resultName, scoreTexts, soFar } from './format.ts'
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

/** A name, and its value at the right, a `final` one large; `small` goes under the value, `under` beside it under the name. */
function Line(props: {
  name: string
  value: string | undefined
  small?: string | undefined
  under?: ReactNode
  total?: boolean
  final?: boolean
}) {
  const { name, value, small, under, total = false, final = false } = props
  const text = { size: total ? 'md' : 'sm', fw: total ? 700 : 400, lh: 1.35 }
  return (
    <Flex justify="space-between" columnGap="md" pl={total ? 0 : 'sm'}>
      {/* at least as wide as "20×10" in the line under the name */}
      <Box>
        <Text {...text} style={{ overflowWrap: 'anywhere' }}>
          {name}
        </Text>
        {under}
      </Box>{' '}
      <Box flex="none" maw="60%" ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value !== undefined && (
          <Text {...text} {...(total && (final ? { size: 'xl', lh: 1.2 } : { fw: 400 }))}>
            {value}
          </Text>
        )}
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

/** One discipline: its total, its stages, and in words whether its shots are complete. */
function OneResult(props: NameProps & { result: DisciplineResult; name: string; final: boolean }): ReactElement {
  const { result, name, final, display, faceName, tally } = props
  const t = useText()
  const { score, stages, state } = result
  const tenths = score && scoreTexts(score, display).tenths
  return (
    <Box component="li">
      <Line
        name={name}
        value={outOf(result, display, t)}
        small={tenths && `${tenths} ${t('score.inTenths')}`}
        under={<Tally of={tally?.(result)} />}
        total
        final={final}
      />
      {stages.length > 1 &&
        // while targets wait, no one knows that a stage has no shots
        stages
          .filter((s) => s.shots > 0 || result.waiting === 0)
          .map((s) => (
            <Line
              key={`${s.faceId} ${s.names.join(', ')}`}
              name={s.names.join(', ') || faceName(s.faceId)}
              value={outOf(s, display, t)}
              small={s.state === 'complete' ? undefined : ofProgramme(s, t)}
            />
          ))}
      {resultNotes(result, t).map((note) => (
        <Text key={note} size="sm" c="dimmed" lh={1.35}>
          {note}
        </Text>
      ))}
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
export function SessionResult({ of, ...names }: SessionResultProps): ReactElement | null {
  const t = useText()
  const { results, scored, groups, waiting } = of
  if (results.length === 0) return null
  const nameOf = resultNames(results, names, t)
  return (
    <Paper withBorder px="xs" py={{ base: 'xs', md: 4 }} component="section" aria-label={t('stat.score')}>
      <Stack component="ul" gap="xs" p={0} m={0} style={{ listStyle: 'none' }}>
        {results.map((result, i) => (
          <OneResult key={nameOf[i]} {...names} result={result} name={nameOf[i] ?? ''} final={isFinal(result, of)} />
        ))}
      </Stack>
      {scored + waiting < groups && (
        <Text size="sm" c="dimmed" mt={4}>
          {`${t('stat.score')} ${t('sessions.scoreIn', { n: scored, all: groups })}`}
        </Text>
      )}
    </Paper>
  )
}
