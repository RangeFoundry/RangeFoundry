import { Box, Flex, Paper, Stack, Text } from '@mantine/core'
import type { DisciplineResult, SessionResults, StageResult } from '@rangefoundry/session-stats'
import type { Translate } from '@rangefoundry/shotbook-texts'
import type { ReactElement } from 'react'
import { colon, type Display, scoreText, scoreTexts } from './format.ts'
import { useText } from './text.ts'

type Counted = Pick<StageResult, 'score' | 'shots' | 'programme' | 'max' | 'state'>

/** "372 of 400", or the sum alone where nothing says the most there can be; nothing without a score. */
export function outOf({ score, max }: Counted, d: Display, t: Translate): string | undefined {
  if (!score) return undefined
  const { counted } = scoreTexts(score, d)
  return max === undefined ? counted : t('score.outOf', { score: counted, max: scoreText(max, d, score.countsTenths) })
}

/** "15 of 40 shots", where the programme says how many. */
export const shotsOf = ({ shots, programme }: Counted, t: Translate): string | undefined =>
  programme === undefined ? undefined : t('score.shotsOf', { n: shots, all: programme })

/** "25 of 40 shots: 15 missing (Duell)", with the stages that lack them or have too many where there are several. */
export function stateText(result: DisciplineResult, t: Translate): string | undefined {
  const { stages, state } = result
  const part = (of: 'incomplete' | 'tooMany', key: 'score.missing' | 'score.tooMany') => {
    const its = stages.filter((s) => s.state === of)
    if (its.length === 0) return []
    const n = its.reduce((sum, s) => sum + Math.abs(s.shots - (s.programme ?? 0)), 0)
    const names = stages.length > 1 ? its.flatMap((s) => s.names).join(', ') : ''
    return [`${t(key, { n })}${names && ` (${names})`}`]
  }
  if (state === undefined) return undefined
  const lacks = [...part('tooMany', 'score.tooMany'), ...part('incomplete', 'score.missing')]
  return [shotsOf(result, t), lacks.join(', ')].filter(Boolean).join(colon(t))
}

/** A name, and its value at the right; `small` goes under the value. */
function Line(props: { name: string; value: string | undefined; small?: string | undefined; total?: boolean }) {
  const { name, value, small, total = false } = props
  const text = { size: total ? 'md' : 'sm', fw: total ? 700 : 400, lh: 1.35 }
  return (
    <Flex justify="space-between" columnGap="md" pl={total ? 0 : 'sm'}>
      <Text {...text} miw={0} style={{ overflowWrap: 'anywhere' }}>
        {name}
      </Text>{' '}
      <Box flex="none" maw="60%" ta="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {value !== undefined && <Text {...text}>{value}</Text>}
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
}

/** One discipline: its total, its stages, and in words whether its shots are complete. */
function OneResult(props: NameProps & { result: DisciplineResult; name: string }): ReactElement {
  const { result, name, display, faceName } = props
  const t = useText()
  const { score, stages, state } = result
  const tenths = score && scoreTexts(score, display).tenths
  const notes = [
    stateText(result, t),
    state === 'tooMany' && t('score.sighters', { flyer: t('shots.flyer') }),
    result.stageOf !== undefined && t('score.alsoOwn'),
    result.cartridgeOpen && t('score.cartridgeOpen'),
  ].filter((note) => typeof note === 'string')
  return (
    <Box component="li">
      <Line name={name} value={outOf(result, display, t)} small={tenths && `${tenths} ${t('score.inTenths')}`} total />
      {stages.length > 1 &&
        stages.map((s) => (
          <Line
            key={`${s.faceId} ${s.names.join(', ')}`}
            name={s.names.join(', ') || faceName(s.faceId)}
            value={outOf(s, display, t)}
            small={s.state === 'complete' ? undefined : shotsOf(s, t)}
          />
        ))}
      {notes.map((note) => (
        <Text key={note} size="sm" c="dimmed" lh={1.35}>
          {note}
        </Text>
      ))}
    </Box>
  )
}

/** The score of a session by discipline, each out of the most its programme allows; nothing while no group has one. */
export function SessionResult({ of, ...names }: NameProps & { of: SessionResults }): ReactElement | null {
  const t = useText()
  const { results, scored, groups } = of
  if (results.length === 0) return null
  const nameOf = ({ disciplineId }: DisciplineResult) => {
    if (disciplineId !== undefined) return names.disciplineName(disciplineId)
    return t(results.length > 1 ? 'session.noDiscipline' : 'stat.score')
  }
  return (
    <Paper withBorder p="xs" component="section" aria-label={t('stat.score')}>
      <Stack component="ul" gap="xs" p={0} m={0} style={{ listStyle: 'none' }}>
        {results.map((result) => (
          <OneResult key={result.disciplineId ?? ''} {...names} result={result} name={nameOf(result)} />
        ))}
      </Stack>
      {scored < groups && (
        <Text size="sm" c="dimmed" mt={4}>
          {`${t('stat.score')} ${t('sessions.scoreIn', { n: scored, all: groups })}`}
        </Text>
      )}
    </Paper>
  )
}
