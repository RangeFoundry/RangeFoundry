/** The page of one weapon, ammunition, cartridge or target face: what was shot with it or on it, in any discipline and without one, and then what is known of it. */
import { Stack } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import { useText } from '@rangefoundry/range-ui'
import {
  currentFaceId,
  newestFirst,
  type Session,
  type ShotbookFile,
  type Group as ShotOnce,
  shotsFired,
} from '@rangefoundry/session-model'
import { cutTo, filterKinds, isOf, placedGroups } from '@rangefoundry/session-stats'
import { type ReactElement, type ReactNode, useMemo } from 'react'
import { AllShots } from './AllShots.tsx'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { useDetails, useSection } from './DetailsLine.tsx'
import { useIdNow } from './listed-ammunition.ts'
import { inPeriod } from './period.ts'
import { Disciplines, Figures, type Row, rowsOf, Sizes } from './RecordStats.tsx'
import { type Results, useResults } from './Results.tsx'
import { SessionRows } from './SessionRows.tsx'
import { useIdsOf, useStatsFilter } from './StatsFilter.tsx'
import type { StatsAddress } from './stats-address.ts'
import { UsedWith, UsedWithBoth } from './UsedWith.tsx'

/** The kinds of records with such a page. */
type Kind = 'weapon' | 'ammunition' | 'cartridge' | 'face'

/** The face a group counts for: an edit gives an own one another id, and its groups keep the one before. */
export const faceNow = (file: ShotbookFile, { faceId }: ShotOnce): string | undefined =>
  faceId === undefined ? undefined : currentFaceId(file, faceId)

/** A session, and how many of its shots are of the page and left by its filter. */
export interface OwnSession {
  session: Session
  shots: number
}

/** What was shot with the record `id`, or on it, in the period and under the filters of the `address`. */
export function useOwnStats(
  kind: Kind,
  props: { id: string; address: StatsAddress; onChange: (address: StatsAddress) => void },
) {
  const { address, onChange } = props
  const { file } = useBook()
  const idNow = useIdNow()
  const idsOf = useIdsOf()
  const results = useResults()
  const id = idNow(props.id)
  const its = useMemo(
    () => (g: ShotOnce) => (kind === 'face' ? faceNow(file, g) === id : idsOf[kind](g).includes(id)),
    [file, idsOf, kind, id],
  )
  const all = useMemo(() => newestFirst(file), [file])
  const of = useMemo(() => cutTo(all, its), [all, its])
  // from the catalogue it has everything
  const period = address.period ?? 'all'
  const filter = useStatsFilter({ of, idsOf, ...(kind !== 'face' && { own: { kind, id } }), period, address, onChange })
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
    id,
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

export type OwnStats = ReturnType<typeof useOwnStats>

/** The disciplines left. That of a face counts as on its own page, also what was shot on its other faces: a result is of all of them. */
function useRows({ kind, idsOf, results, filter }: OwnStats): Row[] {
  const { file } = useBook()
  const { sessions, groups, chosen, period, day } = filter
  return useMemo(() => {
    if (!results) return []
    if (kind !== 'face') return rowsOf(results, { sessions, groups, chosen }, idsOf)
    const inAll = inPeriod(file.sessions, period, day).flatMap((s) => s.groups)
    const shown = new Set(inAll.filter((g) => isOf(g, chosen, idsOf)))
    // a choice of the discipline may have another face
    return rowsOf(results, { sessions, groups: shown, chosen }, idsOf).filter((row) =>
      row.shots.some((s) => s.groups.some((g) => groups.has(g))),
    )
  }, [kind, file, results, sessions, groups, chosen, period, day, idsOf])
}

/** Where the hits lie; on the page of a cartridge only those without a discipline, as the others have a picture on the page of theirs. */
export function Hits(props: { of: OwnStats; onPaper?: boolean } & Pick<Results, 'records'>): ReactElement {
  const { of, records, onPaper = false } = props
  const { kind, id, filter } = of
  const t = useText()
  const { file } = useBook()
  const { groups } = filter
  const isFree = kind === 'cartridge'
  const { placed, open } = useMemo(
    () => placedGroups(file.sessions, records, (g) => groups.has(g) && !(isFree && g.disciplineId !== undefined)),
    [file, records, groups, isFree],
  )
  return (
    <AllShots
      of={placed}
      open={open}
      records={records}
      faces={records.faces}
      byDistance
      onPaper={onPaper}
      {...(kind === 'face' && { onFace: id })}
      {...(isFree && { title: `${t('session.noDiscipline')}: ${t('position.title')}` })}
    />
  )
}

/** Whether the discipline of a row has a face besides the one its page is of: by its rules, or by the shots it counts. */
function hasOtherFace({ id, choice, shots }: Row, groups: ReadonlySet<ShotOnce>, records: Results['records']): boolean {
  const targets = findById(records.disciplines, id)?.targets.filter((x) => x.choice === choice) ?? []
  return new Set(targets.map((x) => x.faceId)).size > 1 || shots.some((s) => s.groups.some((g) => !groups.has(g)))
}

/** The blocks that need the catalogue; on the page of a face its hits come first. */
function Shot({ of, rows, results }: { of: OwnStats; rows: readonly Row[]; results: Results }): ReactElement {
  const t = useText()
  const { kind, filter } = of
  const { sessions, groups, linkTo } = filter
  const { records } = results
  const isMore = kind === 'face' && rows.some((row) => hasOtherFace(row, groups, records))
  const disciplines = rows.length > 0 && (
    <Disciplines {...{ rows, results }} left={filter} note={isMore ? t('stats.allFaces') : undefined} />
  )
  if (kind === 'face')
    return (
      <>
        <Hits {...{ of, records }} />
        {disciplines}
      </>
    )
  return (
    <>
      {disciplines}
      <Sizes {...{ sessions, records }} linkTo={kind === 'cartridge' ? undefined : linkTo} />
      <Hits {...{ of, records }} />
    </>
  )
}

/** What else was used: nothing on the page of a face. */
function Used({ of: { kind, idsOf, filter } }: { of: OwnStats }): ReactElement | null {
  const { sessions, linkTo } = filter
  if (kind === 'face') return null
  if (kind === 'cartridge') return <UsedWithBoth {...{ sessions, linkTo, idsOf }} />
  return <UsedWith kind={kind === 'weapon' ? 'ammunition' : 'weapon'} {...{ sessions, linkTo, idsOf }} />
}

/** Under the filter: how much, how well, where the hits lie, what else was used and when. A block without anything is left out. */
function Shown({ of }: { of: OwnStats }): ReactElement {
  const { results, filter, printed } = of
  const { sessions } = filter
  const rows = useRows(of)
  const hasShots = sessions.length > 0
  return (
    <div className={hasShots ? 'results-grid' : undefined}>
      {hasShots && (
        <Stack gap="xl">
          <Figures sessions={sessions} />
          {results ? <Shot {...{ of, rows, results }} /> : <CatalogueLoading />}
        </Stack>
      )}
      <Stack gap="xl" className="results-sessions">
        <Used of={of} />
        <SessionRows sessions={printed.listed} rows={rows} groups={filter.groups} />
      </Stack>
    </div>
  )
}

/** The page under its title. One never used has only its `facts` and its `actions`. */
export function OwnRecord(props: {
  stats: OwnStats
  /** What it is, right under the title. */
  line?: readonly (string | undefined)[]
  facts: ReactElement
  /** What the user keeps of it from time to time, under a title of its own. */
  section?: { title: string; content: ReactElement } | undefined
  /** None for a weapon or an ammunition that is deleted. */
  actions?: ReactNode
}): ReactElement {
  const { stats, line = [], facts, section, actions } = props
  const { kind, filter, printed, isUsed } = stats
  const isDeleted = !actions && (kind === 'weapon' || kind === 'ammunition')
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
      {details.line([...line, isDeleted && t(`${kind}.deleted`).replace(/\.$/, '')], section && [link])}
      {filter.bar}
      {(printed.listed.length === 0 && filter.nothing) || <Shown of={stats} />}
      {kept}
      {details.heading}
      {facts}
      {actions}
    </>
  )
}
