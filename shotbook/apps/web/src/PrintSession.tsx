/** A session on paper: a score sheet, first the numbers by stage, then its targets. */
import { Table, Text, Title } from '@mantine/core'
import { findById } from '@rangefoundry/range-catalog'
import {
  aboutText,
  forSizes,
  outOf,
  PaperTarget,
  paperView,
  resultNames,
  resultNotes,
  ringTexts,
  scoreTexts,
  shown,
  shownPair,
  shownTo,
  useText,
  VelocityStats,
} from '@rangefoundry/range-ui'
import { type Group, type Session, shotsFired } from '@rangefoundry/session-model'
import {
  awaitsScore,
  countedShots,
  type DisciplineResult,
  groupTotal,
  readsLow,
  type Score,
  type StageResult,
  sessionResults,
  sessionStats,
} from '@rangefoundry/session-stats'
import { Fragment, type ReactElement, type ReactNode } from 'react'
import { useBook } from './book.tsx'
import type { GroupResult } from './group-result.ts'
import {
  commonKeys,
  Head,
  leastPage,
  type MainValue,
  Note,
  noteHeight,
  onlyTexts,
  printKeys,
  Setup,
  type SetupValues,
  useDifference,
  useDrawnWith,
  useGroupValues,
  useResults,
} from './print-parts.tsx'
import { useScoring } from './scoring.ts'
import { useSettings } from './settings.tsx'
import type { SetupWord } from './setup-text.ts'

const none = '–'

/** A group with all that a page of its session says of it. */
interface Sheet {
  group: Group
  result: GroupResult
  values: SetupValues
}

interface Column {
  label: string
  of: (sheet: Sheet) => string | undefined
}

/** The values of the groups that stand in columns: those that one of them has. The mean radius and the sides only where there are no scores, which need their room. */
function useColumns(sheets: readonly Sheet[], hasScores: boolean): Column[] {
  const t = useText()
  const { display: d } = useSettings()
  const columns: (Column | false)[] = [
    {
      label: t('stat.extremeSpread'),
      of: ({ result: { stats } }) =>
        stats.extremeSpread &&
        aboutText(shown('length', forSizes(d, stats.measured), stats.extremeSpread.length), stats.estimated),
    },
    !hasScores && {
      label: t('stat.meanRadius'),
      of: ({ result: { stats } }) =>
        stats.meanRadius &&
        aboutText(shown('length', forSizes(d, stats.measured), stats.meanRadius.length), stats.estimated),
    },
    !hasScores && {
      label: t('stat.size'),
      of: ({ result: { stats } }) =>
        stats.width &&
        stats.height &&
        aboutText(
          shownPair('length', forSizes(d, stats.measured), stats.width.length, stats.height.length),
          stats.estimated,
        ),
    },
    {
      label: t('stat.velocityMean'),
      of: ({ result: { stats } }) => stats.velocity && shown('velocity', d, stats.velocity.mean),
    },
    {
      label: t('stat.sd'),
      of: ({ result: { stats } }) =>
        stats.velocity?.standardDeviation === undefined
          ? undefined
          : shownTo('velocity', d, stats.velocity.standardDeviation, 1),
    },
  ]
  return columns.filter((c): c is Column => c !== false && sheets.some((s) => c.of(s) !== undefined))
}

/** The scores of the shots that count, in the order they were fired, then a 0 for each miss: they add up to that of the group. */
function Hits({ sheet: { group, result } }: { sheet: Sheet }): ReactElement {
  const { display } = useSettings()
  const { scores, countsTenths, stats } = result
  const face = findById(useScoring().faces ?? [], group.faceId ?? '')
  if (!scores) return <>{countedShots(stats)}</>
  const texts = [
    ...scores.flatMap((score, i) =>
      group.shots[i]?.excluded || face?.bulls?.[score.bull ?? -1]?.sighter
        ? []
        : [ringTexts(score, countsTenths, display).counted],
    ),
    ...Array.from({ length: stats.missCount }, () => '0'),
  ]
  return (
    <div className="print-hits">
      {/* ten in a line, or five where ten have no room */}
      {Array.from({ length: Math.ceil(texts.length / 5) }, (_, five) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: shots have no id; their order is their identity
        <Fragment key={five}>
          <div>
            {texts.slice(five * 5, five * 5 + 5).map((text, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: as above
              <span key={i}>{text}</span>
            ))}
          </div>
          {five % 2 === 1 && <br />}
        </Fragment>
      ))}
    </div>
  )
}

/** The cells of a score: as it counts, out of `max` where there is one, and its tenths beside whole rings; tenths from `estimated` places are about so. */
function ScoreCells(props: {
  score: Score | undefined
  text?: string | undefined
  hasTenths: boolean
  estimated?: number | boolean | undefined
}): ReactElement {
  const { score, text, hasTenths, estimated } = props
  const { display } = useSettings()
  const texts = score && scoreTexts(score, display)
  return (
    <>
      <Table.Td>{text ?? (texts ? aboutText(texts.counted, score.countsTenths && estimated) : none)}</Table.Td>
      {hasTenths && <Table.Td>{texts?.tenths && aboutText(texts.tenths, estimated)}</Table.Td>}
    </>
  )
}

/** The columns of the table after the group and its shots. */
interface Layout {
  columns: readonly Column[]
  hasScores: boolean
  hasTenths: boolean
}

/** One group in a row, and under its name what differs from the others and the shots that do not count. */
function SheetRow(props: {
  sheet: Sheet
  /** What of the setup is not said above. */
  keys: readonly SetupWord[]
  layout: Layout
}): ReactElement {
  const { sheet, keys, layout } = props
  const { group, result, values } = sheet
  const t = useText()
  const difference = useDifference()
  const scoring = useScoring()
  const { excludedCount, sighterCount, missCount } = result.stats
  const about = onlyTexts([
    keys.length > 0 && difference(values, keys),
    // else a 0 stands among the shots
    missCount > 0 && !result.scores && t('stat.misses', { n: missCount }),
    excludedCount > 0 && t('stat.excludedCount', { n: excludedCount }),
    sighterCount > 0 && t('stat.sighters', { n: sighterCount }),
  ])
  return (
    <Table.Tr>
      <Table.Th scope="row">
        {group.name || t('group.unnamed')}
        {about.length > 0 && <small>{about.join(' · ')}</small>}
      </Table.Th>
      <Table.Td>
        <Hits sheet={sheet} />
      </Table.Td>
      {layout.hasScores && (
        <ScoreCells
          score={groupTotal(group, scoring)}
          hasTenths={layout.hasTenths}
          estimated={result.stats.estimated}
        />
      )}
      {layout.columns.map(({ label, of }) => (
        <Table.Td key={label}>{of(sheet) ?? none}</Table.Td>
      ))}
    </Table.Tr>
  )
}

/** The sum of a stage or a result, in a row of its own under `name`. */
function SumRow(props: {
  of: DisciplineResult | StageResult
  name: ReactNode
  kind: 'stage' | 'total'
  layout: Layout
}): ReactElement {
  const { of, name, kind, layout } = props
  const t = useText()
  const { display } = useSettings()
  return (
    <Table.Tr className={`print-${kind}`}>
      <Table.Th colSpan={2} scope={kind === 'stage' ? 'rowgroup' : 'row'}>
        {name}
      </Table.Th>
      <ScoreCells score={of.score} text={outOf(of, display, t)} hasTenths={layout.hasTenths} estimated={of.estimated} />
      {layout.columns.length > 0 && <Table.Td colSpan={layout.columns.length} />}
    </Table.Tr>
  )
}

/** The name of what follows, across the table. */
const NameRow = ({ name, layout }: { name: string | undefined; layout: Layout }): ReactElement => (
  <Table.Tr className="print-name">
    <Table.Th colSpan={layout.columns.length + 2 + Number(layout.hasScores) + Number(layout.hasTenths)}>
      {name}
    </Table.Th>
  </Table.Tr>
)

/** The groups that stand and are drawn together: those of a stage, or without a score those on one face. */
interface Part {
  stage?: StageResult
  sheets: Sheet[]
}

/** A stage of several with its sum, and under it its groups. */
function StageRows(props: {
  stage: StageResult
  sheets: readonly Sheet[]
  keys: readonly SetupWord[]
  layout: Layout
}) {
  const { stage, sheets, keys, layout } = props
  const face = nameIn(useScoring().faces)(stage.faceId)
  // it says its face, if all are on that one
  const own = sheets.every((s) => s.values.faceId === face) ? keys.filter((key) => key !== 'faceId') : keys
  const name = (
    <>
      {stage.names.join(', ') || face} {stage.names.length > 0 && keys.includes('faceId') && <small>{face}</small>}
    </>
  )
  return (
    <>
      <SumRow of={stage} name={name} kind="stage" layout={layout} />
      {sheets.map((sheet) => (
        <SheetRow key={sheet.group.id} {...{ sheet, layout }} keys={own} />
      ))}
    </>
  )
}

/** The names of the columns. */
function ScoresHead({ columns, hasScores, hasTenths }: Layout): ReactElement {
  const t = useText()
  const labels = [t('group.title'), t('stat.shots'), hasScores && t('stat.score'), hasTenths && t('score.inTenths')]
  return (
    <Table.Thead>
      <Table.Tr>
        {onlyTexts([...labels, ...columns.map((c) => c.label)]).map((label) => (
          <Table.Th key={label} scope="col">
            {label}
          </Table.Th>
        ))}
      </Table.Tr>
    </Table.Thead>
  )
}

/** Gives the name of an entry of `all`, which may not be there yet. */
const nameIn = (all: readonly { id: string; name: string }[] | undefined) => (id: string) =>
  findById(all ?? [], id)?.name ?? id

/** The table of a session: each result with its stages, their groups and their sums, then the groups without a score. */
function Scores(props: {
  results: readonly DisciplineResult[]
  /** The parts of each of `results`, and of the groups without a score. */
  parts: ReadonlyMap<DisciplineResult | undefined, readonly Part[]>
  /** What of the setup is not the same for all. */
  keys: readonly SetupWord[]
  /** Whether a group has no score yet, as what it is shot with is not confirmed. */
  waits: (group: Group) => boolean
}): ReactElement {
  const { results, parts, keys, waits } = props
  const t = useText()
  const { display } = useSettings()
  const scoring = useScoring()
  const names = resultNames(
    results,
    { disciplineName: nameIn(scoring.disciplines), faceName: nameIn(scoring.faces) },
    t,
  )
  const sheets = [...parts.values()].flat().flatMap((p) => p.sheets)
  const hasScores = results.length > 0
  const hasTenths =
    hasScores &&
    sheets.some(({ group }) => {
      const total = groupTotal(group, scoring)
      return total !== undefined && scoreTexts(total, display).tenths !== undefined
    })
  const layout = { columns: useColumns(sheets, hasScores), hasScores, hasTenths }
  const rowOf = (sheet: Sheet) => <SheetRow key={sheet.group.id} {...{ sheet, keys, layout }} />
  const others = (parts.get(undefined) ?? []).flatMap((p) => p.sheets)
  const [rest, open] = [others.filter((s) => !waits(s.group)), others.filter((s) => waits(s.group))]
  // else the sum below says it alone
  const isNamed = results.filter((r) => parts.get(r)?.length).length > 1
  return (
    <Table className="print-scores">
      <ScoresHead {...layout} />
      {results.map((result, i) => {
        const own = parts.get(result) ?? []
        const notes = resultNotes(result, t)
        const sum = (
          <>
            {results.length > 1 ? names[i] : t('print.total')}
            {notes.length > 0 && <small>{notes.join(' · ')}</small>}
          </>
        )
        return (
          <Table.Tbody key={names[i]}>
            {isNamed && own.length > 0 && <NameRow name={names[i]} layout={layout} />}
            {own.map(({ stage, sheets: its }) =>
              stage && own.length > 1 ? (
                <StageRows key={`${stage.names.join()} ${stage.faceId}`} {...{ stage, keys, layout }} sheets={its} />
              ) : (
                its.map(rowOf)
              ),
            )}
            <SumRow of={result} name={sum} kind="total" layout={layout} />
          </Table.Tbody>
        )
      })}
      {open.length > 0 && (
        <Table.Tbody>
          <NameRow name={t('score.waiting', { n: open.length })} layout={layout} />
          {open.map(rowOf)}
        </Table.Tbody>
      )}
      {rest.length > 0 && (
        <Table.Tbody>
          {hasScores && <NameRow name={t('score.none')} layout={layout} />}
          {rest.map(rowOf)}
        </Table.Tbody>
      )}
    </Table>
  )
}

/** How wide each of `n` pictures gets, mm: two, three or from seven on four beside each other. Those four are somewhat smaller where that keeps all of them on the first page, below `above` mm. */
function pictureSize(n: number, above: number): number {
  if (n < 3) return 87
  if (n < 7) return 57
  // its name, and the room between two
  const fitting = (leastPage - above) / Math.ceil(n / 4) - 6.5
  return fitting < 36 ? 42 : Math.min(fitting, 42)
}

/** About how high the page of a session is above its targets, mm. */
function heightAbove(session: Session, results: readonly DisciplineResult[]): number {
  const lines = session.groups.reduce((n, g) => n + Math.max(1, Math.ceil(shotsFired(g) / 10)), 0)
  const sums = results.reduce((n, r) => n + 1 + (r.stages.length > 1 ? r.stages.length : 0), 0)
  const speeds = session.groups.some((g) => g.velocities?.length) ? 30 : 0
  // the head, the setup and the names of the columns
  return 42 + lines * 4.6 + sums * 6 + speeds + noteHeight(session)
}

/** The targets, those of a part each with the same part of the target as large as in the others, so that they can be compared. */
function Targets({ parts, above }: { parts: readonly Part[]; above: number }): ReactElement | null {
  const t = useText()
  const { display } = useSettings()
  const scoring = useScoring()
  const drawnWith = useDrawnWith()
  const drawn = parts.map(({ sheets }) => sheets.filter((s) => s.group.shots.length > 0))
  const n = drawn.flat().length
  if (n === 0) return null
  const size = pictureSize(n, above)
  return (
    <div className="print-targets" style={{ gridTemplateColumns: `repeat(auto-fill, ${size}mm)` }}>
      {drawn.flatMap((sheets) => {
        const own = sheets.map(({ group, result }) => ({ group, result, ...drawnWith(group, result) }))
        // of several holes the largest
        const hole = Math.max(...own.map((o) => o.hole ?? 0))
        const view = paperView(
          sheets.map((s) => s.group),
          { face: own[0]?.face, hole },
        )
        return own.map(({ group, result: { stats }, ...target }) => {
          const total = groupTotal(group, scoring)
          const spread = stats.extremeSpread
          return (
            <figure key={group.id}>
              <figcaption>
                <b>{group.name || t('group.unnamed')}</b>{' '}
                <span>
                  {total
                    ? aboutText(scoreTexts(total, display).counted, total.countsTenths && stats.estimated)
                    : spread &&
                      aboutText(shown('length', forSizes(display, stats.measured), spread.length), stats.estimated)}
                </span>
              </figcaption>
              <PaperTarget
                {...{ display, view, size }}
                {...target}
                label={group.name || t('group.unnamed')}
                shots={group.shots}
                stats={stats}
                plain={size <= 42}
              />
            </figure>
          )
        })
      })}
    </div>
  )
}

/** The result that the page is about: that of its only discipline, or its only scores; not a sum so far, which stands in the table with what it is from. */
function useMain(results: readonly DisciplineResult[]): MainValue | undefined {
  const t = useText()
  const { display } = useSettings()
  const { disciplines = [] } = useScoring()
  const [only, ...others] = results.filter((r) => r.stageOf === undefined)
  const value = only && others.length === 0 && only.waiting === 0 ? outOf(only, display, t) : undefined
  if (!only || value === undefined) return undefined
  const tenths = only.score && scoreTexts(only.score, display).tenths
  const name = findById(disciplines, only.disciplineId ?? '')?.name
  return { value, of: [name ?? t('stat.score'), tenths && `${tenths} ${t('score.inTenths')}`] }
}

export function SessionPages(props: { session: Session; title: string; withLoad: boolean }): ReactElement {
  const { session, title, withLoad } = props
  const t = useText()
  const { display } = useSettings()
  const { file } = useBook()
  const records = useScoring()
  const valuesOf = useGroupValues(withLoad)
  const { groups } = session
  const groupResults = useResults(session, groups)
  const isThere = records.faces && records.disciplines
  const { results, scored, waiting } = isThere
    ? sessionResults(file, session, records)
    : { results: [], scored: 0, waiting: 0 }
  const main = useMain(results)
  const sheets = groups.flatMap((group, i): Sheet[] => {
    const result = groupResults[i]
    return result ? [{ group, result, values: valuesOf(session, group) }] : []
  })
  const sheetsOf = (ids: readonly string[]) => ids.flatMap((id) => sheets.find((s) => s.group.id === id) ?? [])
  // a stage that counts for a discipline of its own too stands there with its sum alone
  const parts = new Map<DisciplineResult | undefined, Part[]>(
    results.map((r) => [
      r,
      r.stageOf === undefined ? r.stages.map((stage) => ({ stage, sheets: sheetsOf(stage.groups) })) : [],
    ]),
  )
  const inStage = new Set(results.flatMap((r) => r.stages.flatMap((s) => s.groups)))
  const others = sheets.filter((s) => !inStage.has(s.group.id))
  parts.set(
    undefined,
    [...Map.groupBy(others, (s) => s.group.faceId)].map(([, its]) => ({ sheets: its })),
  )
  const common = commonKeys(sheets.map((s) => s.values))
  const [first] = sheets
  const low = results.length === 0 && groupResults.some((r) => readsLow(r.stats.shotCount))
  return (
    <>
      <Head session={session} title={title} main={main} />
      {first && <Setup of={first.values} keys={common} />}
      {sheets.length > 0 && (
        <Scores
          {...{ results, parts }}
          keys={printKeys.filter((key) => !common.includes(key))}
          waits={(g) => awaitsScore(file, session, g, records)}
        />
      )}
      {scored > 0 && scored + waiting < groups.length && (
        <Text size="xs">{`${t('stat.score')} ${t('sessions.scoreIn', { n: scored, all: groups.length })}`}</Text>
      )}
      {low && <Text size="xs">{t('stat.readsLow')}</Text>}
      {groups.some((g) => g.velocities?.length) && (
        <section className="print-values">
          <Title order={2}>{t('session.allVelocities')}</Title>
          <VelocityStats stats={sessionStats(session, undefined, records.faces)} display={display} />
        </section>
      )}
      <Note session={session} />
      <Targets parts={[...parts.values()].flat()} above={heightAbove(session, results)} />
    </>
  )
}
