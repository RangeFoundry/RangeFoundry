import { Paper, SimpleGrid, Stack, Switch, Table, Text, VisuallyHidden } from '@mantine/core'
import { formatNumber, formatQuantity } from '@rangefoundry/locale-format'
import {
  type Cell,
  compare,
  type DisciplineResult,
  type Metric,
  onlyDifferences,
  type Row,
  readsLow,
  type StrayShot,
  type Summary,
} from '@rangefoundry/session-stats'
import { addEnglish, enCompare, type TextKey, type Translate } from '@rangefoundry/shotbook-texts'
import { Fragment, type ReactElement, type ReactNode, useState } from 'react'
import { fixedColumn } from './fixed-column.ts'
import { aboutText, colon, type Display, forSizes, scoreText, scoreTexts, shownTo, signed } from './format.ts'
import { useText } from './text.ts'

addEnglish(enCompare)

/** One compared group or session; the first is baseline A. */
export interface Subject {
  label: string
  summary: Summary
  /** Its complete result, where all of them have one in the same discipline. */
  result?: Pick<DisciplineResult, 'score' | 'max'> | undefined
  /** Its score is from the hole of an event while a cartridge waits to be confirmed. */
  cartridgeOpen?: boolean
  /** Each distance its groups lack is suggested, and only has to be confirmed. */
  distanceOpen?: boolean
  /** None of its groups can be worked out, which the caller says. */
  failed?: boolean
}

export interface CompareGridProps {
  /** 2 to 4 subjects, baseline A first. */
  subjects: readonly Subject[]
  display: Display
  /** The stray shots that shown differences rest on or that make a value much larger, by the index of their subject. */
  strays?: readonly StrayShot[] | undefined
  /** One more line of how the values are worked out. */
  note?: string | undefined
  /** A line below the answer, where the subjects are of different days. */
  days?: string | undefined
  /** Stands between what the shots can tell and the values, or to their right. */
  picture?: ReactNode
  isBeside?: boolean
  /** On paper: how it is worked out is open, and there is no switch. */
  onPaper?: boolean
}

const names = {
  shotCount: 'stat.shots',
  score: 'stat.pointsPerShot',
  scoreTenths: 'stat.pointsPerShot',
  extremeSpread: 'stat.extremeSpread',
  meanRadius: 'stat.meanRadius',
  cep: 'stat.cep',
  velocityMean: 'stat.velocityMean',
  velocitySd: 'stat.velocitySd',
  velocityEs: 'stat.velocityEs',
} as const satisfies Readonly<Record<Metric, TextKey>>

/** What a difference in each tested value means, below A and above it. */
const directions = {
  cep: ['compare.cep.less', 'compare.cep.more'],
  velocityMean: ['compare.velocityMean.less', 'compare.velocityMean.more'],
  velocitySd: ['compare.velocitySd.less', 'compare.velocitySd.more'],
} as const satisfies Partial<Record<Metric, readonly [less: TextKey, more: TextKey]>>

const isTested = (m: Metric): m is keyof typeof directions => m in directions

const quantity = { angle: 'correction', length: 'length', velocity: 'velocity' } as const

/** What stands behind the name of a row: sizes in the length or the correction unit, velocities in the velocity unit, a score in tenths as such; none for a count. */
function unitOf({ kind, metric }: Pick<Row, 'kind' | 'metric'>, d: Display, t: Translate): string {
  if (metric === 'scoreTenths') return t('score.inTenths')
  return kind === 'count' ? '' : d.units[quantity[kind]].symbol
}

/** A value of a row in its unit, without the symbol; a count as it is, points per shot to the hundredth. */
function valueText({ kind, metric }: Row, d: Display, x: number): string {
  if (kind === 'count') return formatNumber(x, metric === 'shotCount' ? 0 : 2, d.language)
  if (metric === 'velocitySd') return formatNumber(d.units.velocity.fromSi(x), 1, d.language)
  return formatQuantity(quantity[kind], d.units, x, d.language)
}

/** The value of a cell, or the size on the target of a group without a distance: where the row has another unit, its own stands below it, so that the column stays narrow and both are in view. */
function CellValue({ row, d, cell }: { row: Row; d: Display; cell: Cell }): ReactElement {
  const { value, length, estimated } = cell
  if (value !== undefined) return <>{aboutText(valueText(row, d, value), estimated)}</>
  if (length === undefined) return <>–</>
  const { kind } = row
  return (
    <>
      {aboutText(valueText({ ...row, kind: 'length' }, d, length), estimated)}
      {kind !== 'length' && (
        <>
          {' '}
          <Text span inherit display="block">
            {d.units.length.symbol}
          </Text>
        </>
      )}
    </>
  )
}

/** A line at its start too, so that a meaningful difference shows without the colour. */
const shadeOf = (cell: Cell | undefined) => ({
  ...(cell?.meaningful && {
    background: 'var(--mantine-primary-color-light)',
    borderInlineStart: '3px solid var(--mantine-primary-color-filled)',
  }),
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'nowrap' as const,
})

/** The difference to A with its sign, in the unit of its row. */
function Delta({ row, cell, d }: { row: Row; cell: Cell | undefined; d: Display }): ReactElement {
  const t = useText()
  if (cell?.delta === undefined) return <>–</>
  return (
    <>
      {signed(valueText(row, d, cell.delta))}
      {cell.meaningful && <VisuallyHidden> {t('compare.meaningful')}</VisuallyHidden>}
    </>
  )
}

/** The rows with a value to show for the points; `inTenths`: all that have points count tenths, so the whole rings are left out, else the tenths stand small below them. */
function rowsOf(subjects: readonly Subject[]): { all: Row[]; inTenths: boolean } {
  const summaries = subjects.map((s) => s.summary)
  const inTenths = summaries.every((s) => s.score === undefined || s.countsTenths === true)
  const all = compare(summaries).filter(({ metric, cells }) =>
    metric === 'score' ? !inTenths : metric !== 'scoreTenths' || cells.some((c) => c.value !== undefined),
  )
  return { all, inTenths }
}

/** The size of the names of the rows, smaller beside four: sizes of 100 mm and more fit a phone 360 px wide. */
const nameSize = (subjects: readonly Subject[]) =>
  subjects.length > 3 ? 'clamp(0.75rem, 3.3vw, 0.8125rem)' : 'clamp(0.75rem, 3.75vw, 0.875rem)'

/** The difference to A under a value, of more than two. */
const DeltaBelow = ({ children }: { children: ReactNode }): ReactElement => (
  <Text fz="clamp(0.75rem, 3.5vw, 0.875rem)" c="dimmed" component="span" display="block">
    {children}
  </Text>
)

/** The values of a metric: the unit beside its name, so the columns fit a phone 320 px wide; the difference of two subjects in a column of its own, of more under each value. */
function MetricRow(props: { row: Row; subjects: readonly Subject[]; d: Display; inTenths: boolean }): ReactElement {
  const { row, subjects, d, inTenths } = props
  // smaller, as it only stands by the row above
  const minor = row.metric === 'scoreTenths' && !inTenths
  const t = useText()
  const two = subjects.length === 2
  const unit = unitOf(row, d, t)
  return (
    <Table.Tr {...(minor && { fz: 'xs', c: 'dimmed' })}>
      <Table.Th scope="row" pl={0} fz={nameSize(subjects)} style={fixedColumn}>
        {/* two lines at most: the name, then its unit */}
        <Text span inherit style={{ whiteSpace: 'nowrap' }}>
          {t(names[row.metric])}
        </Text>
        {unit && (
          <>
            {' '}
            <Text span inherit style={{ whiteSpace: 'nowrap' }}>
              ({unit})
            </Text>
          </>
        )}
      </Table.Th>
      {row.cells.map((c, i) => (
        <Table.Td key={subjects[i]?.label} style={shadeOf(two ? undefined : c)}>
          <Text span inherit fw={minor ? 400 : 700}>
            <CellValue {...{ row, d }} cell={c} />
          </Text>
          {!two && c.delta !== undefined && (
            <DeltaBelow>
              <Delta row={row} cell={c} d={d} />
            </DeltaBelow>
          )}
        </Table.Td>
      ))}
      {two && (
        <Table.Td style={shadeOf(row.cells[1])}>
          <Delta row={row} cell={row.cells[1]} d={d} />
        </Table.Td>
      )}
    </Table.Tr>
  )
}

/** The sums of all subjects out of the most there can be, a row like those of the metrics. */
function SumRow({ subjects, d }: { subjects: readonly Subject[]; d: Display }): ReactElement | null {
  const t = useText()
  const [a] = subjects
  const max = a?.result?.max
  const scores = subjects.flatMap(({ result }) => (result?.score && result.max === max ? [result.score] : []))
  if (max === undefined || scores.length < subjects.length) return null
  const inTenths = scores.every((s) => s.countsTenths)
  const values = scores.map((s) => (inTenths ? (s.tenths ?? s.rings) : s.rings))
  const deltas = values.map((x) => signed(scoreText(x - (values[0] ?? 0), d, inTenths)))
  const two = subjects.length === 2
  return (
    <Table.Tr>
      <Table.Th scope="row" pl={0} fz={nameSize(subjects)} style={fixedColumn}>
        <Text span inherit style={{ whiteSpace: 'nowrap' }}>
          {t('stat.score')}
        </Text>{' '}
        <Text span inherit style={{ whiteSpace: 'nowrap' }}>
          ({t('compare.of', { max: scoreText(max, d, inTenths) })})
        </Text>
      </Table.Th>
      {scores.map((s, i) => (
        <Table.Td key={subjects[i]?.label} style={shadeOf(undefined)}>
          <Text span inherit fw={700}>
            {scoreTexts(s, d).counted}
          </Text>
          {!two && i > 0 && <DeltaBelow>{deltas[i]}</DeltaBelow>}
        </Table.Td>
      ))}
      {two && <Table.Td style={shadeOf(undefined)}>{deltas[1]}</Table.Td>}
    </Table.Tr>
  )
}

/** Whether one has only shots and the other only velocities, so no number of shots makes them comparable. */
function nothingShared(a: Summary, b: Summary): boolean {
  const [shotsA, shotsB] = [a.shotCount.value > 0, b.shotCount.value > 0]
  const [speedsA, speedsB] = [(a.velocityCount ?? 0) > 0, (b.velocityCount ?? 0) > 0]
  return shotsA !== shotsB && speedsA !== speedsB && shotsA !== speedsA
}

/** Whether the shots of `s` would give it a size to compare, had each group its distance. */
const hasSize = (s: Summary) => s.cep !== undefined || s.noDistance === true

/** Whether one of `both` is so, which is why no size of them is tested. */
const isWhy = (both: readonly Summary[], is: (s: Summary) => boolean) => both.some(is) && both.every(hasSize)

/** What the tests say of subject `i` against A: the names of the metrics by their outcome. */
function outcomeOf(t: Translate, rows: readonly Row[], subjects: readonly Subject[], i: number) {
  const [a, s] = [subjects[0], subjects[i]]
  const metricsWhere = (is: (c: Cell) => boolean | undefined) =>
    rows.filter((r) => is(r.cells[i] ?? {})).map((r) => t(names[r.metric]))
  const few = metricsWhere((c) => c.tooFew)
  const differs = rows.flatMap((r) => {
    const { meaningful, delta = 0 } = r.cells[i] ?? {}
    if (!meaningful) return []
    return isTested(r.metric) ? [t(directions[r.metric][delta < 0 ? 0 : 1])] : []
  })
  const same = metricsWhere((c) => c.meaningful === false && !c.tooFew)
  const equal = metricsWhere((c) => c.noSpread)
  const untested = few.length + differs.length + same.length + equal.length === 0
  const apart = untested && a !== undefined && s !== undefined && nothingShared(a.summary, s.summary)
  const both = a && s ? [a.summary, s.summary] : []
  const lacksDistance = isWhy(both, (x) => x.noDistance === true)
  const isEstimated = isWhy(both, (x) => x.estimated !== undefined)
  // nothing tested at all is too few shots as well, a CEP takes two, unless only a distance is missing or places are estimated
  // where the size could be told or there is none, the lines say which values could not
  const isFew = few.length > 0 && (same.length === 0 || few.includes(t(names.cep)))
  const unclear = differs.length === 0 && (isFew || (untested && !apart && !lacksDistance && !isEstimated))
  return { name: s?.label ?? '', few, differs, same, equal, apart, unclear, isEstimated }
}

type Outcome = ReturnType<typeof outcomeOf>

/** A hint for each stray shot, with the differences that rest on it; with more than two subjects also whose they are: "CEP (B, C)". */
function strayLines(t: Translate, strays: readonly StrayShot[], subjects: readonly Subject[]): string[] {
  const shots = Map.groupBy(strays, (s) => `${s.of} ${s.group.id} ${s.velocity} ${s.number}`)
  return [...shots.values()].flatMap((ofShot) => {
    const [first] = ofShot
    if (!first) return []
    const values = [...Map.groupBy(ofShot, (s) => s.metric)].map(([metric, of]) => {
      const labels = of.map((s) => subjects[s.subject ?? 0]?.label).join(', ')
      return subjects.length > 2 ? `${t(names[metric])} (${labels})` : t(names[metric])
    })
    return t(first.velocity ? 'compare.strayVelocity' : 'compare.strayShot', {
      values: values.join(', '),
      n: first.number,
      group: first.group.name || t('group.unnamed'),
      label: subjects[first.of]?.label ?? '',
    })
  })
}

/** A hint for each stray shot that makes a value much larger where no difference is shown. */
const enlargingLines = (t: Translate, strays: readonly StrayShot[], subjects: readonly Subject[]): string[] =>
  strays.map((s) =>
    t(s.velocity ? 'compare.enlargingVelocity' : 'compare.enlargingShot', {
      value: t(names[s.metric]),
      n: s.number,
      group: s.group.name || t('group.unnamed'),
      label: subjects[s.of]?.label ?? '',
    }),
  )

/** What the values of two are that differ: "CEP 27.85 mm instead of 59.44 mm", and what a CEP is. */
const differingValues = (t: Translate, rows: readonly Row[], d: Display): string[] =>
  rows.flatMap((row) => {
    const [a, b] = row.cells
    if (!b?.meaningful || b.value === undefined || a?.value === undefined) return []
    const unit = unitOf(row, d, t)
    const [from, to] = [a.value, b.value].map((x) => `${valueText(row, d, x)}\u00a0${unit}`)
    const values = { value: t(names[row.metric]), from: from ?? '', to: to ?? '' }
    return [row.metric === 'cep' ? t('compare.insteadCep', values) : t('compare.instead', values)]
  })

/** What the tests say of each subject against A, in plain words; a missing distance and too few shots come first, and no difference is claimed while they are. */
function verdictOf(
  t: Translate,
  rows: readonly Row[],
  subjects: readonly Subject[],
  strays: readonly StrayShot[],
): Record<'before' | 'differing' | 'after', string[]> {
  const found = subjects.slice(1).map((_, i) => outcomeOf(t, rows, subjects, i + 1))
  const list = (of: readonly Outcome[]) => t.list(of.map((s) => s.name))
  // subjects with the same values share a line, so four picks do not fill a phone
  const lineEach = (
    of: readonly Outcome[],
    valuesOf: (s: Outcome) => string,
    textOf: (name: string, values: string, n: number) => string,
  ) =>
    [...new Set(of.map(valuesOf))]
      .filter((values) => values !== '')
      .map((values) => {
        const alike = of.filter((s) => valuesOf(s) === values)
        return textOf(list(alike), values, alike.length)
      })
  const lacking = subjects.filter((s) => s.summary.noDistance)
  const [distanceOpen, noDistance] = [true, false].map((open) =>
    t.list(lacking.filter((s) => (s.distanceOpen ?? false) === open).map((s) => s.label)),
  )
  // a group that cannot be worked out lacks no shots
  const unclear = found.filter((s, i) => s.unclear && !subjects[0]?.failed && !subjects[i + 1]?.failed)
  const apart = found.filter((s) => s.apart)
  const estimated = found.filter((s) => s.isEstimated)
  const ofThem = subjects.length > 2 ? ` (${estimated.map((s) => s.name).join(', ')})` : ''
  const differ = found.filter((s) => s.differs.length > 0)
  const same = found.filter((s) => s.differs.length === 0 && !s.unclear)
  const before = [
    ...(distanceOpen ? [t('compare.distanceOpen', { name: distanceOpen })] : []),
    ...(noDistance ? [t('compare.noDistance', { name: noDistance })] : []),
    ...(unclear.length > 0 ? [t('compare.cannotTell', { others: list(unclear) })] : []),
    ...lineEach(
      found.filter((s) => !s.unclear),
      (s) => s.few.join(', '),
      (name, values) => t('compare.cannotTellIn', { name, values }),
    ),
    ...(apart.length > 0 ? [t('compare.nothingShared', { name: list(apart) })] : []),
    ...(estimated.length > 0 ? [t('compare.untested', { values: `${t(names.cep)}${ofThem}` })] : []),
    ...lineEach(
      found,
      (s) => s.equal.join(', '),
      (name, values) => t('compare.noSpread', { name, values }),
    ),
  ]
  const differing = [
    ...lineEach(
      differ,
      (s) => t.list(s.differs),
      (name, how, n) => t('compare.is', { name, how, n }),
    ),
  ]
  const after = [
    ...strayLines(
      t,
      strays.filter((s) => s.subject !== undefined),
      subjects,
    ),
    ...lineEach(
      same,
      (s) => t.list(s.same),
      (others, values) => t('compare.noneShown', { others, values }),
    ),
    ...enlargingLines(
      t,
      strays.filter((s) => s.subject === undefined),
      subjects,
    ),
  ]
  return { before, differing, after }
}

const Bold = ({ lines }: { lines: readonly string[] }): ReactElement[] =>
  lines.map((line) => (
    <Text key={line} fw={700}>
      {line}
    </Text>
  ))

/** The answer, before all values: what differs, and of two also by how much. */
function Verdict(props: {
  rows: readonly Row[]
  subjects: readonly Subject[]
  strays: readonly StrayShot[]
  days: string | undefined
  d: Display
  /** In a box of its own; a phone needs the room. */
  isBoxed: boolean
}): ReactElement | null {
  const { rows, subjects, strays, days, d, isBoxed } = props
  const t = useText()
  const { before, differing, after } = verdictOf(t, rows, subjects, strays)
  if (before.length + differing.length + after.length === 0) return null
  return (
    <Paper withBorder={isBoxed} radius="md" p={isBoxed ? 'sm' : 0} mb="sm">
      <Stack gap={4}>
        <Bold lines={before} />
        <Bold lines={differing} />
        {/* of more than two the table has them, each with its difference */}
        {subjects.length === 2 &&
          differingValues(t, rows, d).map((line) => (
            <Text key={line} size="sm">
              {line}
            </Text>
          ))}
        <Bold lines={after} />
        {days && (
          <Text size="sm" c="dimmed">
            {days}
          </Text>
        )}
      </Stack>
    </Paper>
  )
}

/** The names of the metrics with a cell that `is` so; with more than two subjects also whose cells: "CEP (B, C)". */
function named(
  t: Translate,
  rows: readonly Row[],
  subjects: readonly Subject[],
  is: (c: Cell) => boolean | undefined,
): string {
  // the points stand in two rows, but have one name
  return [...Map.groupBy(rows, (r) => t(names[r.metric]))]
    .flatMap(([name, alike]) => {
      const labels = subjects.flatMap((s, i) => (alike.some((r) => is(r.cells[i] ?? {})) ? [s.label] : []))
      if (labels.length === 0) return []
      return [subjects.length > 2 ? `${name} (${labels.join(', ')})` : name]
    })
    .join(', ')
}

/** What the differences do and do not show: no result is claimed for a value that was not tested or has too few shots. */
function Notes({
  rows,
  subjects,
  d,
}: {
  rows: readonly Row[]
  subjects: readonly Subject[]
  d: Display
}): ReactElement {
  const t = useText()
  const outcomes = rows.filter((r) => r.metric !== 'shotCount')
  const tooFew = named(t, outcomes, subjects, (c) => c.tooFew)
  const same = named(t, outcomes, subjects, (c) => c.meaningful === false && !c.tooFew)
  const unequal = named(t, outcomes, subjects, (c) => c.unequalShots)
  // the difference that would have shown differs by subject
  const above = rows
    .find((r) => r.metric === 'velocityMean')
    ?.cells.flatMap((c, i) => {
      if (c.shownAbove === undefined || c.tooFew) return []
      const text = shownTo('velocity', d, c.shownAbove, 1)
      return [subjects.length > 2 ? `${text} (${subjects[i]?.label})` : text]
    })
    .join(', ')
  // of several groups together the CEP hardly reads low, so a single small group has the wider note
  const lows = subjects.map((s) => s.summary).filter((s) => s.groupSizes?.some(readsLow))
  const low = lows.find((s) => s.groupSizes?.length === 1) ?? lows[0]
  const untested = named(t, outcomes, subjects, (c) => c.delta !== undefined && c.meaningful === undefined && !c.tooFew)
  return (
    <Stack gap={4}>
      {tooFew && (
        <Text size="sm">
          {t('compare.tooFew', { values: tooFew })} {t('compare.tooFewMeans')}
        </Text>
      )}
      {unequal && <Text size="sm">{t('compare.unequal', { values: unequal })}</Text>}
      {same && (
        <Text size="sm">
          {t('compare.same', { values: same })}
          {above && ` ${t('compare.sameAbove', { difference: above })}`}
        </Text>
      )}
      {untested && <Text size="sm">{t('compare.untested', { values: untested })}</Text>}
      {low && <Text size="sm">{t(low.groupSizes?.length === 1 ? 'stat.readsLow' : 'compare.radiusReadsLow')}</Text>}
      {rows.some((r) => r.metric === 'extremeSpread' && r.cells.some((c) => c.delta !== undefined)) && (
        <Text size="sm">{t('compare.whyUntested')}</Text>
      )}
      <Text size="sm" c="dimmed">
        {t('compare.shaded')}
      </Text>
    </Stack>
  )
}

/** The heading of a subject's column; a phone and a table of four have no room for the word baseline, and the sentences above name A as well. */
function SubjectHead({ label, baseline, of }: { label: string; baseline: boolean; of: number }): ReactElement {
  const t = useText()
  if (!baseline) return <Table.Th scope="col">{label}</Table.Th>
  const full = t('compare.baseline', { name: label })
  return (
    <Table.Th scope="col" aria-label={full}>
      <Text span inherit hiddenFrom="xs">
        {label}
      </Text>
      <Text span inherit visibleFrom="xs">
        {of < 4 ? full : label}
      </Text>
    </Table.Th>
  )
}

/** The names of the columns. */
function Heads({ subjects }: Pick<CompareGridProps, 'subjects'>): ReactElement {
  const t = useText()
  const [a, b] = subjects
  return (
    <Table.Thead fz="xs">
      <Table.Tr>
        <Table.Th scope="col" pl={0} style={fixedColumn}>
          {t('compare.value')}
        </Table.Th>
        {subjects.map((s, i) => (
          <SubjectHead key={s.label} label={s.label} baseline={i === 0} of={subjects.length} />
        ))}
        {subjects.length === 2 && (
          <Table.Th scope="col" style={{ whiteSpace: 'nowrap' }}>
            {b?.label} − {a?.label}
          </Table.Th>
        )}
      </Table.Tr>
    </Table.Thead>
  )
}

/** A sentence under the table that is true of `subjects` alone; nothing where it is of none. */
const Of = ({ subjects, says, t }: { subjects: readonly Subject[]; says: string; t: Translate }) =>
  subjects.length > 0 && (
    <Text size="sm" mt="xs">
      {`${subjects.map((s) => s.label).join(', ')}${colon(t)}${says}`}
    </Text>
  )

/** `d` for the sizes of `subjects` side by side: the difference of two is no finer than the coarser one. */
export const forCompared = (d: Display, subjects: readonly Subject[]): Display => {
  const measured = subjects.some((s) => s.summary.measured)
  return forSizes(d, measured)
}

/** The switch that leaves out the rows without a difference. */
function OnlyDifferences(props: { checked: boolean; onChange: (checked: boolean) => void }): ReactElement {
  const t = useText()
  return (
    <Switch
      size="md"
      mt="sm"
      // the hidden input lies over the whole line, so all of its 44 px is the target
      styles={{ body: { minHeight: 'calc(44px)', alignItems: 'center' }, input: { zIndex: 1, cursor: 'pointer' } }}
      label={t('compare.onlyDifferences')}
      checked={props.checked}
      onChange={(e) => props.onChange(e.currentTarget.checked)}
    />
  )
}

/** How it is worked out, folded away; open on paper. */
function How(
  props: Pick<CompareGridProps, 'subjects' | 'note'> & { rows: readonly Row[]; d: Display; onPaper: boolean },
): ReactElement {
  const { rows, subjects, note, d, onPaper } = props
  const t = useText()
  return (
    <details open={onPaper}>
      <summary style={{ padding: '12px 0', cursor: 'pointer' }}>{t('compare.how')}</summary>
      <Notes rows={rows} subjects={subjects} d={d} />
      {rows.some((r) => r.metric === 'cep' && r.cells.some((c) => c.value !== undefined)) && (
        <Text size="sm" c="dimmed" mt={4}>
          {t('stat.cepMeaning')}
        </Text>
      )}
      {note && (
        <Text size="sm" c="dimmed" mt={4}>
          {note}
        </Text>
      )}
    </details>
  )
}

/** 2 to 4 groups or sessions against baseline A: first what the shots can tell, then the values with their differences, shaded where a test finds one; how it is worked out is folded away. */
export function CompareGrid(props: CompareGridProps): ReactElement {
  const { subjects, display, strays = [], days, note, picture, isBeside = false, onPaper = false } = props
  const t = useText()
  const [differencesOnly, setDifferencesOnly] = useState(false)
  const { all, inTenths } = rowsOf(subjects)
  // no row that says nothing
  const withValue = all.filter((r) => r.cells.some((c) => c.value !== undefined || c.length !== undefined))
  const rows = differencesOnly ? onlyDifferences(all) : withValue
  const d = forCompared(display, subjects)
  const points = rows.find((r) => r.metric === 'score' || r.metric === 'scoreTenths')
  const values = (
    <div>
      {all.some((r) => r.kind === 'angle' && r.cells.some((c) => c.value !== undefined)) && (
        <Text size="sm" c="dimmed" mb="xs">
          {t('compare.angles')}
        </Text>
      )}
      <Table.ScrollContainer
        pos="relative"
        type="native"
        minWidth={0}
        tabIndex={0}
        role="region"
        aria-label={t('compare.compared')}
      >
        <Table
          striped={false}
          verticalSpacing={8}
          horizontalSpacing={subjects.length > 3 ? 3 : 4}
          fz={subjects.length > 3 ? 'clamp(0.75rem, 3.3vw, 0.875rem)' : 'clamp(0.875rem, 4vw, 0.9375rem)'}
        >
          <Heads subjects={subjects} />
          <Table.Tbody>
            {rows.map((row) => (
              <Fragment key={row.metric}>
                {row === points && <SumRow subjects={subjects} d={d} />}
                <MetricRow {...{ row, subjects, inTenths }} d={d} />
              </Fragment>
            ))}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <Of subjects={subjects.filter((s) => s.cartridgeOpen)} says={t('score.cartridgeOpen')} t={t} />
      <Of subjects={subjects.filter((s) => s.summary.mixedCartridges)} says={t('stat.mixedCartridges')} t={t} />
      {subjects.map((s) => {
        const { estimated: n = 0 } = s.summary
        return n > 0 && <Of key={s.label} subjects={[s]} says={t('stat.estimated', { n })} t={t} />
      })}
      {!onPaper && <OnlyDifferences checked={differencesOnly} onChange={setDifferencesOnly} />}
      <How rows={all} {...{ subjects, note, onPaper }} d={display} />
    </div>
  )
  return (
    <div>
      <Verdict rows={all} {...{ subjects, strays, days, d }} isBoxed={isBeside} />
      {isBeside ? (
        <SimpleGrid cols={2} spacing="lg">
          {values}
          <div>{picture}</div>
        </SimpleGrid>
      ) : (
        <>
          {picture}
          {values}
        </>
      )}
    </div>
  )
}
