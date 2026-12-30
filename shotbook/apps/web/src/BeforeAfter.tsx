/** What the results say of one change of a weapon: better, worse, no difference, or why there is no answer. */
import { Box, Button, Paper, Stack, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { Facts, forSizes, shown, shownOffset, shownTo, unbroken, useText } from '@rangefoundry/range-ui'
import type { OwnWeapon } from '@rangefoundry/session-model'
import { type EffectSide, type KindEffect, measuredOf, scoreMargin } from '@rangefoundry/session-stats'
import { addEnglish, enChange, enFace, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useRef, useState } from 'react'
import { CatalogueLoading } from './CatalogueState.tsx'
import { ChangeSheet } from './ChangeSheet.tsx'
import { answerText, useAlsoText, useChanges, useRowText } from './change-effects.ts'
import { EffectChart } from './EffectChart.tsx'
import { nameIn, nameOf, type Results, Tile } from './Results.tsx'
import { useSettings } from './settings.tsx'
import { usePlaceWord } from './setup-text.ts'
import { AnchorLink, PageHead } from './ui.tsx'

addEnglish(enChange)
addEnglish(enFace)
addEnglish(enProgress)

const rounded = (value: number) => Math.round(value * 100) / 100

/** Why there is no answer. */
function lackText(effect: KindEffect | undefined, t: Translate): string {
  const [a, b] = [effect?.before.of.length ?? 0, effect?.after.of.length ?? 0]
  if (effect?.lack === 'days') {
    if (effect.answer === 'few') return t('effect.few.days')
    return b < 10 ? t('effect.few.closed') : t('effect.few.end')
  }
  if (effect?.answer === 'few') return t('effect.few.count', { a, b })
  return a < 5 ? t('effect.never.before', { a, b }) : t('effect.never.after', { a, b })
}

/** What the answer rests on, in one or two sentences. */
function reasonText(effect: KindEffect | undefined, t: Translate): string {
  const [before, after] = [effect?.before.shown, effect?.after.shown]
  if (!effect || effect.answer === 'few' || effect.answer === 'never' || before === undefined || after === undefined)
    return lackText(effect, t)
  const isScore = effect.kind === 'score'
  if (effect.answer === 'none')
    return isScore ? t('effect.none.score', { n: formatNumber(scoreMargin, 1, t.language) }) : t('effect.none.size')
  if (isScore) {
    const by = rounded(after) - rounded(before)
    return t(by > 0 ? 'effect.score.more' : 'effect.score.less', { n: formatNumber(Math.abs(by), 2, t.language) })
  }
  const percent = Math.round((after / before - 1) * 100)
  return t(percent > 0 ? 'effect.size.larger' : 'effect.size.smaller', { n: Math.abs(percent) })
}

/** A box for what the reader has to know with the answer. */
const Hint = ({ children }: { children: ReactNode }): ReactElement => (
  <Paper withBorder px="sm" py="xs" style={{ borderColor: 'currentColor' }}>
    <Text size="sm">{children}</Text>
  </Paper>
)

function SideTile({ label, side, kind }: { label: string; side: EffectSide; kind: KindEffect['kind'] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const value = side.shown
  const text = (si: number) =>
    kind === 'score' ? formatNumber(si, 2, display.language) : shown('length', forSizes(display, true), si)
  return (
    <Tile
      label={label}
      value={value === undefined ? undefined : text(value)}
      large
      notes={[
        value === undefined ? t('effect.mean.from') : t(kind === 'score' ? 'stat.pointsPerShot' : 'stat.cep'),
        t('results.sessions', { n: side.of.length }),
      ]}
    />
  )
}

/** "812 m/s → 815 m/s"; undefined where a side has none. */
const pair = <T,>(a: T | undefined, b: T | undefined, text: (x: T) => string): string | undefined =>
  a === undefined || b === undefined ? undefined : `${unbroken(text(a))} → ${unbroken(text(b))}`

/** Velocities and the centre of the hits on both sides. */
function Measured({ of, results }: { of: KindEffect; results: Results }): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const [before, after] = [measuredOf(of.before, results.records), measuredOf(of.after, results.records)]
  const velocity = (x: number) => shown('velocity', display, x)
  const spread = (x: number) => shownTo('velocity', display, x, 1)
  const facts: [string, string | undefined][] = [
    [t('effect.velocity'), pair(before.velocity?.mean, after.velocity?.mean, velocity)],
    [t('effect.sd'), pair(before.velocity?.standardDeviation, after.velocity?.standardDeviation, spread)],
    [
      t('effect.centre'),
      pair(before.centre, after.centre, (at) => shownOffset('length', forSizes(display, true), at, t)),
    ],
  ]
  if (facts.every(([, value]) => value === undefined)) return null
  return (
    <section>
      <Title order={2} size="h4" mb="xs">
        {t('effect.measured')}
      </Title>
      <Facts label={t('effect.measured')} facts={facts} />
    </section>
  )
}

/** What was the same on both sides, and what else was not. */
function Like(props: { of: KindEffect; results: Results; also: string }): ReactElement {
  const { of, results, also } = props
  const t = useText()
  const { display } = useSettings()
  const placeWord = usePlaceWord()
  const { kind, key, cartridgeId, distance, place, unknownPlaces } = of
  const what =
    kind === 'score'
      ? nameOf(key.slice('score '.length), results)
      : [nameIn(results.records.cartridges ?? [], cartridgeId ?? ''), shown('range', display, distance ?? 0)].join(
          ' · ',
        )
  const placed = [placeWord(place.position), placeWord(place.rest)].filter(Boolean).join(', ')
  return (
    <section>
      <Title order={2} size="h4" mb="xs">
        {t('effect.like')}
      </Title>
      <Facts
        label={t('effect.like')}
        facts={[
          [t(kind === 'score' ? 'setup.discipline' : 'session.noDiscipline'), unbroken(what)],
          [t('setup.position'), placed || undefined],
          [t('effect.also.title'), also || t('effect.also.none')],
        ]}
      />
      {unknownPlaces > 0 && (
        <Text size="sm" c="dimmed" mt="-sm">
          {t('effect.unknownPosition', { n: unknownPlaces })}
        </Text>
      )}
    </section>
  )
}

/** One kind of result: its answer, both sides, and what was compared. */
function KindPart(props: { of: KindEffect; results: Results; weapon: OwnWeapon }): ReactElement {
  const { of, results, weapon } = props
  const t = useText()
  const also = useAlsoText()(weapon, of, true)
  const isAnswered = of.answer !== 'few' && of.answer !== 'never'
  return (
    <Stack gap="sm">
      <Answer of={of} />
      <Box
        display="grid"
        style={{
          gap: 'var(--mantine-spacing-sm)',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(7.5rem, 100%), 1fr))',
        }}
      >
        <SideTile label={t('change.was')} side={of.before} kind={of.kind} />
        <SideTile label={t('change.now')} side={of.after} kind={of.kind} />
      </Box>
      <EffectChart of={of} />
      {of.hadPractice && (
        <Hint>
          <b>{t('effect.already.short')}</b> {t('effect.already')}
        </Hint>
      )}
      {isAnswered && also && <Hint>{unbroken(t('effect.also', { what: also }))}</Hint>}
      {isAnswered && (
        <Text size="sm" c="dimmed">
          {t('effect.cause')}
        </Text>
      )}
      <Like {...{ of, results, also }} />
      {isAnswered && <Measured {...{ of, results }} />}
    </Stack>
  )
}

function Answer({ of }: { of: KindEffect | undefined }): ReactElement {
  const t = useText()
  return (
    <Paper withBorder px="sm" py="xs">
      <Text size="xl" fw={700} lh={1.3}>
        {answerText(of, t)}
      </Text>
      <Text>{unbroken(reasonText(of, t))}</Text>
      {(of?.answer === 'better' || of?.answer === 'worse') && (
        <Text size="sm" c="dimmed" mt={4}>
          {t('effect.spell')}
        </Text>
      )}
      {of?.isFirst && (
        <Text size="sm" c="dimmed" mt={4}>
          {t('effect.first')}
        </Text>
      )}
    </Paper>
  )
}

/** The title beside the page of the weapon, which has the title of the screen; it gets the focus like that one. */
function BesideTitle({ children }: { children: string }): ReactElement {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [])
  return (
    <Title ref={title} order={2} tabIndex={-1} mb={4} style={{ overflowWrap: 'break-word', hyphens: 'auto' }}>
      {children}
    </Title>
  )
}

/** What the results of `weapon` say of a change, once the catalogue is there. */
function Comparison(props: {
  weapon: OwnWeapon
  effects: KindEffect[] | undefined
  results: Results | null
}): ReactElement {
  const { weapon, effects, results } = props
  if (!effects || !results) return <CatalogueLoading />
  if (effects.length === 0) return <Answer of={undefined} />
  return (
    <Stack gap="xl">
      {effects.map((effect) => (
        <KindPart key={JSON.stringify([effect.key, effect.place])} of={effect} {...{ results, weapon }} />
      ))}
    </Stack>
  )
}

export function BeforeAfter(props: {
  weapon: OwnWeapon
  changeId: string
  /** Whether the page of the weapon stands beside it. */
  isBeside: boolean
  onDeleted: () => void
}): ReactElement {
  const { weapon, changeId, isBeside, onDeleted } = props
  const t = useText()
  const { language } = useSettings().display
  const rowText = useRowText()
  const { rows, results, effectsOf } = useChanges(weapon)
  const [isEditing, setEditing] = useState(false)
  const row = rows.find((r) => r.id === changeId)
  const { title, facts } = row ? rowText(weapon, row) : { title: t('change.unknown'), facts: [] }
  const back = (
    <AnchorLink to="/library/weapons/$weaponId" params={{ weaponId: weapon.id }} search state>
      {weapon.name}
    </AnchorLink>
  )
  return (
    <>
      {isBeside ? <BesideTitle>{title}</BesideTitle> : <PageHead title={title} back={back} />}
      {row && (
        <Text size="sm" c="dimmed" mt={isBeside ? 0 : '-sm'} mb="sm" style={{ overflowWrap: 'break-word' }}>
          {unbroken([t('effect.since', { date: dayText(row.date, language) }), ...facts].join(' · '))}
        </Text>
      )}
      {row && <Comparison {...{ weapon, results }} effects={effectsOf?.(row)} />}
      {row?.change && !weapon.retired && (
        <Button className="words-wrap" variant="default" mt="md" onClick={() => setEditing(true)}>
          {t('change.edit')}
        </Button>
      )}
      <ChangeSheet
        key={changeId}
        opened={isEditing}
        onClose={() => setEditing(false)}
        weapon={weapon}
        change={row?.change}
        onDeleted={onDeleted}
      />
    </>
  )
}
