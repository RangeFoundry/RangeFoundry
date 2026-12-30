/** The results of one discipline over all sessions, for its page, and what the statistics take of them. */
import { Box, Button, NativeSelect, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { type Discipline, findById } from '@rangefoundry/range-catalog'
import {
  aboutText,
  type Display,
  outOf,
  resultName,
  scoreText,
  scoreTexts,
  stateText,
  unbroken,
  useText,
} from '@rangefoundry/range-ui'
import { type Group, newestFirst, type Session, shotsFired, shownName } from '@rangefoundry/session-model'
import {
  changeFrom,
  chartFrom,
  choiceOf,
  cutTo,
  distanceFor,
  type IdsOf,
  type PastResult,
  type PlacedGroup,
  type Progress,
  placedResults,
  progressOf,
  resultKey,
  resultsByDiscipline,
  type ShotGroup,
  wholeResults,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { chartText, ProgressChart } from './ProgressChart.tsx'
import { PrintButton } from './print.tsx'
import { LeftOut, useIdsOf, useStatsFilter } from './StatsFilter.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import type { StatsAddress } from './stats-address.ts'
import { UsedWithBoth } from './UsedWith.tsx'
import { AnchorLink, PrintButton as PrintRecordButton } from './ui.tsx'

addEnglish(enProgress)

/** So many results the chart and the list start with. */
const firstShown = 40

const numbers = { ta: 'right', style: { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } } as const

/** The records and the results by discipline; null while the catalogue loads. */
export function useResults() {
  const { file } = useBook()
  const { faces, disciplines, cartridges } = useScoring()
  return useMemo(() => {
    if (!faces || !disciplines || !cartridges) return null
    const records = { faces, disciplines, cartridges }
    return { file, by: resultsByDiscipline(file, records), records }
  }, [file, faces, disciplines, cartridges])
}
export type Results = NonNullable<ReturnType<typeof useResults>>

const shotsIn = (groups: readonly Group[]) => groups.reduce((n, g) => n + shotsFired(g), 0)

export const nameIn = (records: readonly { id: string; name: string }[], id: string) =>
  findById(records, id)?.name ?? id

const idOf = (key: string) => key.split('~')[0] ?? key

/** The name of the discipline of `key`, with its target or distance where another choice of it was shot too. */
export function nameOf(key: string, { by, records }: Results): string {
  const name = nameIn(records.disciplines, idOf(key))
  const last = [...by.values()].flatMap(([result]) => result ?? [])
  const [own] = by.get(key) ?? []
  return own === undefined ? name : resultName(name, own, last, (id) => nameIn(records.faces, id))
}

/** A table under a heading, which says what it holds. */
function Section(props: { title: string; note?: string; children: ReactNode }): ReactElement {
  const { title, note, children } = props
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
          <Table.Tbody>{children}</Table.Tbody>
        </Table>
      </Table.ScrollContainer>
    </section>
  )
}

/** What every page of results has on paper: its title, the period and the filters in `words`, and whose entries it is made of. */
function Paged({ title, words, children }: { title: string; words: string; children: ReactNode }): ReactElement {
  const t = useText()
  return (
    <>
      <Title order={1} size="h2">
        {title}
      </Title>
      <Text>{words}</Text>
      <Text size="sm">{t('results.own')}</Text>
      <Stack gap="md" mt="md">
        {children}
      </Stack>
    </>
  )
}

/** What the sessions say together: whether the last ones differ from those before, or quietly from how many on that shows; `isMore`: also of sessions that are not on the page. */
function Statement({
  progress,
  display,
  isMore,
}: {
  progress: Progress
  display: Display
  isMore: boolean
}): ReactElement {
  const t = useText()
  const { compared, counted, whole } = progress
  const all = isMore && t('results.allSessions')
  const text = (x: number, isAbout = false) => aboutText(formatNumber(x, 2, display.language), isAbout)
  if (!compared)
    return (
      <Text size="sm" c="dimmed">
        {[t(whole ? 'results.tooFewWhole' : 'results.tooFew', { n: changeFrom, counted }), all]
          .filter(Boolean)
          .join(' ')}
      </Text>
    )
  const { n, last, before, change } = compared
  const chance = text(last) === text(before) ? undefined : t('results.chance')
  const note = [change === 'none' ? chance : t('results.rare'), all].filter(Boolean).join(' ')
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
export const isDone = ({ state, waiting, cartridgeOpen }: PastResult) =>
  !cartridgeOpen && waiting === 0 && (state === undefined || state === 'complete')

/** A number with what it is above it and what goes with it below. */
export function Tile(props: {
  label: string
  value: string | undefined
  large: boolean
  notes: string[]
}): ReactElement {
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

/** The last result beside the best one, and the mean once there is a chart. `ever`: the best one of all, also of those that are not on the page. */
function Tiles({
  of,
  progress,
  ever,
}: {
  of: readonly PastResult[]
  progress: Progress
  ever: PastResult | undefined
}): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const [last] = of
  if (!last) return null
  const [lastText, bestText, everText] = [last, progress.best, ever].map((r) => r && outOf(r, display, t))
  const isBest = last.state === 'complete' && !last.cartridgeOpen && lastText === everText
  return (
    <div className="results-tiles">
      <Tile
        label={t('results.last', { date: dayText(last.session.date, display.language) })}
        value={lastText}
        large={isDone(last)}
        notes={[
          isDone(last) ? undefined : stateText(last, t),
          last.cartridgeOpen ? t('score.cartridgeOpen') : undefined,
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
export interface Shot {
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
        const notes = [
          facts,
          r && !isSet ? stateText(r, t) : undefined,
          r?.cartridgeOpen ? t('score.cartridgeOpen') : undefined,
          r && fromText(r, records, t),
        ].filter(Boolean)
        return (
          <Table.Tr key={`${session.id} ${groups[0]?.id}`}>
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

/** The chart, and what all results say together, as far as nothing but the period narrows them: whoever looks at each weapon too sees a change by chance far more often than `results.rare` says. */
function InTime(props: {
  of: readonly PastResult[]
  /** So many points at most, those of the last sessions that count. */
  limit?: number | undefined
  progress: Progress
  all: Progress
  isNarrowed: boolean
  onPaper?: boolean
}): ReactElement {
  const { of, limit, progress, all, isNarrowed, onPaper } = props
  const t = useText()
  const { display } = useSettings()
  const { counted, perShot, whole } = progress
  const points = of
    .flatMap((result, i) => {
      const value = perShot[i]
      return value === undefined ? [] : [{ result, perShot: value }]
    })
    .slice(0, limit)
  const assumed = of.filter((r) => r.cartridgeOpen).length
  const leftOut = perShot.length - counted - assumed
  const whyLeftOut = whole ? t('results.onlyComplete') : t('results.leftOut', { n: leftOut })
  // of the best 10 of 13 there is no fair value with 12 shots or 14
  const ofBest = of.find((r) => r.best !== undefined && r.programme !== undefined)
  const notes = [
    ofBest?.best !== undefined && t('score.best', { n: ofBest.best }),
    assumed > 0 && t('results.assumed'),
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
        <ProgressChart points={points.toReversed()} {...{ progress, display, isNarrowed, onPaper }} />
      )}
      {all.counted >= chartFrom &&
        (isNarrowed && all.compared ? (
          <Text size="sm" c="dimmed">
            {t('results.onlyUnfiltered')}
          </Text>
        ) : (
          <Statement progress={all} display={display} isMore={all.perShot.length > perShot.length} />
        ))}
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

const cartridgesText = ({ groups }: PastResult, records: Results['records']) =>
  [...new Set(groups.flatMap((g) => g.cartridgeId ?? []))]
    .map((id) => nameIn(records.cartridges, id).replaceAll(' ', '\u00a0'))
    .join(', ')

/** All results for paper, each with its stages, where and with what it was shot. */
function PaperTable(
  props: Pick<Results, 'records'> & { all: readonly PastResult[]; progress: Progress },
): ReactElement {
  const { all, progress, records } = props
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
            r.cartridgeOpen && t('score.cartridgeOpen'),
            fromText(r, records, t),
          ].filter(Boolean)
          return (
            <Table.Tr key={`${session.id} ${r.groups[0]?.id}`}>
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
  )
}

/** What goes on paper: what the page says, with all results in the chart too, and their table. */
function OnPaper(
  props: Results & {
    all: readonly PastResult[]
    progress: Progress
    ever: Progress
    isNarrowed: boolean
    name: string
    words: string
    /** Those with a place on a target. */
    hits: readonly PlacedGroup[]
  },
): ReactElement {
  const { all, progress, ever, isNarrowed, name, words, records, hits } = props
  return (
    <Paged title={name} words={words}>
      <Tiles of={all} progress={progress} ever={ever.best} />
      <InTime of={all} progress={progress} all={ever} isNarrowed={isNarrowed} onPaper />
      <Stages progress={progress} records={records} />
      <AllShots of={hits} records={records} faces={records.faces} onPaper />
      <PaperTable all={all} progress={progress} records={records} />
    </Paged>
  )
}

const none: readonly PastResult[] = []

/** The programmes of the discipline `id` with a result, one for each choice its rules leave, the one shot last first; the results of `choice`, or of the first; and all groups with shots that are of it, or are in no result and may be. */
export function ofDiscipline({ file, by, records }: Results, idsOf: IdsOf, id: string, choice?: number) {
  const programmes = [...by.values()].filter(([last]) => last?.disciplineId === id)
  const every = programmes.find(([r]) => choice !== undefined && r?.choice === choice) ?? programmes[0] ?? none
  const scored = new Set(programmes.flat().flatMap((r) => r.groups))
  const discipline = findById(records.disciplines, id)
  const mayBe = ({ session, group }: ShotGroup) => {
    if (!discipline) return true
    const own = choiceOf({ ...group, distance: distanceFor(group, session) }, discipline, records.faces)
    // one of a choice without results has no list of its own
    return own === every[0]?.choice || !programmes.some(([r]) => r?.choice === own)
  }
  const its = new Set(every.flatMap((r) => r.groups))
  const groups = file.sessions
    .flatMap((session) => session.groups.map((group) => ({ session, group })))
    .filter(
      (g) =>
        its.has(g.group) ||
        (shotsFired(g.group) > 0 && idsOf.discipline(g.group).includes(id) && !scored.has(g.group) && mayBe(g)),
    )
  return { programmes, every, groups }
}

/** Of a discipline what is among the groups `shown`: the results that are whole there, and the sessions, newest first, each once for every such result or else with its groups. */
export function shownOf(
  { file }: Results,
  { every, groups }: Pick<ReturnType<typeof ofDiscipline>, 'every' | 'groups'>,
  shown: ReadonlySet<Group>,
): { own: PastResult[]; shots: Shot[] } {
  const own = wholeResults(every, shown)
  const resultsIn = Map.groupBy(own, (r) => r.session)
  const groupsIn = Map.groupBy(
    groups.filter((g) => shown.has(g.group)),
    (g) => g.session,
  )
  const shots = newestFirst(file).flatMap((session): Shot[] => {
    // of two copies of a match each has its own result of their stage
    const results = resultsIn.get(session)
    if (results) return results.map((result) => ({ session, groups: result.groups, result }))
    const its = groupsIn.get(session)?.map((g) => g.group)
    return its ? [{ session, groups: its }] : []
  })
  return { own, shots }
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
    <Stack gap="sm">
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
}): ReactElement {
  const { of, variants, onChoice } = props
  const t = useText()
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

/** How many sessions and shots are on the page. */
function Sum({ of }: { of: readonly Session[] }): ReactElement | null {
  const t = useText()
  if (of.length === 0) return null
  const shots = shotsIn(of.flatMap((s) => s.groups))
  return <Text>{[t('results.sessions', { n: of.length }), t('count.shots', { n: shots })].join(' · ')}</Text>
}

/** What was shot in one discipline, on its page, in the period and under the filters of its address: its last result and the mean, its chart, whether the last results of all differ from those before, where the hits lie, and all sessions by name. */
export function DisciplineResults(props: {
  id: string
  /** None once it is no longer in the catalogue. */
  discipline: Discipline | undefined
  /** Which of the programmes its rules leave a choice of; without one that was shot, the last. */
  choice: number | undefined
  onChoice: (choice: number) => void
  address: StatsAddress
  onChange: (address: StatsAddress) => void
  /** The place beside the title of the page. */
  head: Element | null
}): ReactElement {
  const { id, discipline, choice, onChoice, address, onChange, head } = props
  const results = useResults()
  const [all, setAll] = useState(false)
  const idsOf = useIdsOf()
  const { file, its, placed } = useMemo(() => {
    if (!results) return { file: [], its: undefined, placed: [] }
    const found = ofDiscipline(results, idsOf, id, choice)
    const groups = new Set(found.groups.map((g) => g.group))
    return {
      file: cutTo(newestFirst(results.file), (g) => groups.has(g)),
      its: found,
      placed: placedResults(found.every, results.records),
    }
  }, [results, idsOf, id, choice])
  // from the catalogue it has everything
  const period = address.period ?? 'all'
  const filter = useStatsFilter({ of: file, idsOf, own: { kind: 'discipline', id }, period, address, onChange })
  const { groups, sessions, words, isNarrowed, linkTo } = filter
  const hits = useMemo(() => placed.filter((p) => groups.has(p.group)), [placed, groups])
  if (!results || !its) return <CatalogueLoading />
  const { programmes, every } = its
  const { own, shots } = shownOf(results, its, groups)
  const [progress, ever] = [progressOf(own), progressOf(every)]
  const [last] = every
  const title = nameOf((last && resultKey(last)) ?? id, results)
  const pages = <OnPaper {...results} all={own} name={title} {...{ progress, ever, words, isNarrowed, hits }} />
  const paper = own.length > 0 ? { title, pages } : undefined
  const variants = variantsOf(programmes, results.records)
  const variant = variants.find((v) => v.value === `${last?.choice}`)?.label
  const list = { shots, own, progress, variant, results, all, onAll: setAll }
  const sum = <Sum of={sessions} />
  const usedWith = <UsedWithBoth {...{ sessions, linkTo, idsOf, variant }} />
  return (
    <>
      {head && createPortal(<PrintBoth of={paper} discipline={discipline} />, head)}
      {filter.bar}
      {variants.length > 0 && (
        <Box mb="md">
          <VariantSelect of={last} {...{ variants, onChoice }} />
        </Box>
      )}
      {filter.nothing}
      {every.length === 0 && (
        <Stack gap="sm">
          {sum}
          {usedWith}
          <SessionList {...list} />
        </Stack>
      )}
      {every.length > 0 && sessions.length > 0 && (
        <div className="results-grid">
          <Stack gap="xl">
            <Stack gap="sm">
              <Tiles of={own} progress={progress} ever={ever.best} />
              {sum}
              <LeftOut kinds={filter.mixedIn(every)} />
              <InTime of={own} limit={all ? undefined : firstShown} all={ever} {...{ progress, isNarrowed }} />
            </Stack>
            <Stages progress={progress} records={results.records} />
            <AllShots of={hits} records={results.records} faces={results.records.faces} />
          </Stack>
          <Stack gap="xl" className="results-sessions">
            {usedWith}
            <SessionList {...list} />
          </Stack>
        </div>
      )}
    </>
  )
}
