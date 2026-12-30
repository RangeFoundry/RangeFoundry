/** The page of one weapon or one ammunition: what was shot with it, in any discipline and without one, and then what is known of it. */
import { Stack } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { newestFirst, type Session, type Group as ShotOnce, shotsFired } from '@rangefoundry/session-model'
import { cutTo, filterKinds, placedGroups } from '@rangefoundry/session-stats'
import { type ReactElement, type ReactNode, useMemo } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { useDetails, useSection } from './DetailsLine.tsx'
import { useIdNow } from './listed-ammunition.ts'
import { inPeriod } from './period.ts'
import { Disciplines, Figures, rowsOf, Sizes } from './RecordStats.tsx'
import { useResults } from './Results.tsx'
import { SessionRows } from './SessionRows.tsx'
import { useIdsOf, useStatsFilter } from './StatsFilter.tsx'
import type { StatsAddress } from './stats-address.ts'
import { UsedWith } from './UsedWith.tsx'

/** A session, and how many of its shots are of the page and left by its filter. */
export interface OwnSession {
  session: Session
  shots: number
}

/** What was shot with the weapon or the ammunition `id`, in the period and under the filters of the `address`. */
export function useOwnStats(
  kind: 'weapon' | 'ammunition',
  props: { id: string; address: StatsAddress; onChange: (address: StatsAddress) => void },
) {
  const { address, onChange } = props
  const { file } = useBook()
  const idNow = useIdNow()
  const idsOf = useIdsOf()
  const results = useResults()
  const id = idNow(props.id)
  const its = useMemo(() => (g: ShotOnce) => idsOf[kind](g).includes(id), [idsOf, kind, id])
  const all = useMemo(() => newestFirst(file), [file])
  const of = useMemo(() => cutTo(all, its), [all, its])
  // from the catalogue it has everything
  const period = address.period ?? 'all'
  const filter = useStatsFilter({ of, idsOf, own: { kind, id }, period, address, onChange })
  const takes = (g: ShotOnce) => its(g) && filter.takes(g)
  const used = inPeriod(all, period, filter.day)
    .filter((s) => s.groups.some(takes))
    .map(
      (session): OwnSession => ({
        session,
        shots: session.groups.reduce((n, g) => n + (takes(g) ? shotsFired(g) : 0), 0),
      }),
    )
  const withShots = used.filter((s) => s.shots > 0)
  // as many as the figures count; those with velocities alone only where there are no others
  const listed = withShots.length > 0 ? withShots : used
  const isUsed = file.sessions.some((s) => s.groups.some(its))
  return {
    kind,
    idsOf,
    results,
    filter,
    isUsed,
    /** In all sessions, whatever the filter leaves. */
    shotsInAll: of.flatMap((s) => s.groups).reduce((n, g) => n + shotsFired(g), 0),
    /** What the printed page has of it. */
    printed: { listed, words: isUsed ? filter.words : undefined },
    /** Whether the names of the filters are there. */
    isNamed: results !== null || !filterKinds.some((k) => address[k]),
  }
}

type OwnStats = ReturnType<typeof useOwnStats>

/** Under the filter: how much, how well, where the hits lie, what else was used and when. A block without anything is left out. */
function Shown({ of }: { of: OwnStats }): ReactElement {
  const { kind, idsOf, results, filter, printed } = of
  const { file } = useBook()
  const { sessions, groups, chosen, linkTo } = filter
  const rows = useMemo(
    () => (results ? rowsOf(results, { sessions, groups, chosen }, idsOf) : []),
    [results, sessions, groups, chosen, idsOf],
  )
  const hits = useMemo(
    () => results && placedGroups(file.sessions, results.records, (g) => groups.has(g)),
    [file, results, groups],
  )
  const hasShots = sessions.length > 0
  return (
    <div className={hasShots ? 'results-grid' : undefined}>
      {hasShots && (
        <Stack gap="xl">
          <Figures sessions={sessions} />
          {!results && <CatalogueLoading />}
          {results && rows.length > 0 && <Disciplines {...{ rows, results }} left={filter} />}
          {results && <Sizes sessions={sessions} records={results.records} />}
          {results && hits && (
            <AllShots
              of={hits.placed}
              open={hits.open}
              records={results.records}
              faces={results.records.faces}
              byDistance
            />
          )}
        </Stack>
      )}
      <Stack gap="xl" className="results-sessions">
        <UsedWith kind={kind === 'weapon' ? 'ammunition' : 'weapon'} {...{ sessions, linkTo, idsOf }} />
        <SessionRows sessions={printed.listed} rows={rows} />
      </Stack>
    </div>
  )
}

/** The page under its title. One never used has only its `facts` and its `actions`. */
export function OwnRecord(props: {
  stats: OwnStats
  /** What it is, right under the title. */
  line: readonly (string | undefined)[]
  facts: ReactElement
  /** What the user keeps of it from time to time, under a title of its own. */
  section: { title: string; content: ReactElement } | undefined
  /** None for one that is deleted. */
  actions: ReactNode
}): ReactElement {
  const { stats, line, facts, section, actions } = props
  const { filter, printed, isUsed } = stats
  const details = useDetails()
  const { heading, link } = useSection(section?.title ?? '')
  const kept = section && (
    <>
      {heading}
      {section.content}
    </>
  )
  const t = useText()
  if (!isUsed)
    return (
      <>
        {kept}
        {kept && details.heading}
        {facts}
        {actions}
      </>
    )
  return (
    <>
      {/* the message once it is deleted, without its full stop */}
      {details.line([...line, !actions && t(`${stats.kind}.deleted`).replace(/\.$/, '')], section && [link])}
      {filter.bar}
      {(printed.listed.length === 0 && filter.nothing) || <Shown of={stats} />}
      {kept}
      {details.heading}
      {facts}
      {actions}
    </>
  )
}
