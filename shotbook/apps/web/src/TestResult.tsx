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
  useText,
} from '@rangefoundry/range-ui'
import { type Group, type Session, testOf } from '@rangefoundry/session-model'
import {
  countedShots,
  type GroupStats,
  type LoadKey,
  type SessionStats,
  type TestRow,
  testRows,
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

/** That few shots say little; nothing once each group has enough. */
function Chance({ test, rows }: { test: NonNullable<Session['test']>; rows: readonly TestRow[] }): ReactElement | null {
  const t = useText()
  const shot = rows.filter((r) => countedShots(r.stats) > 0)
  const [n = 0, ...others] = new Set(shot.map((r) => countedShots(r.stats)))
  // a miss has no place, so the sizes know less than the shots fired
  if (!shot.some((r) => r.stats.smallSample)) return null
  return (
    <Text size="sm" c="dimmed">
      {others.length > 0 ? t(`test.few.${test}`) : t(`test.chance.${test}`, { n })}
    </Text>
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
