/** How much and how the user shoots, in one period: sessions and shots over time, their disciplines, weapons and ammunition. */
import { Box, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import { type Group, newestFirst, shotsFired, today } from '@rangefoundry/session-model'
import {
  type BarStep,
  cutTo,
  filterKinds,
  type IdsOf,
  placedGroups,
  shotsOverTime,
  sizesByCartridge,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useEffect, useMemo } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { LaterLine } from './LaterLine.tsx'
import { keepStats } from './library-address.ts'
import { dayBefore, type Period, periodHeld, useStoredPeriod } from './period.ts'
import { Disciplines, Figures, rowsOf, Sizes } from './RecordStats.tsx'
import { type Results, useResults } from './Results.tsx'
import { barsTitle, ShotsChart } from './ShotsChart.tsx'
import { useIdsOf, useStatsFilter } from './StatsFilter.tsx'
import type { StatsAddress } from './stats-address.ts'
import { UndoNotice } from './UndoNotice.tsx'
import { Part, UsedWithBoth } from './UsedWith.tsx'
import { ButtonLink, PageHead, PrintButton } from './ui.tsx'

addEnglish(enProgress)

/** The bars of a period. */
const steps: Record<Period, BarStep> = {
  week: 'day',
  month: 'day',
  months3: 'month',
  months6: 'month',
  year: 'month',
  years5: 'year',
  decade: 'year',
  all: 'year',
}

/** What is left of all sessions with a shot in the period that holds, and the search of a link to a page behind. */
function useLeft(idsOf: IdsOf, address: StatsAddress, onChange: (address: StatsAddress) => void) {
  const { file } = useBook()
  const [stored, store] = useStoredPeriod()
  const of = useMemo(() => cutTo(newestFirst(file), () => true), [file])
  const period = periodHeld(address.period ?? stored, of, today())
  const filter = useStatsFilter({
    of,
    idsOf,
    period,
    address,
    onChange: (next) => {
      if (next.period && next.period !== address.period) store(next.period)
      onChange(next)
    },
  })
  return { ...filter, isEmpty: of.length === 0 }
}

interface Left {
  left: ReturnType<typeof useLeft>
  idsOf: IdsOf
}

/** Under the filter: all that is left. */
function Shown({ results, left, idsOf }: Left & { results: Results | null }): ReactElement {
  const { day, period, sessions } = left
  const t = useText()
  const step = steps[period]
  const bars = useMemo(
    () => shotsOverTime(sessions, step, { after: period === 'all' ? undefined : dayBefore(period, day), day }),
    [sessions, step, period, day],
  )
  const hasBars = bars.filter((b) => b.shots > 0).length > 1
  const { groups, chosen, linkTo } = left
  const rows = useMemo(
    () => (results ? rowsOf(results, { sessions, groups, chosen }, idsOf) : []),
    [results, sessions, groups, chosen, idsOf],
  )
  return (
    <Stack gap="xl">
      <div className={rows.length > 0 ? 'results-grid' : undefined}>
        <Stack gap="lg">
          <Figures sessions={sessions} />
          {hasBars && (
            <Part title={t(barsTitle(step))}>
              <ShotsChart bars={bars} step={step} />
            </Part>
          )}
        </Stack>
        {results && rows.length > 0 && (
          <div className="results-sessions">
            <Disciplines {...{ rows, results, left }} waitsForMonths={!hasBars && step === 'month'} />
          </div>
        )}
        {results && <Sizes {...{ sessions, linkTo }} records={results.records} />}
      </div>
      {results ? (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xl">
            <UsedWithBoth {...{ sessions, linkTo, idsOf }} toList />
          </SimpleGrid>
          <FreeHits left={left} records={results.records} />
        </>
      ) : (
        <CatalogueLoading />
      )}
    </Stack>
  )
}

/** Where the hits without a discipline lie, but for those on the page of a cartridge that a row of sizes leads to. */
function FreeHits({ left, records }: Pick<Left, 'left'> & Pick<Results, 'records'>): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { groups, sessions } = left
  // of the whole sessions: a group may have its distance from the others
  const { placed, open } = useMemo(() => {
    const sized = sizesByCartridge(sessions, records).map((s) => s.cartridgeId)
    const linked = new Set(sized.filter((id) => findById(records.cartridges, id)))
    const isHomeless = (g: Group) => g.disciplineId === undefined && !linked.has(g.cartridgeId ?? '')
    return placedGroups(file.sessions, records, (g) => isHomeless(g) && groups.has(g))
  }, [file, records, groups, sessions])
  return (
    <AllShots
      of={placed}
      open={open}
      records={records}
      faces={records.faces}
      byDistance
      title={`${t('session.noDiscipline')}: ${t('position.title')}`}
    />
  )
}

export function Statistics(props: { address: StatsAddress; onChange: (address: StatsAddress) => void }): ReactElement {
  const { address, onChange } = props
  const t = useText()
  const book = useBook()
  const { file } = book
  const results = useResults()
  const idsOf = useIdsOf()
  const left = useLeft(idsOf, address, onChange)
  useEffect(() => keepStats(address), [address])
  const title = t('nav.stats')
  const heading = (
    <Title order={1} size="h2" tabIndex={-1} className="compare-title">
      {title}
    </Title>
  )
  // a string of velocities can be compared too
  const canCompare =
    file.sessions.flatMap((s) => s.groups).filter((g) => shotsFired(g) > 0 || (g.velocities ?? []).length > 0).length >
    1
  const compare = canCompare && (
    <ButtonLink to="/compare" variant="default" px="sm">
      {t('compare.this')}
    </ButtonLink>
  )
  if (left.isEmpty)
    return (
      <>
        <PageHead title={title} heading={heading} actions={compare} />
        <Text>{t('stats.none')}</Text>
        <ButtonLink to="/sessions" mt="md">
          {t('sessions.go')}
        </ButtonLink>
      </>
    )
  return (
    <>
      <PageHead
        title={title}
        heading={heading}
        actions={
          <>
            {compare}
            {results && <PrintButton of={{ screen: title }} />}
          </>
        }
      />
      <Box className="paper-only" mb="md">
        <Text>{left.words}</Text>
        <Text size="sm">{t('results.own')}</Text>
      </Box>
      {results && <LaterLine records={results.records} />}
      <UndoNotice undo={book} />
      {results || !filterKinds.some((kind) => address[kind]) ? (
        <>
          {left.bar}
          {left.nothing || <Shown {...{ results, left, idsOf }} />}
        </>
      ) : (
        // what a filter names is known once the catalogue is there
        <CatalogueLoading />
      )}
    </>
  )
}
