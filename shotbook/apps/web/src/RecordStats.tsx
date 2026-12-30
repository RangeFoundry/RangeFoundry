/** The blocks that the statistics and the pages of the Library share: how much, and how well by discipline and without one. */
import { Text } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { aboutText, forSizes, outOf, RecordRows, shown, soFar, unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, shotsFired } from '@rangefoundry/session-model'
import {
  chartFrom,
  fewForEllipse,
  type IdsOf,
  type PastResult,
  progressOf,
  resultKey,
  sizesByCartridge,
  usesOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enProgress, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, useMemo } from 'react'
import { recordLink } from './library-links.tsx'
import { nameIn, nameOf, ofDiscipline, type Results, type Shot, shownOf, Tile } from './Results.tsx'
import { LeftOut, type StatsFilter } from './StatsFilter.tsx'
import { useSettings } from './settings.tsx'
import { Part } from './UsedWith.tsx'
import { AnchorLink } from './ui.tsx'

addEnglish(enProgress)
addEnglish(enWeapon)

/** So many results of a discipline are dots at most. */
const mostDots = 10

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
export interface Row {
  key: string
  id: string
  choice: number | undefined
  shots: readonly Shot[]
  /** All its results, also those that are not shown. */
  every: readonly PastResult[]
}

/** What the pages of the disciplines list, as far as it is `left`; the one shot last comes first. Of a stage chosen only its own row: that of the match would count the stage alone. */
export function rowsOf(
  results: Results,
  left: Pick<StatsFilter, 'sessions' | 'groups' | 'chosen'>,
  idsOf: IdsOf,
): Row[] {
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
  shots
    .flatMap(({ result }) => (result?.state === 'complete' && !result.cartridgeOpen ? result : []))
    .slice(0, mostDots)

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
    result.cartridgeOpen && t('score.cartridgeOpen'),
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

export function Disciplines(props: {
  title?: string
  note?: string | undefined
  rows: readonly Row[]
  results: Results
  left: Pick<StatsFilter, 'linkTo' | 'mixedIn'>
  /** Bars by month would show with those of a second one. */
  waitsForMonths?: boolean
}): ReactElement {
  const { note, rows, results, left, waitsForMonths = false } = props
  const t = useText()
  const { title = t('library.disciplines') } = props
  const hasDots = rows.some((row) => completeOf(row).length >= chartFrom)
  return (
    <Part title={title} note={note}>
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
export function Sizes({
  sessions,
  records,
  linkTo,
}: {
  sessions: readonly Session[]
  records: Results['records']
  /** None on the page of the cartridge itself. */
  linkTo?: StatsFilter['linkTo'] | undefined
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
            name:
              linkTo && findById(records.cartridges, cartridgeId)
                ? recordLink('cartridges', { id: cartridgeId, name }, linkTo('cartridge'))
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

/** Sessions, shots and the last day of `sessions`. */
export function Figures({ sessions }: { sessions: readonly Session[] }): ReactElement {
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
