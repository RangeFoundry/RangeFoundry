/** How much and how the user shoots, in one period: sessions and shots over time, their disciplines, weapons and ammunition. */
import { Box, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core'
import { dayText, formatNumber } from '@rangefoundry/locale-format'
import { findById } from '@rangefoundry/range-catalog'
import { aboutText, forSizes, outOf, RecordRows, shown, soFar, unbroken, useText } from '@rangefoundry/range-ui'
import {
  ammunitionOf,
  isListedId,
  newestOf,
  ownAmmunition,
  ownWeapons,
  type Session,
  type ShotbookFile,
  type Group as ShotOnce,
  shotsFired,
  today,
  weaponOf,
} from '@rangefoundry/session-model'
import {
  type BarStep,
  chartFrom,
  fewForEllipse,
  type PastResult,
  placedGroups,
  progressOf,
  resultKey,
  shotsOverTime,
  sizesByCartridge,
  usesOf,
} from '@rangefoundry/session-stats'
import { addEnglish, enAmmunition, enProgress, enWeapon } from '@rangefoundry/shotbook-texts'
import { type ReactElement, type ReactNode, useEffect, useMemo } from 'react'
import { PeriodSelect } from './AllShots.tsx'
import { useAmmunitionText } from './ammunition-text.ts'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { addressOf, keepList } from './library-address.ts'
import { recordLink } from './library-links.tsx'
import { useAmmunitionList, withOneId } from './listed-ammunition.ts'
import { FilteredHits } from './OwnHits.tsx'
import { dayBefore, inPeriod, type Period, periodHeld, periodsWith, useStoredPeriod, withPeriod } from './period.ts'
import { nameIn, nameOf, ofDiscipline, type Results, type Shot, shotIn, Tile, useResults } from './Results.tsx'
import { barsTitle, ShotsChart } from './ShotsChart.tsx'
import { useSettings } from './settings.tsx'
import { useDisciplinesOf } from './shot-disciplines.ts'
import { AnchorLink, ButtonLink, PageHead, PrintButton } from './ui.tsx'
import { usedText } from './weapon-use.ts'

addEnglish(enAmmunition)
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

/** The sessions with a shot, those of them in the period that holds, and the way to choose another. */
function useInPeriod(file: ShotbookFile) {
  const day = today()
  const [wanted, setPeriod] = useStoredPeriod()
  const held = useMemo(() => {
    const all = newestOf(file.sessions.filter((s) => s.groups.some((g) => shotsFired(g) > 0))).map((session) => ({
      session,
    }))
    const period = periodHeld(wanted, all, day)
    const choices = periodsWith(all, day)
    return {
      day,
      period,
      sessions: inPeriod(all, period, day).map((s) => s.session),
      isEmpty: all.length === 0,
      // with one alone there is nothing to choose
      offered: choices.length > 1 ? withPeriod(choices, period) : [],
    }
  }, [file, wanted, day])
  return { ...held, setPeriod }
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

/** The points per shot of `results`, newest first, one dot for each, the newest at the right with a ring; one point per shot at least from end to end. The row says the last one in words. */
function Dots({ results }: { results: readonly PastResult[] }): ReactElement {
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
      <circle
        cx={dotAt(values.length - 1)}
        cy={y(values.at(-1) ?? 0)}
        r={5}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
    </svg>
  )
}

/** One of the disciplines shot in the period, or one choice of it, with its sessions, newest first. */
interface Row {
  key: string
  id: string
  choice: number | undefined
  shots: readonly Shot[]
}

/** What the pages of the disciplines list, as far as it was shot in `sessions`; the one shot last comes first. */
function rowsOf(results: Results, sessions: readonly Session[], idsOf: ReturnType<typeof useDisciplinesOf>): Row[] {
  const isIn = new Set(sessions)
  return [...usesOf(sessions, idsOf).keys()]
    .flatMap((id) => {
      const { programmes } = ofDiscipline(results, idsOf, id)
      const choices = programmes.length > 0 ? programmes.map(([r]) => r?.choice) : [undefined]
      return choices.map((choice): Row => {
        const { every, open } = ofDiscipline(results, idsOf, id, choice)
        const shots = shotIn(results.file, every, open).filter((s) => isIn.has(s.session))
        return { key: resultKey({ disciplineId: id, choice }) ?? id, id, choice, shots }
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
      {complete.length >= chartFrom && <Dots results={complete} />}
    </>
  )
}

function Disciplines({ rows, results }: { rows: readonly Row[]; results: Results }): ReactElement {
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
              search={row.choice === undefined ? {} : { choice: row.choice }}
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
        {t(hasDots ? 'stats.dots' : 'stats.dotsLater')}
      </Text>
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

const weaponIn = (g: ShotOnce) => [g.weaponId]
const ammunitionIn = (g: ShotOnce) => [g.ammunitionId]

/** The weapons or the ammunition used last in `sessions`, and the way to the list of all. */
function LastUsed(props: {
  kind: 'weapons' | 'ammunition'
  sessions: readonly Session[]
  /** Its name, whether it has a page, and what tells it from another of that name. */
  recordOf: (id: string) => { name: string; isKept: boolean; detail?: string | undefined }
}): ReactElement | null {
  const { kind, sessions, recordOf } = props
  const t = useText()
  const uses = [...usesOf(sessions, kind === 'weapons' ? weaponIn : ammunitionIn)].slice(0, mostUsed)
  if (uses.length === 0) return null
  const title = t(`library.${kind}`)
  const all = uses.map(([id, use]) => ({ id, use, ...recordOf(id) }))
  return (
    <Part title={title}>
      <RecordRows
        label={title}
        rows={all.map(({ id, use, name, isKept, detail }) => ({
          id,
          name: isKept ? recordLink(kind, { id, name }) : name,
          facts: all.some((o) => o.id !== id && o.name === name) ? detail : undefined,
          use: usedText(use, t),
        }))}
      />
      <Text className="link-line">
        <AnchorLink to="/library" search={addressOf(kind)}>
          {t(kind === 'weapons' ? 'stats.allWeapons' : 'stats.allAmmunition')}
          <span aria-hidden="true">{'\u00a0›'}</span>
        </AnchorLink>
      </Text>
    </Part>
  )
}

/** The weapons and the ammunition used last in the sessions `of`, each ammunition of the list under one id, as the Library counts it. */
function Used({ of }: { of: readonly Session[] }): ReactElement {
  const book = useBook()
  const textOf = useAmmunitionText()
  const isListed = of.some((s) => s.groups.some((g) => g.ammunitionId !== undefined && isListedId(g.ammunitionId)))
  const { choices } = useAmmunitionList(undefined, undefined, isListed)
  const file = useMemo(() => withOneId(book.file, choices), [book.file, choices])
  const sessions = useMemo(() => {
    const ids = new Set(of.map((s) => s.id))
    return file.sessions.filter((s) => ids.has(s.id))
  }, [file, of])
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xl">
      <LastUsed
        kind="weapons"
        sessions={sessions}
        recordOf={(id) => ({
          name: weaponOf(file, { weaponId: id })?.name ?? id,
          // a deleted one keeps its name and has no page
          isKept: ownWeapons(file).some((w) => w.id === id),
        })}
      />
      <LastUsed
        kind="ammunition"
        sessions={sessions}
        recordOf={(id) => {
          const own = ammunitionOf(file, { ammunitionId: id })
          return {
            name: own?.name ?? id,
            isKept: isListedId(id) || ownAmmunition(file).some((a) => a.id === id),
            detail: own && textOf(own),
          }
        }}
      />
    </SimpleGrid>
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

/** Under the head: the period, and all that was shot in it. */
function InPeriod({ results, of }: { results: Results | null; of: ReturnType<typeof useInPeriod> }): ReactElement {
  const { day, period, sessions, offered, setPeriod } = of
  const t = useText()
  const idsOf = useDisciplinesOf()
  const step = steps[period]
  const bars = useMemo(
    () => shotsOverTime(sessions, step, { after: period === 'all' ? undefined : dayBefore(period, day), day }),
    [sessions, step, period, day],
  )
  const rows = useMemo(() => (results ? rowsOf(results, sessions, idsOf) : []), [results, sessions, idsOf])
  return (
    <>
      <Box className="paper-only" mb="md">
        <Text>{t(`period.${period}`)}</Text>
        <Text size="sm">{t('results.own')}</Text>
      </Box>
      {offered.length > 0 && (
        <Group className="on-screen" mb="md">
          <PeriodSelect of={period} offered={offered} onPick={setPeriod} />
        </Group>
      )}
      <Stack gap="xl">
        <div className={rows.length > 0 ? 'results-grid' : undefined}>
          <Stack gap="lg">
            <Figures sessions={sessions} />
            {bars.filter((b) => b.shots > 0).length > 1 && (
              <Part title={t(barsTitle(step))}>
                <ShotsChart bars={bars} step={step} />
              </Part>
            )}
          </Stack>
          {results && rows.length > 0 && (
            <div className="results-sessions">
              <Disciplines rows={rows} results={results} />
            </div>
          )}
          {results && <Sizes sessions={sessions} records={results.records} />}
        </div>
        {results ? (
          <>
            <Used of={sessions} />
            <FreeHits sessions={sessions} records={results.records} />
          </>
        ) : (
          <CatalogueLoading />
        )}
      </Stack>
    </>
  )
}

/** Where the hits without a discipline lie. */
function FreeHits({ sessions, records }: { sessions: readonly Session[]; records: Results['records'] }): ReactElement {
  const t = useText()
  const free = useMemo(() => placedGroups(sessions, records, (g) => g.disciplineId === undefined), [sessions, records])
  return (
    <FilteredHits
      {...free}
      records={records}
      faces={records.faces}
      byDistance
      isCut
      title={`${t('session.noDiscipline')}: ${t('position.title')}`}
    />
  )
}

export function Statistics(): ReactElement {
  const t = useText()
  const { file } = useBook()
  const results = useResults()
  const held = useInPeriod(file)
  useEffect(() => keepList('stats'), [])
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
  if (held.isEmpty)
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
      <InPeriod results={results} of={held} />
    </>
  )
}
