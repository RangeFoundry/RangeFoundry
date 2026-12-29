/** How much and how the user shoots, in one period: sessions and shots over time, their disciplines, weapons and ammunition. */
import { Box, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { aboutText, forSizes, outOf, RecordRows, shown, soFar, unbroken, useText } from '@rangefoundry/range-ui'
import {
  isListedId,
  newestFirst,
  ownAmmunition,
  ownWeapons,
  type Session,
  shotsFired,
  today,
} from '@rangefoundry/session-model'
import {
  type BarStep,
  chartFrom,
  cutTo,
  type FilterKind,
  fewForEllipse,
  filterKinds,
  type IdsOf,
  type PastResult,
  placedGroups,
  progressOf,
  resultKey,
  shotsOverTime,
  sizesByCartridge,
  usesOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useMemo } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { addressOf, keepStats } from './library-address.ts'
import { recordLink } from './library-links.tsx'
import { dayBefore, type Period, periodHeld, useStoredPeriod } from './period.ts'
import { nameIn, nameOf, ofDiscipline, type Results, type Shot, shownOf, Tile, useResults } from './Results.tsx'
import { barsTitle, ShotsChart } from './ShotsChart.tsx'
import { LeftOut, useIdsOf, useShotNames, useStatsFilter } from './StatsFilter.tsx'
import { useSettings } from './settings.tsx'
import type { StatsAddress } from './stats-address.ts'
import { AnchorLink, ButtonLink, PageHead, PrintButton } from './ui.tsx'
import { usedText } from './weapon-use.ts'

addEnglish(enProgress)
addEnglish(enWeapon)

/** So many results of a discipline are dots at most, and so many weapons and ammunition stand here. */
const [mostDots, mostUsed] = [10, 3]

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

function Part({
  title,
  note,
  children,
}: {
  title: string
  note?: string | undefined
  children: ReactNode
}): ReactElement {
  return (
    <section aria-label={title}>
      <Title order={2} size="h4">
        {title}
      </Title>
      {note && (
        <Text size="sm" c="dimmed">
          {note}
        </Text>
      )}
      {children}
    </section>
  )
}

/** Where the dot `i` lies, px. */
const dotAt = (i: number) => 5 + i * 9

/** The points per shot of `results`, newest first, one dot for each, the newest at the right, with a ring where it is the `last` one, which the row says in words; one point per shot at least from end to end. */
function Dots({ results, last }: { results: readonly PastResult[]; last: PastResult }): ReactElement {
  const values = progressOf(results)
    .perShot.map((x) => x ?? 0)
    .toReversed()
  const [low, high] = [Math.min(...values), Math.max(...values)]
  const span = Math.max(high - low, 1)
  const y = (value: number) => 12 - ((value - (low + high) / 2) / span) * 14
  return (
    <svg
      width={dotAt(values.length - 1) + 7}
      height={24}
      aria-hidden="true"
      style={{ display: 'block', marginInlineStart: 'auto' }}
    >
      {values.map((value, i) => (
        <circle key={i} cx={dotAt(i)} cy={y(value)} r={2.5} fill="var(--mantine-color-anchor)" />
      ))}
      {results[0] === last && (
        <circle
          cx={dotAt(values.length - 1)}
          cy={y(values.at(-1) ?? 0)}
          r={5}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
        />
      )}
    </svg>
  )
}

/** One of the disciplines shot in the period, or one choice of it, with its sessions, newest first. */
interface Row {
  key: string
  id: string
  choice: number | undefined
  shots: readonly Shot[]
  /** All its results, also those that are not shown. */
  every: readonly PastResult[]
}

/** What the pages of the disciplines list, as far as it is `left`; the one shot last comes first. Of a stage chosen only its own row: that of the match would count the stage alone. */
function rowsOf(results: Results, left: Pick<Left['left'], 'sessions' | 'groups' | 'chosen'>, idsOf: IdsOf): Row[] {
  const { discipline } = left.chosen
  return [...usesOf(left.sessions, idsOf.discipline).keys()]
    .filter((id) => discipline === undefined || id === discipline)
    .flatMap((id) => {
      const { programmes } = ofDiscipline(results, idsOf, id)
      const choices = programmes.length > 0 ? programmes.map(([r]) => r?.choice) : [undefined]
      return choices.map((choice): Row => {
        const its = ofDiscipline(results, idsOf, id, choice)
        const { shots } = shownOf(results, its, left.groups)
        return { key: resultKey({ disciplineId: id, choice }) ?? id, id, choice, shots, every: its.every }
      })
    })
    .filter((row) => row.shots.length > 0)
    .toSorted((a, b) => (b.shots[0]?.session.date ?? '').localeCompare(a.shots[0]?.session.date ?? ''))
}

const completeOf = ({ shots }: Row) =>
  shots.flatMap(({ result }) => (result?.state === 'complete' ? result : [])).slice(0, mostDots)

/** The last result, what is to be said of it, and from three complete ones on their dots. */
function LastResult({ of }: { of: Row }): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const last = of.shots.find((s) => s.result)
  if (!last?.result) return null
  const { result, session } = last
  const state = result.state === 'complete' ? undefined : result.state
  const complete = completeOf(of)
  const notes = [
    // a discipline without a number of shots has no state, but may wait for targets
    soFar(result, t) ?? (state && t(`results.${state}`)),
    // the row has the day of the last session, which may have no result
    session.date !== of.shots[0]?.session.date && dayText(session.date, display.language, 'short'),
  ].filter(Boolean)
  return (
    <>
      <Text fw={700}>{unbroken(outOf(result, display, t) ?? '–')}</Text>
      {notes.map((note) => (
        <Text key={`${note}`} size="sm" c="dimmed">
          {note}
        </Text>
      ))}
      {complete.length >= chartFrom && <Dots results={complete} last={result} />}
    </>
  )
}

function Disciplines(props: {
  rows: readonly Row[]
  results: Results
  left: ReturnType<typeof useLeft>
  /** Bars by month would show with those of a second one. */
  waitsForMonths: boolean
}): ReactElement {
  const { rows, results, left, waitsForMonths } = props
  const t = useText()
  const title = t('library.disciplines')
  const hasDots = rows.some((row) => completeOf(row).length >= chartFrom)
  return (
    <Part title={title}>
      <RecordRows
        label={title}
        rows={rows.map((row) => ({
          id: row.key,
          name: (
            <AnchorLink
              to="/library/disciplines/$disciplineId"
              params={{ disciplineId: row.id }}
              search={{ ...left.linkTo('discipline'), ...(row.choice !== undefined && { choice: row.choice }) }}
            >
              {unbroken(nameOf(row.key, results))}
            </AnchorLink>
          ),
          use: [
            // of two disciplines of one name and stage a session may stand twice
            t('results.sessions', { n: new Set(row.shots.map((s) => s.session)).size }),
            t('library.lastUsed', { date: dayText(row.shots[0]?.session.date ?? '', t.language, 'short') }),
          ].join(' · '),
          value: <LastResult of={row} />,
        }))}
      />
      <Text size="sm" c="dimmed" mt="xs">
        {hasDots
          ? t('stats.dots')
          : [t('stats.dotsLater'), waitsForMonths && t('stats.barsLater')].filter(Boolean).join(' ')}
      </Text>
      <LeftOut kinds={left.mixedIn(rows.flatMap((row) => row.every))} />
    </Part>
  )
}

/** The size of the groups without a discipline by cartridge and distance. */
function Sizes({
  sessions,
  records,
}: {
  sessions: readonly Session[]
  records: Results['records']
}): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const sizes = useMemo(() => sizesByCartridge(sessions, records), [sessions, records])
  if (sizes.length === 0) return null
  const title = t('session.noDiscipline')
  return (
    <Part title={title} note={`${t('stat.cepMeaning')} ${t('stats.noTests')}`}>
      <RecordRows
        label={title}
        rows={sizes.map(({ cartridgeId, distance, sessions: n, pooled: { cep, estimated, shotCount } }) => {
          const name = unbroken(`${nameIn(records.cartridges, cartridgeId)}, ${shown('range', display, distance)}`)
          return {
            id: `${cartridgeId} ${distance}`,
            name: findById(records.cartridges, cartridgeId)
              ? recordLink('cartridges', { id: cartridgeId, name })
              : name,
            use: [t('results.sessions', { n }), t('count.shots', { n: shotCount })].join(' · '),
            value: (
              <>
                <Text fw={700}>
                  {cep?.length === undefined
                    ? '–'
                    : unbroken(aboutText(shown('length', forSizes(display, true), cep.length), estimated))}
                </Text>
                <Text size="sm" c="dimmed">
                  {[t('stat.cep'), shotCount < fewForEllipse && t('stats.few')].filter(Boolean).join(' · ')}
                </Text>
              </>
            ),
          }
        })}
      />
    </Part>
  )
}

/** The weapons or the ammunition used last in what is `left`, and the way to the list of all. */
function LastUsed({ kind, left, idsOf }: { kind: 'weapon' | 'ammunition' } & Left): ReactElement | null {
  const t = useText()
  const { file } = useBook()
  const { nameOf: named, detailOf } = useShotNames()
  const uses = [...usesOf(left.sessions, idsOf[kind])].slice(0, mostUsed)
  if (uses.length === 0) return null
  const list = kind === 'weapon' ? 'weapons' : 'ammunition'
  const title = t(`library.${list}`)
  const kept = kind === 'weapon' ? ownWeapons(file) : ownAmmunition(file)
  const all = uses.map(([id, use]) => ({ id, use, name: named(kind, id) }))
  return (
    <Part title={title}>
      <RecordRows
        label={title}
        rows={all.map(({ id, use, name }) => ({
          id,
          // a deleted one keeps its name and has no page
          name:
            isListedId(id) || kept.some((own) => own.id === id)
              ? recordLink(list, { id, name }, left.linkTo(kind))
              : name,
          facts: kind === 'ammunition' && all.some((o) => o.id !== id && o.name === name) ? detailOf(id) : undefined,
          use: usedText(use, t),
        }))}
      />
      <Text className="link-line">
        <AnchorLink to="/library" search={addressOf(list)}>
          {t(kind === 'weapon' ? 'stats.allWeapons' : 'stats.allAmmunition')}
          <span aria-hidden="true">{'\u00a0›'}</span>
        </AnchorLink>
      </Text>
    </Part>
  )
}

/** Sessions, shots and the last day of `sessions`. */
function Figures({ sessions }: { sessions: readonly Session[] }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { language } = display
  const shots = sessions.flatMap((s) => s.groups).reduce((n, g) => n + shotsFired(g), 0)
  const figures = [
    [t('nav.sessions'), formatNumber(sessions.length, 0, language)],
    [t('stat.shots'), formatNumber(shots, 0, language)],
    [t('stats.last'), dayText(sessions[0]?.date ?? '', language, 'short')],
  ] as const
  return (
    <div className="stats-figures">
      {figures.map(([label, value]) => (
        <Tile key={label} label={label} value={value} large notes={[]} />
      ))}
    </div>
  )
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
  /** The page of a record of `kind` narrows by all but that. */
  const linkTo = (kind: FilterKind): StatsAddress => {
    const { [kind]: _, ...others } = filter.chosen
    return { ...others, period }
  }
  return { ...filter, isEmpty: of.length === 0, linkTo }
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
  const { groups, chosen } = left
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
        {results && <Sizes sessions={sessions} records={results.records} />}
      </div>
      {results ? (
        <>
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xl">
            <LastUsed kind="weapon" {...{ left, idsOf }} />
            <LastUsed kind="ammunition" {...{ left, idsOf }} />
          </SimpleGrid>
          <FreeHits left={left} records={results.records} />
        </>
      ) : (
        <CatalogueLoading />
      )}
    </Stack>
  )
}

/** Where the hits without a discipline lie. */
function FreeHits({ left, records }: Pick<Left, 'left'> & Pick<Results, 'records'>): ReactElement {
  const t = useText()
  const { file } = useBook()
  const { groups } = left
  // of the whole sessions: a group may have its distance from the others
  const { placed, open } = useMemo(
    () => placedGroups(file.sessions, records, (g) => g.disciplineId === undefined && groups.has(g)),
    [file, records, groups],
  )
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
  const { file } = useBook()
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
