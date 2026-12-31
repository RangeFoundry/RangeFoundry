/** The result of a load ladder or an ammunition test: its groups as small pictures and in one table, none before another for how it shot. */
import { Anchor, Table, Text, Title, VisuallyHidden } from '@mantine/core'
import { formatNumber, formatQuantity } from '@rangefoundry/locale-format'
import {
  AimThumb,
  aboutText,
  colon,
  type Display,
  forSizes,
  onlySighters,
  reachFromAim,
  shown,
  shownTo,
  unbroken,
  useText,
} from '@rangefoundry/range-ui'
import { type Group, type Session, testOf } from '@rangefoundry/session-model'
import {
  countedShots,
  type GroupStats,
  type LoadKey,
  type PooledSize,
  type SessionStats,
  type TestRow,
  testRows,
  usualSpread,
  variedIn,
} from '@rangefoundry/session-stats'
import { addEnglish, enAmmunition, enTest } from '@rangefoundry/shotbook-texts'
import type { MouseEvent, ReactElement } from 'react'
import { amountsIn } from './amounts.ts'
import { useBook } from './book.tsx'
import { defaultNumber } from './default-name.ts'
import { useAmmunitionUnits } from './load-text.ts'
import { useSettings } from './settings.tsx'
import { useGroupText, useSetupValues } from './setup-text.ts'

addEnglish(enTest)
addEnglish(enAmmunition)

const none = '–'

/** How far the centre of a group is from the point of aim one way: an arrow and whole millimetres, or hundredths of an inch; in words for a screen reader. */
function Offset({ m, isUp, d }: { m: number | undefined; isUp?: boolean; d: Display }): ReactElement {
  const t = useText()
  if (m === undefined) return <>{none}</>
  const { length } = d.units
  const digits = length.symbol === 'in' ? 2 : 0
  const text = formatNumber(Math.abs(length.fromSi(m)), digits, d.language)
  if (!/[1-9]/.test(text)) return <>{text}</>
  const [less, more] = isUp ? (['place.down', 'place.up'] as const) : (['place.left', 'place.right'] as const)
  const arrow = isUp ? '↓↑' : '←→'
  return (
    <>
      <span aria-hidden="true">
        {arrow[m < 0 ? 0 : 1]}
        {'\u00a0'}
        {text}
      </span>
      <VisuallyHidden component="span">{t(m < 0 ? less : more, { length: `${text} ${length.symbol}` })}</VisuallyHidden>
    </>
  )
}

/** The values of a group, each in its column. */
function Values({ stats: st, d }: { stats: GroupStats; d: Display }): ReactElement {
  const { units } = forSizes(d, st.measured)
  const spread = st.extremeSpread && formatQuantity('length', units, st.extremeSpread.length, d.language)
  return (
    <>
      <Table.Td>{countedShots(st)}</Table.Td>
      <Table.Td>{spread ? aboutText(spread, st.estimated) : none}</Table.Td>
      <Table.Td>{st.velocity ? formatQuantity('velocity', d.units, st.velocity.mean, d.language) : none}</Table.Td>
      <Table.Td>
        <Offset m={st.aimOffset?.dy.length} isUp d={d} />
      </Table.Td>
      <Table.Td>
        <Offset m={st.aimOffset?.dx.length} d={d} />
      </Table.Td>
    </>
  )
}

/** The names of the columns, each unit under its own. */
function Heads({ first, d }: { first: string; d: Display }): ReactElement {
  const t = useText()
  const [length, velocity] = [d.units.length.symbol, d.units.velocity.symbol]
  const heads: [string, string?][] = [
    [first],
    [t('stat.shots')],
    [t('stat.extremeSpread'), length],
    [t('test.mean'), velocity],
    [t('test.height'), length],
    [t('test.side'), length],
  ]
  return (
    <Table.Thead>
      <Table.Tr>
        {heads.map(([name, unit]) => (
          <Table.Th key={name} scope="col">
            {name} {unit && <span>{unit}</span>}
          </Table.Th>
        ))}
      </Table.Tr>
    </Table.Thead>
  )
}

/** What a group is called, and small below it what else to say. */
interface Named {
  /** Under its picture. */
  short: string
  name: string
  more: string
}

/** Gives the names of the `rows` in their order: their loads with the same decimals, or a number and the ammunition; the name of a group without either. */
function useNames(session: Session, rows: readonly TestRow[], key: LoadKey, about?: (g: Group) => string): Named[] {
  const t = useText()
  const { language } = useSettings().display
  const units = useAmmunitionUnits()[key]
  const [textOf, valuesOf] = [useGroupText(), useSetupValues()]
  const isLadder = testOf(session) === 'ladder'
  const loads = amountsIn(
    rows.flatMap((r) => r.load ?? []),
    units,
    language,
  )
  const moreOf = ({ loadChange, ...group }: Group, rest: Group, title: string | false | undefined) => {
    // the first column says it
    const isSaid = isLadder && loadChange?.[key] !== undefined
    const said = about
      ? about({ ...group, ...(loadChange && { loadChange }) })
      : textOf(session, loadChange && !isSaid ? { ...rest, loadChange } : rest)
    const isNamed = group.name !== '' && defaultNumber(group.name) === undefined
    return [title && isNamed && group.name, said].filter(Boolean).join(' · ')
  }
  return rows.map(({ group, load }, i) => {
    const { loadChange: _, ammunitionId, lot, ...plain } = group
    const own = { ...(ammunitionId !== undefined && { ammunitionId }), ...(lot !== undefined && { lot }) }
    const called = group.name || t('group.unnamed')
    // those with a load come first
    const title = isLadder ? load !== undefined && loads.texts[i] : valuesOf(own).ammunitionId
    const name = title || called
    const more = moreOf(group, isLadder ? { ...plain, ...own } : plain, title)
    return isLadder
      ? { short: name, name: title ? `${title}\u00a0${loads.unit}` : name, more }
      : { short: `${i + 1}`, name, more }
  })
}

/** How much groups of one load differ by chance, true of any test with as many groups and shots; it says nothing of the loads here. */
function Chance({ test, rows }: { test: NonNullable<Session['test']>; rows: readonly TestRow[] }): ReactElement | null {
  const t = useText()
  const { language } = useSettings().display
  const chance = usualSpread(rows.map((r) => r.stats))
  // as the table counts them
  const counts = rows.map((r) => countedShots(r.stats)).filter((n) => n > 0)
  const { groups = 0, shots: n = 0, ratio } = chance ?? {}
  const same = t(`test.same.${test}`)
  const times = formatNumber(ratio ?? 0, 1, language)
  const inWords = () => {
    // a single shot has no size, but its height and velocity are compared by eye
    if (!chance) return counts.length > 1 && counts.every((c) => c === 1) && t(`test.chance.one.${test}`)
    if (ratio === undefined) return t(new Set(counts).size > 1 ? 'test.chance.unequal' : 'test.chance.differ', { same })
    if (groups === 2) return t('test.chance.two', { same, n, times })
    // 2.0 and 2.1
    if (ratio >= 1.95 && ratio < 2.15) return t('test.chance.twice', { same, groups, n })
    return t('test.chance.times', { same, groups, n, times })
  }
  const text = inWords()
  if (!text) return null
  return (
    <Text size="sm" c="dimmed">
      {text}
    </Text>
  )
}

/** The spread of all groups together, each about its own centre or mean, with its range and what it is from; a value only where two groups or more have a part in it. */
function All({ test, stats, d }: { test: NonNullable<Session['test']>; stats: SessionStats; d: Display }) {
  const t = useText()
  const { pooled, velocity: v } = stats
  const { cep, cepInterval } = pooled
  const sizes = forSizes(
    d,
    stats.groups.some((g) => g.measured),
  )
  /** At several distances only the angle is one value. */
  const sizeOf = (s: PooledSize) =>
    s.length === undefined ? shown('correction', d, s.angle) : shown('length', sizes, s.length)
  const numberOf = (s: PooledSize) =>
    s.length === undefined
      ? formatQuantity('correction', d.units, s.angle, d.language)
      : formatQuantity('length', sizes.units, s.length, d.language)
  const deviation = v?.standardDeviationInterval
  const strings = stats.groups.filter((g) => g.velocity?.standardDeviation !== undefined)
  const lineOf = (name: string, value: string, range: { low: string; high: string } | undefined, from: string) => {
    const likely = range && `(${t('stat.range', range)})`
    return unbroken(`${name}${colon(t)}${[value, likely].filter(Boolean).join(' ')} · ${from}`)
  }
  const lines = [
    cep &&
      pooled.groupCount > 1 &&
      lineOf(
        t('stat.cep'),
        aboutText(sizeOf(cep), pooled.estimated),
        cepInterval && { low: numberOf(cepInterval.lower), high: sizeOf(cepInterval.upper) },
        t('count.shots', { n: pooled.shotCount }),
      ),
    v?.standardDeviation !== undefined &&
      strings.length > 1 &&
      lineOf(
        t('stat.velocitySd'),
        shownTo('velocity', d, v.standardDeviation, 1),
        deviation && {
          low: formatNumber(d.units.velocity.fromSi(deviation.lower), 1, d.language),
          high: shownTo('velocity', d, deviation.upper, 1),
        },
        t('count.velocities', { n: v.count }),
      ),
  ].filter((line) => typeof line === 'string')
  if (lines.length === 0) return null
  return (
    <Table.Tbody className="test-all">
      <Table.Tr>
        <Table.Th scope="rowgroup" colSpan={6}>
          {t(`test.all.${test}`)}
          {cep && pooled.groupCount > 1 && <small>{t('test.all.about')}</small>}
        </Table.Th>
      </Table.Tr>
      <Table.Tr>
        <Table.Td colSpan={6}>
          {lines.map((line) => (
            <div key={line}>{line}</div>
          ))}
        </Table.Td>
      </Table.Tr>
    </Table.Tbody>
  )
}

/** The link in the row goes there by itself, also to a new tab. */
const goTo = (href: string) => (e: MouseEvent) => {
  if (!(e.target instanceof Element && e.target.closest('a'))) location.assign(href)
}

interface RowsProps {
  rows: readonly TestRow[]
  names: readonly Named[]
  href: ((id: string) => string) | undefined
  d: Display
}

/** The groups in the table: a ladder in one row each; an ammunition above its values, as names are long. */
function Rows({ rows, names, href, d, isLadder }: RowsProps & { isLadder: boolean }): ReactElement {
  const t = useText()
  /** A finger may tap anywhere on it; the link in it is there for a key. */
  const tap = (id: string) => (href ? { onClick: goTo(href(id)) } : {})
  const all = rows.map(({ group: { id }, stats, load }, i) => {
    const { name, more } = names[i] ?? {}
    const about = [onlySighters(stats, t), more].filter(Boolean).join(' · ')
    const title = (
      <>
        {href ? <Anchor href={href(id)}>{name}</Anchor> : name}
        {about && <small>{about}</small>}
      </>
    )
    return { id, stats, title, isLoad: load !== undefined }
  })
  if (isLadder)
    return (
      <Table.Tbody>
        {all.map(({ id, stats, title, isLoad }) => (
          <Table.Tr key={id} {...tap(id)}>
            <Table.Th scope="row" data-load={isLoad || undefined}>
              {title}
            </Table.Th>
            <Values stats={stats} d={d} />
          </Table.Tr>
        ))}
      </Table.Tbody>
    )
  return (
    <>
      {all.map(({ id, stats, title }, i) => (
        <Table.Tbody key={id} {...tap(id)}>
          <Table.Tr>
            <Table.Th scope="rowgroup" colSpan={6}>
              <div>
                <b>{i + 1}</b>
                <span>{title}</span>
              </div>
            </Table.Th>
          </Table.Tr>
          <Table.Tr>
            <Table.Td />
            <Values stats={stats} d={d} />
          </Table.Tr>
        </Table.Tbody>
      ))}
    </>
  )
}

/** The groups as pictures at one scale, five in a row. */
function Pictures({ rows, names, title }: Pick<RowsProps, 'rows' | 'names'> & { title: string }): ReactElement {
  const shapes = rows.map((r) => r.stats.shape)
  const reach = reachFromAim(shapes)
  return (
    <div className="test-pictures" role="img" aria-label={title}>
      {rows.map(({ group }, i) => (
        <div key={group.id}>
          <AimThumb shape={shapes[i]} reach={reach} />
          {/* a long name stands whole in the table */}
          <Text fw={700} size="sm" lineClamp={2}>
            {names[i]?.short}
          </Text>
        </div>
      ))}
    </div>
  )
}

/** The groups of `session`, which is a ladder or a test, from their `stats`. With `href` each row leads to its group; without, for paper, `about` says what else to say of a group. */
export function TestResult(props: {
  session: Session
  stats: SessionStats
  href?: (id: string) => string
  about?: (group: Group) => string
}): ReactElement | null {
  const { session, stats, href, about } = props
  const t = useText()
  const { display: d } = useSettings()
  const { file } = useBook()
  const units = useAmmunitionUnits()
  const test = testOf(session)
  const rows = testRows(file, session, stats.groups)
  const key = variedIn(session)
  const names = useNames(session, rows, key, about)
  if (!test) return null
  if (rows.length === 0) return <Text c="dimmed">{t('session.noGroups')}</Text>
  const isLadder = test === 'ladder'
  const loads = rows.flatMap((r) => r.load ?? [])
  const { unit } = amountsIn(loads, units[key], d.language)
  const title = [t(`test.title.${test}`), loads.length > 0 && `(${unit})`].filter(Boolean).join('\u00a0')
  const ofLoad = key === 'charge' ? t('test.load') : t(`ammunition.${key}`)
  // without a load there are only names of groups
  const ofLadder = loads.length > 0 ? ofLoad : t('group.title')
  const failed = rows.flatMap((r, i) => (r.stats.failed ? (names[i]?.name ?? []) : []))
  return (
    <section className="test-result">
      <Title order={2} size="h4">
        {title}
      </Title>
      <Pictures {...{ rows, names, title }} />
      <Text size="sm" c="dimmed">
        {t('test.legend')}
      </Text>
      <Table className="test-table" data-test={test} aria-label={title}>
        <Heads first={isLadder ? ofLadder : t('setup.ammunition')} d={d} />
        <Rows {...{ rows, names, href, d, isLadder }} />
        <All {...{ test, stats, d }} />
      </Table>
      {failed.length > 0 && (
        <Text size="sm" fw={700}>
          {`${failed.join(', ')}${colon(t)}${t('stat.failed')}`}
        </Text>
      )}
      <Chance {...{ test, rows }} />
    </section>
  )
}
