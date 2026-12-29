/** The results over all sessions: an overview, and those of one discipline for its page. */
import { Button, NativeSelect, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { type Discipline, findById } from '@rangefoundry/range-catalog'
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
  useText,
  useWide,
} from '@rangefoundry/range-ui'
import { type Group, newestFirst, type Session, shotsFired, shownName, today } from '@rangefoundry/session-model'
import {
  type CartridgeSize,
  changeFrom,
  chartFrom,
  choiceOf,
  distanceFor,
  type PastResult,
  type Progress,
  placedGroups,
  placedResults,
  progressOf,
  resultKey,
  resultsByDiscipline,
  type ShotGroup,
  sizesByCartridge,
  spotsOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { keepList } from './library-address.ts'
import { type OwnKey, shotWith, useOwnFilter } from './OwnFilter.tsx'
import { FilteredHits } from './OwnHits.tsx'
import { chartText, ProgressChart } from './ProgressChart.tsx'
import { PrintButton } from './print.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import { useDisciplinesOf } from './shot-disciplines.ts'
import { AnchorLink, PageHead, PrintButton as PrintRecordButton } from './ui.tsx'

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

const shotsIn = (groups: readonly Group[]) => groups.reduce((n, g) => n + shotsFired(g), 0)

const nameIn = (records: readonly { id: string; name: string }[], id: string) => findById(records, id)?.name ?? id

const idOf = (key: string) => key.split('~')[0] ?? key

/** The name of the discipline of `key`, with its target or distance where another choice of it was shot too. */
function nameOf(key: string, { by, records }: Results): string {
  const name = nameIn(records.disciplines, idOf(key))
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

/** Where the page of a discipline shows `result`. */
const choiceIn = (result: PastResult | undefined) => (result?.choice === undefined ? {} : { choice: result.choice })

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
              <AnchorLink
                to="/library/disciplines/$disciplineId"
                params={{ disciplineId: idOf(key) }}
                search={choiceIn(last)}
              >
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
    const shots = shotsIn(of.flatMap((s) => s.groups))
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
  useEffect(() => keepList('results'), [])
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

/** A session in a discipline, with its result where it has one. */
interface Shot {
  session: Session
  /** Those shot in the discipline. */
  groups: readonly Group[]
  result?: PastResult
}

/** The sessions of a discipline, newest first, each with its result, or its shots while it has none; with its points per shot where the chart has these. */
function ResultRows(
  props: Results & { of: readonly Shot[]; own: readonly PastResult[]; progress: Progress; variant: string | undefined },
) {
  const { of, own, progress, records, variant } = props
  const t = useText()
  const { display } = useSettings()
  const isInChart = !progress.whole && progress.counted >= chartFrom
  return (
    <Section title={t('nav.sessions')} {...(variant && { note: `${t('weapon.variant')}: ${variant}` })}>
      {of.map(({ session, groups, result: r }) => {
        const perShot = r && progress.perShot[own.indexOf(r)]
        const isSet = r !== undefined && isDone(r)
        const [day, name] = [dayText(session.date, display.language), shownName(session)]
        const facts = [name && day, session.place].filter(Boolean).join(' · ')
        const notes = [facts, r && !isSet ? stateText(r, t) : undefined, r && fromText(r, records, t)].filter(Boolean)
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
            <Table.Td pl="sm" {...numbers} {...(isSet ? { fw: 700 } : { c: 'dimmed' })}>
              {r ? outOf(r, display, t) : t('count.shots', { n: shotsIn(groups) })}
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

/** The programmes of the discipline `id` with a result, one for each choice its rules leave, the one shot last first; the results of `choice`, or of the first; and the groups with shots that are in no result and may be of it. */
function useOfDiscipline(results: Results | null, id: string, choice: number | undefined) {
  const idsOf = useDisciplinesOf()
  return useMemo(() => {
    const programmes = [...(results?.by.values() ?? [])].filter(([last]) => last?.disciplineId === id)
    const every = programmes.find(([r]) => choice !== undefined && r?.choice === choice) ?? programmes[0] ?? none
    const scored = new Set(programmes.flat().flatMap((r) => r.groups))
    const discipline = findById(results?.records.disciplines ?? [], id)
    const mayBe = ({ session, group }: ShotGroup) => {
      if (!results || !discipline) return true
      const its = choiceOf({ ...group, distance: distanceFor(group, session) }, discipline, results.records.faces)
      // one of a choice without results has no list of its own
      return its === every[0]?.choice || !programmes.some(([r]) => r?.choice === its)
    }
    const open = (results?.file.sessions ?? [])
      .flatMap((session) => session.groups.map((group) => ({ session, group })))
      .filter((g) => shotsFired(g.group) > 0 && idsOf(g.group).includes(id) && !scored.has(g.group) && mayBe(g))
    return { programmes, every, open }
  }, [results, id, idsOf, choice])
}

/** The results `every` of a discipline, the sessions with one of these or else with groups that are `open`, and where the hits lie, of the one weapon and the one ammunition chosen, with the ways to choose. */
function useNarrowed(results: Results | null, every: readonly PastResult[], open: readonly ShotGroup[]) {
  const groups = every.flatMap((r) => r.groups)
  const weapon = useOnly(every, 'weaponId', groups)
  const ofWeapon = weapon.id === undefined ? groups : groups.filter((g) => g.weaponId === weapon.id)
  const ammunition = useOnly(weapon.own, 'ammunitionId', ofWeapon)
  const [placed, left] = useMemo(() => {
    const chosen = <T extends ShotGroup>(all: readonly T[]) =>
      shotWith(shotWith(all, 'weaponId', weapon.id), 'ammunitionId', ammunition.id)
    return [chosen(results ? placedResults(every, results.records) : []), chosen(open)]
  }, [results, every, open, weapon.id, ammunition.id])
  const { own } = ammunition
  const resultsIn = Map.groupBy(own, (r) => r.session)
  const leftIn = Map.groupBy(left, (g) => g.session)
  const shots = (results ? newestFirst(results.file) : []).flatMap((session): Shot[] => {
    const its = resultsIn.get(session)
    if (its) return its.map((result) => ({ session, groups: result.groups, result }))
    const others = leftIn.get(session)?.map((g) => g.group)
    return others ? [{ session, groups: others }] : []
  })
  return {
    own,
    shots,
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

/** The first sessions of a discipline, or `all`. */
function SessionList(props: {
  shots: readonly Shot[]
  own: readonly PastResult[]
  progress: Progress
  /** Which of several programmes they are of. */
  variant: string | undefined
  results: Results
  all: boolean
  onAll: (all: boolean) => void
}): ReactElement {
  const { shots, own, progress, variant, results, all, onAll } = props
  const t = useText()
  return (
    <Stack gap="sm" className="results-sessions">
      {shots.length > 0 && (
        <ResultRows {...results} {...{ own, progress, variant }} of={all ? shots : shots.slice(0, firstShown)} />
      )}
      {shots.length > firstShown && (
        <Button variant="default" style={{ alignSelf: 'start' }} aria-expanded={all} onClick={() => onAll(!all)}>
          {all ? t('entries.showLess') : t('entries.showAll', { n: shots.length })}
        </Button>
      )}
    </Stack>
  )
}

/** The `programmes` shot of a discipline by their target or their distance; none with a single one. */
function variantsOf(programmes: readonly (readonly PastResult[])[], records: Results['records']) {
  const last = programmes.flatMap(([r]) => r ?? [])
  if (last.length < 2) return []
  // without the name of the discipline what is left is its target or its distance
  return last.map((r) => ({
    value: `${r.choice}`,
    label: resultName('', r, last, (id) => nameIn(records.faces, id)),
  }))
}

/** Which programme shows, where several of the discipline were shot. */
function VariantSelect(props: {
  of: PastResult | undefined
  variants: ReturnType<typeof variantsOf>
  onChoice: (choice: number) => void
}): ReactElement | null {
  const { of, variants, onChoice } = props
  const t = useText()
  if (variants.length === 0) return null
  return (
    <NativeSelect
      label={t('weapon.variant')}
      maw={360}
      value={of?.choice}
      onChange={(e) => onChoice(Number(e.currentTarget.value))}
      data={variants}
    />
  )
}

/** Print, with the rules after the results where the catalogue has them. */
function PrintBoth({
  of,
  discipline,
}: {
  of: { title: string; pages: ReactElement } | undefined
  discipline: Discipline | undefined
}) {
  if (discipline) return <PrintRecordButton of={{ discipline, ...(of && { results: of }) }} />
  return of && <PrintButton of={of} />
}

/** What was shot in one discipline, on its page: its last result and the mean, its chart, whether the last results differ from those before, where the hits lie, and all sessions by name. */
export function DisciplineResults(props: {
  id: string
  /** None once it is no longer in the catalogue. */
  discipline: Discipline | undefined
  /** Which of the programmes its rules leave a choice of; without one that was shot, the last. */
  choice: number | undefined
  onChoice: (choice: number) => void
  /** The place beside the title of the page. */
  head: Element | null
}): ReactElement {
  const { id, discipline, choice, onChoice, head } = props
  const results = useResults()
  const [all, setAll] = useState(false)
  const { programmes, every, open } = useOfDiscipline(results, id, choice)
  const { own, shots, placed, name: narrowedTo, selects, notes } = useNarrowed(results, every, open)
  const wide = useWide()
  if (!results) return <CatalogueLoading />
  const progress = progressOf(own)
  const [last] = every
  const title = [nameOf((last && resultKey(last)) ?? id, results), ...narrowedTo].filter(Boolean).join(', ')
  const paper =
    own.length > 0 ? { title, pages: <OnPaper {...results} all={own} progress={progress} name={title} /> } : undefined
  const variants = variantsOf(programmes, results.records)
  const variant = variants.find((v) => v.value === `${last?.choice}`)?.label
  const list = { shots, own, progress, variant, results, all, onAll: setAll }
  return (
    <>
      {head &&
        createPortal(
          <>
            {wide && selects}
            <PrintBoth of={paper} discipline={discipline} />
          </>,
          head,
        )}
      {every.length === 0 ? (
        <SessionList {...list} />
      ) : (
        <div className="results-grid">
          <Stack gap="xl">
            <Stack gap="sm">
              <VariantSelect of={last} {...{ variants, onChoice }} />
              <Tiles of={own} progress={progress} />
              {!wide && selects}
              {notes}
              {own.length > 0 && <InTime of={own} limit={all ? undefined : firstShown} progress={progress} />}
            </Stack>
            <Stages progress={progress} records={results.records} />
            <AllShots of={placed} records={results.records} faces={results.records.faces} />
          </Stack>
          <SessionList {...list} />
        </div>
      )}
    </>
  )
}
