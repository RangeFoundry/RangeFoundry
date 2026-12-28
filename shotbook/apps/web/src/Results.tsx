/** The results over all sessions: an overview, and a page for each discipline. */
import { Button, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import {
  aboutText,
  type Display,
  forSizes,
  outOf,
  resultName,
  scoreText,
  scoreTexts,
  shown,
  soFar,
  stateText,
  unbroken,
  unbrokenName,
  useText,
  useWide,
} from '@rangefoundry/range-ui'
import { type Session, shotsFired, shownName, today } from '@rangefoundry/session-model'
import {
  type CartridgeSize,
  changeFrom,
  chartFrom,
  type PastResult,
  type Progress,
  placedGroups,
  placedResults,
  progressOf,
  resultsByDiscipline,
  sizesByCartridge,
  spotsOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useMemo, useState } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { type OwnKey, shotWith, useOwnFilter } from './OwnFilter.tsx'
import { FilteredHits } from './OwnHits.tsx'
import { chartText, ProgressChart } from './ProgressChart.tsx'
import { PrintButton } from './print.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { AnchorLink, ButtonLink, PageHead } from './ui.tsx'

addEnglish(enProgress)

/** So many results the chart and the list start with. */
const firstShown = 40

const numbers = { ta: 'right', style: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } } as const

/** The records and the results by discipline; null while the catalogue loads. */
function useResults() {
  const { file } = useBook()
  const { faces, disciplines, cartridges } = useScoring()
  return useMemo(() => {
    if (!faces || !disciplines || !cartridges) return null
    const records = { faces, disciplines, cartridges }
    return { file, by: resultsByDiscipline(file, records), sizes: sizesByCartridge(file, records), records }
  }, [file, faces, disciplines, cartridges])
}
type Results = NonNullable<ReturnType<typeof useResults>>

const nameIn = (records: readonly { id: string; name: string }[], id: string) => findById(records, id)?.name ?? id

/** The name of the discipline of `key`, with its target or distance where another choice of it was shot too. */
function nameOf(key: string, { by, records }: Results): string {
  const name = nameIn(records.disciplines, key.split('~')[0] ?? key)
  const last = [...by.values()].flatMap(([result]) => result ?? [])
  const [own] = by.get(key) ?? []
  return own === undefined ? name : resultName(name, own, last, (id) => nameIn(records.faces, id))
}

/** A table under a heading; without `heads` the title says what it holds. */
function Section(props: {
  title: string
  note?: string
  heads?: readonly string[]
  children: ReactNode
}): ReactElement {
  const { title, note, heads = [], children } = props
  return (
    <section className="results-table">
      <Title order={2} size="h4">
        {title}
      </Title>
      {note && (
        <Text size="sm" c="dimmed">
          {note}
        </Text>
      )}
      <Table.ScrollContainer type="native" minWidth={0} maw={640} tabIndex={0} role="region" aria-label={title}>
        <Table horizontalSpacing={0}>
          {heads.length > 0 && (
            <Table.Thead>
              <Table.Tr>
                {heads.map((head, i) => (
                  <Table.Th key={head} pl={i > 0 ? 'sm' : 0} ta={i > 0 ? 'right' : undefined}>
                    {head}
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
          )}
          <Table.Tbody>{children}</Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </section>
  )
}

function ByDiscipline(results: Results): ReactElement {
  const t = useText()
  const { display } = useSettings()
  return (
    <Section title={t('results.byDiscipline')} heads={[t('setup.discipline'), t('stat.score')]}>
      {[...results.by].map(([key, its]) => {
        const [last] = its
        const { best } = progressOf(its)
        const state = last?.state === 'complete' ? undefined : last?.state
        const [lastText, bestText] = [last, best].map((r) => r && outOf(r, display, t))
        const isBest = last?.state === 'complete' && lastText === bestText
        // a discipline without a number of shots has no state, but may wait for targets
        const note = (last && soFar(last, t)) ?? (state && t(`results.${state}`))
        return (
          <Table.Tr key={key}>
            <Table.Td className="link-line">
              <AnchorLink to="/sessions/results/{-$disciplineId}" params={{ disciplineId: key }}>
                {unbroken(nameOf(key, results))}
              </AnchorLink>
              <Text size="sm" c="dimmed">
                {t('results.sessions', { n: its.length })}
              </Text>
            </Table.Td>
            <Table.Td pl="sm" {...numbers}>
              {lastText}
              {note && (
                <Text size="sm" c="dimmed" style={{ whiteSpace: 'normal' }}>
                  {note}
                </Text>
              )}
              {last && (
                <Text size="sm" c="dimmed">
                  {t('results.last', { date: dayText(last.session.date, display.language) })}
                </Text>
              )}
              {/* no column of its own: a narrow phone has no room for a third */}
              {bestText && !isBest && (
                <Text size="sm" c="dimmed" style={{ whiteSpace: 'normal' }}>
                  {t('results.bestScore', { score: bestText.replaceAll(' ', '\u00a0') })}
                </Text>
              )}
            </Table.Td>
          </Table.Tr>
        )
      })}
    </Section>
  )
}

/** The sessions and their shots, in the last 12 months and in all. */
function Totals({ sessions }: { sessions: readonly Session[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const day = today()
  const yearAgo = `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`
  const row = (name: string, of: readonly Session[]) => {
    const shots = of.reduce((n, s) => n + s.groups.reduce((m, g) => m + shotsFired(g), 0), 0)
    return (
      <Table.Tr>
        <Table.Th scope="row" fw={400}>
          {name}
        </Table.Th>
        {[of.length, shots].map((n, i) => (
          <Table.Td key={i === 0 ? 'sessions' : 'shots'} pl="sm" {...numbers}>
            {formatNumber(n, 0, display.language)}
          </Table.Td>
        ))}
      </Table.Tr>
    )
  }
  return (
    <Section title={t('results.totals')} heads={[t('results.span'), t('nav.sessions'), t('stat.shots')]}>
      {row(
        t('results.year'),
        sessions.filter((s) => s.date > yearAgo),
      )}
      {row(t('results.ever'), sessions)}
    </Section>
  )
}

function Sizes({ sizes, records }: Results): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  if (sizes.length === 0) return null
  const sizeOf = ({ pooled: { cep, estimated } }: CartridgeSize) =>
    cep?.length === undefined ? '–' : aboutText(shown('length', forSizes(display, true), cep.length), estimated)
  return (
    <Section
      title={t('session.noDiscipline')}
      // the hits below are of a period that is chosen
      note={`${t('results.ever')}. ${t('stat.cepMeaning')}`}
      heads={[t('setup.cartridge'), t('stat.shots'), t('stat.cep')]}
    >
      {sizes.map((s) => (
        <Table.Tr key={`${s.cartridgeId} ${s.distance}`}>
          <Table.Td>
            {nameIn(records.cartridges, s.cartridgeId)}, {shown('range', display, s.distance)}
            <Text size="sm" c="dimmed">
              {t('results.sessions', { n: s.sessions })}
            </Text>
          </Table.Td>
          <Table.Td pl="sm" {...numbers}>
            {formatNumber(s.pooled.shotCount, 0, display.language)}
          </Table.Td>
          <Table.Td pl="sm" {...numbers}>
            {sizeOf(s)}
          </Table.Td>
        </Table.Tr>
      ))}
    </Section>
  )
}

/** What every page of results has on paper: its title, and whose entries it is made of. */
function Paged({ title, children }: { title: string; children: ReactNode }): ReactElement {
  const t = useText()
  return (
    <>
      <Title order={1} size="h2">
        {title}
      </Title>
      <Text size="sm">{t('results.own')}</Text>
      <Stack gap="md" mt="md">
        {children}
      </Stack>
    </>
  )
}

/** All disciplines, how much was shot, and the sizes and the hits of the groups without a discipline. */
export function ResultsPage(): ReactElement {
  const t = useText()
  const results = useResults()
  const title = t('results.title')
  const free = useMemo(
    () => results && placedGroups(results.file.sessions, results.records, (g) => g.disciplineId === undefined),
    [results],
  )
  const isEmpty = results?.by.size === 0 && results.sizes.length === 0 && free && spotsOf(free.placed).length === 0
  const parts = results && (
    <>
      {isEmpty && <Text>{t('results.none')}</Text>}
      {results.by.size > 0 && <ByDiscipline {...results} />}
      {results.file.sessions.length > 0 && <Totals sessions={results.file.sessions} />}
      <Sizes {...results} />
    </>
  )
  const canPrint = results !== null && results.file.sessions.length > 0
  return (
    <>
      <PageHead
        title={title}
        actions={canPrint && <PrintButton of={{ title, pages: <Paged title={title}>{parts}</Paged> }} />}
        back={<AnchorLink to="/sessions">{t('nav.sessions')}</AnchorLink>}
      />
      {results ? (
        <Stack gap="xl">
          {parts}
          {free && (
            <FilteredHits
              {...free}
              records={results.records}
              faces={results.records.faces}
              byDistance
              title={`${t('session.noDiscipline')}: ${t('position.title')}`}
            />
          )}
        </Stack>
      ) : (
        <CatalogueLoading />
      )}
    </>
  )
}

/** What the sessions say together: whether the last ones differ from those before, or quietly from how many on that shows. */
function Statement({ progress, display }: { progress: Progress; display: Display }): ReactElement {
  const t = useText()
  const { compared, counted, whole } = progress
  const text = (x: number, isAbout = false) => aboutText(formatNumber(x, 2, display.language), isAbout)
  if (!compared)
    return (
      <Text size="sm" c="dimmed">
        {t(whole ? 'results.tooFewWhole' : 'results.tooFew', { n: changeFrom, counted })}
      </Text>
    )
  const { n, last, before, change } = compared
  const chance = text(last) === text(before) ? undefined : t('results.chance')
  const note = change === 'none' ? chance : t('results.rare')
  return (
    <Paper withBorder p="sm">
      <Text fw={700}>{t(change === 'none' ? 'results.same' : `results.${change}`)}</Text>
      <Text>
        {t('results.means', {
          n,
          last: text(last, whole?.estimated.last),
          before: text(before, whole?.estimated.before),
        })}
      </Text>
      {note && (
        <Text size="sm" c="dimmed">
          {note}
        </Text>
      )}
    </Paper>
  )
}

/** A result that stands as it is: a sum so far is not shown like one. */
const isDone = ({ state, waiting, cartridgeOpen }: PastResult) =>
  !cartridgeOpen && waiting === 0 && (state === undefined || state === 'complete')

/** A number with what it is above it and what goes with it below. */
function Tile(props: { label: string; value: string | undefined; large: boolean; notes: string[] }): ReactElement {
  const { label, value, large, notes } = props
  return (
    <Paper withBorder px="sm" py="xs">
      <Text size="sm" c="dimmed" lh={1.35}>
        {label}
      </Text>
      <Text
        {...(large && { size: 'xl', fw: 700 })}
        className="tile-value"
        lh={1.3}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {unbroken(value ?? '–')}
      </Text>
      {notes.map((note) => (
        <Text key={note} size="sm" lh={1.35}>
          {note}
        </Text>
      ))}
    </Paper>
  )
}

/** The mean of the last results, in rings where all have one maximum; nothing before there is a chart. */
function MeanTile({ progress }: { progress: Progress }): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const { compared, counted, whole, inTenths } = progress
  const mean = compared?.last ?? progress.mean
  if (counted < chartFrom || mean === undefined) return null
  const perShot = t('results.perShot', {
    mean: aboutText(formatNumber(mean, 2, display.language), whole?.estimated.last),
  })
  const n = compared?.n ?? counted
  if (!whole)
    return <Tile label={t(compared ? 'results.meanLast' : 'results.mean', { n })} value={perShot} large notes={[]} />
  const label = t(compared ? 'results.meanLastWhole' : 'results.meanWhole', { n })
  const max = scoreText(whole.max, display, inTenths)
  const value = t('score.outOf', { score: chartText(progress, display)(mean, whole.estimated.last), max })
  return <Tile label={label} value={value} large notes={[perShot]} />
}

/** The last result beside the best one, and the mean once there is a chart. */
function Tiles({ of, progress }: { of: readonly PastResult[]; progress: Progress }): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const [last] = of
  if (!last) return null
  const [lastText, bestText] = [last, progress.best].map((r) => r && outOf(r, display, t))
  const isBest = last.state === 'complete' && lastText === bestText
  return (
    <div className="results-tiles">
      <Tile
        label={t('results.last', { date: dayText(last.session.date, display.language) })}
        value={lastText}
        large={isDone(last)}
        notes={[
          isDone(last) ? undefined : stateText(last, t),
          isBest ? t('results.bestYet') : bestText && t('results.bestScore', { score: unbroken(bestText) }),
        ].filter((note) => note !== undefined)}
      />
      <MeanTile progress={progress} />
    </div>
  )
}

/** The discipline whose stage a result is, as that of a Kombi. */
const fromText = ({ stageOf }: PastResult, records: Results['records'], t: Translate) =>
  stageOf === undefined ? undefined : t('results.from', { name: nameIn(records.disciplines, stageOf) })

/** The sessions of a discipline, newest first, each with its result; with its points per shot where the chart has these. */
function ResultRows(props: Results & { of: readonly PastResult[]; progress: Progress }): ReactElement {
  const { of, progress, records } = props
  const t = useText()
  const { display } = useSettings()
  const isInChart = !progress.whole && progress.counted >= chartFrom
  return (
    <Section title={t('nav.sessions')}>
      {of.map((r, i) => {
        const { session } = r
        const perShot = progress.perShot[i]
        const [day, name] = [dayText(session.date, display.language), shownName(session)]
        const facts = [name && day, session.place].filter(Boolean).join(' · ')
        const notes = [facts, isDone(r) ? undefined : stateText(r, t), fromText(r, records, t)].filter(Boolean)
        return (
          <Table.Tr key={session.id}>
            <Table.Td className="link-line" style={{ overflowWrap: 'anywhere' }}>
              <AnchorLink to="/sessions/$sessionId" params={{ sessionId: session.id }}>
                {name ?? day}
              </AnchorLink>
              {notes.map((note) => (
                <Text key={note} size="sm" c="dimmed">
                  {note}
                </Text>
              ))}
            </Table.Td>
            <Table.Td pl="sm" {...numbers} {...(isDone(r) ? { fw: 700 } : { c: 'dimmed' })}>
              {outOf(r, display, t)}
              {isInChart && perShot !== undefined && (
                <Text size="sm" c="dimmed">
                  {t('results.perShot', { mean: formatNumber(perShot, 2, display.language) })}
                </Text>
              )}
            </Table.Td>
          </Table.Tr>
        )
      })}
    </Section>
  )
}

/** The chart, and what the results say together. */
function InTime(props: {
  of: readonly PastResult[]
  /** So many points at most, those of the last sessions that count. */
  limit?: number | undefined
  progress: Progress
  onPaper?: boolean
}): ReactElement {
  const { of, limit, progress, onPaper } = props
  const t = useText()
  const { display } = useSettings()
  const { counted, perShot, whole } = progress
  const points = of
    .flatMap((result, i) => {
      const value = perShot[i]
      return value === undefined ? [] : [{ result, perShot: value }]
    })
    .slice(0, limit)
  const leftOut = perShot.length - counted
  const whyLeftOut = whole ? t('results.onlyComplete') : t('results.leftOut', { n: leftOut })
  // of the best 10 of 13 there is no fair value with 12 shots or 14
  const ofBest = of.find((r) => r.best !== undefined && r.programme !== undefined)
  const notes = [
    ofBest?.best !== undefined && t('score.best', { n: ofBest.best }),
    leftOut > 0 && (ofBest?.programme === undefined ? whyLeftOut : t('results.onlyFull', { n: ofBest.programme })),
    points.some((p) => p.result.state === 'incomplete' && p.result.stages.length > 1) && t('results.weighted'),
  ].filter((note) => typeof note === 'string')
  return (
    <>
      {counted < chartFrom ? (
        <Text size="sm" c="dimmed">
          {t('results.chartFrom', { n: chartFrom })}
        </Text>
      ) : (
        <>
          <ProgressChart points={points.toReversed()} {...{ progress, display, onPaper }} />
          <Statement progress={progress} display={display} />
        </>
      )}
      {notes.length > 0 && (
        <Text size="sm" c="dimmed">
          {notes.join(' ')}
        </Text>
      )}
    </>
  )
}

/** The points per shot of each stage; nothing with one alone, or before there is a chart. */
function Stages({ progress, records }: { progress: Progress } & Pick<Results, 'records'>): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const { counted, stages, compared } = progress
  if (counted < chartFrom || stages.length === 0) return null
  return (
    <Section title={t('results.stages', { n: compared?.n ?? counted })}>
      {stages.map((s) => (
        <Table.Tr key={`${s.faceId} ${s.names.join(' ')}`}>
          <Table.Th scope="row" fw={400}>
            {s.names.join(', ') || nameIn(records.faces, s.faceId)}
          </Table.Th>
          <Table.Td pl="sm" {...numbers}>
            {formatNumber(s.perShot, 2, display.language)}
          </Table.Td>
        </Table.Tr>
      ))}
    </Section>
  )
}

/** The results `of` a discipline shot with the weapon or the ammunition `id` alone: the score of a session with two is that of neither. */
const shotAlone = (of: readonly PastResult[], key: OwnKey, id: string) =>
  of.filter((r) => usedIn(r, key).every((x) => x === id))

/** The weapons or the ammunition the shots of a result were fired with, each once; undefined among them for a group that does not say. */
const usedIn = ({ groups }: PastResult, key: OwnKey): (string | undefined)[] => [...new Set(groups.map((g) => g[key]))]

/** Narrows the results `of` a discipline to one weapon or one ammunition alone, where the `groups` have several. */
function useOnly(of: readonly PastResult[], key: OwnKey, groups: PastResult['groups']) {
  const t = useText()
  const used = groups.map((g) => g[key])
  const { id, name, select } = useOwnFilter(key, used, undefined, useWide())
  const own = id === undefined ? of : shotAlone(of, key, id)
  const isLeftOut = id !== undefined && of.some((r) => !own.includes(r) && usedIn(r, key).includes(id))
  return {
    id,
    own,
    name,
    note: isLeftOut && (
      <Text size="sm" c="dimmed">
        {t(key === 'weaponId' ? 'weapon.alone' : 'ammunition.alone')}
      </Text>
    ),
    select,
  }
}

const cartridgesText = ({ groups }: PastResult, records: Results['records']) =>
  [...new Set(groups.flatMap((g) => g.cartridgeId ?? []))]
    .map((id) => nameIn(records.cartridges, id).replaceAll(' ', '\u00a0'))
    .join(', ')

/** What goes on paper: all results in the chart too, and each with its stages, where and with what it was shot. */
function OnPaper(props: Results & { all: readonly PastResult[]; progress: Progress; name: string }): ReactElement {
  const { all, progress, name, records } = props
  const t = useText()
  const { display } = useSettings()
  const textsOf = ({ score }: Pick<PastResult, 'score'>) => score && scoreTexts(score, display)
  // a result that does not tell its stages apart has them as one
  const stages = all.map((r) => r.stages).reduce((a, b) => (b.length > a.length ? b : a), [])
  const showsStages = stages.length > 1 && stages.length < 5
  const hasTenths = all.some((r) => textsOf(r)?.tenths)
  const heads = [
    ...(showsStages ? stages.map((s) => s.names.join(', ') || nameIn(records.faces, s.faceId)) : []),
    t('stat.shots'),
    t('stat.score'),
    ...(hasTenths ? [t('score.inTenths')] : []),
    t('stat.pointsPerShot'),
  ]
  const inStage = (r: PastResult, { faceId, names }: PastResult['stages'][number]) => {
    const own = r.stages.find((s) => s.faceId === faceId && s.names.join() === names.join())
    return own && own.shots > 0 ? textsOf(own)?.counted : undefined
  }
  const numbersOf = (r: PastResult, i: number) => {
    const perShot = progress.perShot[i]
    return [
      ...(showsStages ? stages.map((s) => inStage(r, s)) : []),
      formatNumber(r.shots, 0, display.language),
      <b key="score">{outOf(r, display, t)}</b>,
      ...(hasTenths ? [textsOf(r)?.tenths] : []),
      perShot === undefined ? undefined : formatNumber(perShot, 2, display.language),
    ]
  }
  return (
    <Paged title={name}>
      <Tiles of={all} progress={progress} />
      <InTime of={all} progress={progress} onPaper />
      <Stages progress={progress} records={records} />
      <Table className="print-list">
        <Table.Thead>
          <Table.Tr>
            {[t('session.date'), t('setup.session'), t('setup.cartridge')].map((head) => (
              <Table.Th key={head}>{head}</Table.Th>
            ))}
            {heads.map((head) => (
              <Table.Th key={head} className="print-number">
                {head}
              </Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {all.map((r, i) => {
            const { session } = r
            const [title, ...more] = [
              shownName(session),
              session.place,
              r.state === 'complete' ? undefined : stateText(r, t),
              fromText(r, records, t),
            ].filter(Boolean)
            return (
              <Table.Tr key={session.id}>
                <Table.Th scope="row">{dayText(session.date, display.language)}</Table.Th>
                <Table.Td>
                  {title}
                  <small>{more.join(' · ')}</small>
                </Table.Td>
                <Table.Td>{cartridgesText(r, records)}</Table.Td>
                {numbersOf(r, i).map((value, j) => (
                  <Table.Td key={heads[j]} className="print-number">
                    {value ?? '–'}
                  </Table.Td>
                ))}
              </Table.Tr>
            )
          })}
        </Table.Tbody>
      </Table>
    </Paged>
  )
}

const none: readonly PastResult[] = []

/** The results of a discipline, and where their hits lie, of the one weapon and the one ammunition chosen, with the ways to choose. */
function useNarrowed(results: Results | undefined | null, disciplineId: string) {
  const every = results?.by.get(disciplineId) ?? none
  const groups = every.flatMap((r) => r.groups)
  const weapon = useOnly(every, 'weaponId', groups)
  const ofWeapon = weapon.id === undefined ? groups : groups.filter((g) => g.weaponId === weapon.id)
  const ammunition = useOnly(weapon.own, 'ammunitionId', ofWeapon)
  const placed = useMemo(() => {
    const all = results ? placedResults(every, results.records) : []
    return shotWith(shotWith(all, 'weaponId', weapon.id), 'ammunitionId', ammunition.id)
  }, [results, every, weapon.id, ammunition.id])
  return {
    every,
    own: ammunition.own,
    placed,
    name: [weapon.name, ammunition.name],
    selects: (
      <>
        {weapon.select}
        {ammunition.select}
      </>
    ),
    notes: (
      <>
        {weapon.note}
        {ammunition.note}
      </>
    ),
  }
}

/** One discipline: its last result and the mean, its chart, whether the last results differ from those before, and all sessions by name. */
export function DisciplineResultsPage({ disciplineId }: { disciplineId: string }): ReactElement {
  const t = useText()
  const results = useResults()
  const [all, setAll] = useState(false)
  const { every, own, placed, name: narrowedTo, selects, notes } = useNarrowed(results, disciplineId)
  const wide = useWide()
  if (!results) return <CatalogueLoading />
  const progress = progressOf(own)
  const some = all ? own : own.slice(0, firstShown)
  const name = nameOf(disciplineId, results)
  const titleOnPaper = [name, ...narrowedTo].filter(Boolean).join(', ')
  const pages = <OnPaper {...results} all={own} progress={progress} name={titleOnPaper} />
  return (
    <>
      <PageHead
        title={unbrokenName(name)}
        actions={
          <>
            {wide && selects}
            {own.length > 0 && <PrintButton of={{ title: titleOnPaper, pages }} />}
          </>
        }
        back={
          <AnchorLink to="/sessions/results/{-$disciplineId}" params={{ disciplineId: undefined }}>
            {t('results.title')}
          </AnchorLink>
        }
      />
      {every.length === 0 ? (
        <Stack align="flex-start">
          <Text>{t('results.empty')}</Text>
          <ButtonLink to="/sessions">{t('results.toSessions')}</ButtonLink>
        </Stack>
      ) : (
        <Stack gap="xl">
          <div className="results-grid">
            <Stack gap="sm">
              <Tiles of={own} progress={progress} />
              {!wide && selects}
              {notes}
              {own.length > 0 && <InTime of={own} limit={all ? undefined : firstShown} progress={progress} />}
            </Stack>
            <Stack gap="sm" className="results-sessions">
              {own.length > 0 && <ResultRows {...results} of={some} progress={progress} />}
              {own.length > firstShown && (
                <Button
                  variant="default"
                  style={{ alignSelf: 'start' }}
                  aria-expanded={all}
                  onClick={() => setAll(!all)}
                >
                  {all ? t('entries.showLess') : t('entries.showAll', { n: own.length })}
                </Button>
              )}
            </Stack>
            <Stages progress={progress} records={results.records} />
          </div>
          <AllShots of={placed} records={results.records} faces={results.records.faces} />
        </Stack>
      )}
    </>
  )
}
