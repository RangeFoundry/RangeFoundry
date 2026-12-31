/** Adds the discipline of many sessions at once, one row for each face and distance, with one tap and one Undo. */
import { Checkbox, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { daysText, dayText } from '@rangefoundry/locale-format'
import { type Cartridge, type FitCatalog, findById } from '@rangefoundry/range-catalog'
import { colon, Fold, shown, unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, type ShotbookFile, shotsFired, shownName } from '@rangefoundry/session-model'
import { isMeasured } from '@rangefoundry/session-stats'
import { addEnglish, enLater, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, useEffect, useMemo, useState } from 'react'
import {
  firedBy,
  isAtSeveral,
  type LaterBullets,
  type LaterEffect,
  type LaterKnown,
  type LaterReason,
  type LaterRow,
  type LaterValues,
  laterEffect,
  laterNeeds,
  laterRows,
  usualOf,
  withLater,
  withoutDiscipline,
  withSessions,
} from './add-later.ts'
import { useBook } from './book.tsx'
import { CartridgePicker } from './CartridgePicker.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { useFitCatalog } from './catalog.ts'
import { focusTitle } from './focus-title.ts'
import { bulletsOf } from './photos.ts'
import { DisciplineButtons } from './SessionDiscipline.tsx'
import { DistancePicker, useStarredDisciplines } from './SetupBar.tsx'
import { useSaidByTargets } from './session-discipline.ts'
import { useSettings } from './settings.tsx'
import { UndoNotice } from './UndoNotice.tsx'
import { AnchorLink, ButtonLink, Icon, PageHead } from './ui.tsx'

addEnglish(enLater)
addEnglish(enProgress)

/** What the kept photos of `sessions` say of the bullets, once all are read; without the sessions whose photos cannot be. */
function useLaterBullets(sessions: readonly Session[]): LaterBullets | undefined {
  const [bullets, setBullets] = useState<LaterBullets>()
  // an Undo may bring back sessions that were not here before
  useEffect(() => {
    let isWanted = true
    const read = sessions.map(async (s) => {
      const asked = s.groups.filter((g) => g.cartridgeId === undefined && g.shots.some(isMeasured))
      if (asked.length === 0) return [[s.id, new Map<string, number>()] as const]
      return bulletsOf(s.id, asked).then(
        (its) => [[s.id, its] as const],
        (e: unknown) => {
          console.error(e)
          return []
        },
      )
    })
    void Promise.all(read).then((all) => isWanted && setBullets(new Map(all.flat())))
    return () => {
      isWanted = false
    }
  }, [sessions])
  return bullets
}

/** What speaks against an answer, in a few words. */
function useReason(cartridges: readonly Cartridge[]): (why: LaterReason) => string {
  const t = useText()
  const { display } = useSettings()
  return (why) => {
    if (typeof why === 'string') return t(`later.${why}`)
    if ('shots' in why) return t('later.shots', { n: why.shots, of: why.of })
    if ('distance' in why) return shown('range', display, why.distance)
    return findById(cartridges, why.cartridgeId)?.name ?? why.cartridgeId
  }
}

const sentence = (parts: readonly (string | false)[]): string => parts.filter(Boolean).join(' · ')

/** What an answer leaves out and changes, "2 sessions do not go with it · the rings change in 3 sessions"; empty where neither. */
const effectText = ({ out, changed }: LaterEffect, t: Translate): string =>
  sentence([out.length > 0 && t('later.not', { n: out.length }), changed > 0 && t('later.rings', { n: changed })])

/** How many sessions are left `out`, and each reason once: "2 sessions do not go with it (65 of 60 shots, 9 mm Luger)". */
const outText = (out: LaterEffect['out'], t: Translate, reason: (why: LaterReason) => string): string =>
  `${t('later.not', { n: out.length })} (${[...new Set(out.map(({ why }) => reason(why)))].join(', ')})`

/** What to offer for `ticked`, the sessions of a row that the answer is for, which mostly look like `usual`. */
function useOffered(
  { ticked, free, usual }: { ticked: readonly Session[]; free: readonly Session[]; usual: Session },
  values: LaterValues,
  known: LaterKnown,
) {
  const { file, catalog, bullets } = known
  const session = useMemo(() => withLater(file, usual, values), [file, usual, values])
  const stars = useStarredDisciplines().favourites
  const said = useSaidByTargets(session, { bullets: bullets?.get(usual.id), stars })
  const { suggestion: alone, buttons, top } = said ?? {}
  const named = alone === undefined ? undefined : findById(catalog.disciplines, alone)
  const offered = buttons ?? (named ? [{ name: named.name, ids: [named.id] }] : [])
  const first = alone ?? top?.ids[0]
  const needs = useMemo(
    () => laterNeeds({ sessions: free, usual, first }, values, known),
    [free, usual, values, known, first],
  )
  const isReady = free.length > 0 && needs.every((key) => values[key] !== undefined)
  // of the classes of a programme each does the same
  const ids = isReady ? offered.map((o) => o.ids[0]).join(' ') : ''
  const effects = useMemo(
    () => (ids ? ids.split(' ').map((id) => laterEffect(ticked, id, values, known)) : []),
    [ids, ticked, values, known],
  )
  return {
    session,
    /** What speaks against each of them, by the id of the session, also for one that goes with none. */
    against: offered.map(({ name }, i) => ({
      name,
      why: new Map(effects[i]?.out.map((o) => [o.session.id, o.why])),
    })),
    // one that goes with none of the sessions would do nothing
    offered: offered.filter((_, i) => effects[i]?.set.length !== 0),
    top,
    needs,
    isReady,
    effects: effects.filter(({ set }) => set.length > 0),
  }
}

/** The sessions of a row, each to leave out, with the way to it and what the answers `against` do not go with. */
function Sessions(props: {
  sessions: readonly Session[]
  unticked: ReadonlySet<string>
  onSwitch: (id: string) => void
  against: ReturnType<typeof useOffered>['against']
  known: LaterKnown
}): ReactElement {
  const { sessions, unticked, onSwitch, against, known } = props
  const t = useText()
  const { language } = useSettings().display
  const { cartridges } = known.catalog
  const reason = useReason(cartridges)
  const noteOf = (s: Session): string => {
    if (isAtSeveral(s)) return reason('distances')
    const all = against.flatMap(({ name, why }) => {
      const its = why.get(s.id)
      return its ? [{ name, text: reason(its) }] : []
    })
    const names = [...Map.groupBy(all, ({ text }) => text)].map(
      ([text, its]) => `${its.map(({ name }) => name).join(', ')} (${text})`,
    )
    return names.length > 0 ? t('setup.notWith', { names: names.join(', ') }) : ''
  }
  return (
    <Stack component="ul" gap={6} p={0} m={0} style={{ listStyle: 'none' }}>
      {sessions.map((s) => {
        const day = dayText(s.date, language)
        const name = [day, shownName(s)].filter(Boolean).join(' · ')
        const fired = new Set(s.groups.flatMap((g) => firedBy(g, known.file) ?? []))
        const n = s.groups.reduce((sum, g) => sum + shotsFired(g), 0)
        const shotWith = [...fired].map((id) => reason({ cartridgeId: id }))
        const words = unbroken([name, t('count.shots', { n }), ...shotWith].join(' · '))
        const note = noteOf(s)
        return (
          <Group key={s.id} component="li" gap={4}>
            <Checkbox
              size="md"
              className="later-tick"
              checked={!unticked.has(s.id)}
              onChange={() => onSwitch(s.id)}
              label={
                <>
                  <Text span size="sm">
                    {words}
                  </Text>
                  {note && (
                    <Text span size="sm" c="dimmed">
                      {note}
                    </Text>
                  )}
                </>
              }
            />
            <span className="link-line">
              <AnchorLink
                to="/sessions/$sessionId"
                params={{ sessionId: s.id }}
                aria-label={[t('setup.session'), name].join(' ')}
              >
                <Icon d="M9 6l6 6-6 6" />
              </AnchorLink>
            </span>
          </Group>
        )
      })}
    </Stack>
  )
}

/** The distance and the cartridge, where they are missing and the discipline or the score needs them: kept here until the discipline is tapped. */
function Asked(props: {
  session: Session
  needs: readonly (keyof LaterValues)[]
  values: LaterValues
  onChange: (values: LaterValues) => void
}): ReactElement {
  const { session, needs, values, onChange } = props
  const t = useText()
  const { distance, cartridgeId } = values
  const place = { session, group: session.groups.find((g) => shotsFired(g) > 0) }
  return (
    <>
      {needs.includes('distance') && (
        <DistancePicker
          place={place}
          value={distance}
          suggestion={undefined}
          // which cartridge fits hangs on it
          onChange={(m) => onChange(m === undefined ? {} : { distance: si(m) })}
        />
      )}
      {needs.includes('cartridgeId') && (
        <CartridgePicker
          place={place}
          value={cartridgeId}
          onChange={(id) => onChange({ ...(distance && { distance }), ...(id !== undefined && { cartridgeId: id }) })}
        />
      )}
      {(distance ?? cartridgeId) !== undefined && (
        <Text size="sm" c="dimmed">
          {t('later.pending')}
        </Text>
      )}
    </>
  )
}

/** What each of the `offered` leaves out and changes, once where it is the same for all. */
function Effects({ offered, effects }: Pick<ReturnType<typeof useOffered>, 'offered' | 'effects'>): ReactElement {
  const t = useText()
  const says = effects.map((effect) => effectText(effect, t))
  if (says.every((text) => text === says[0])) return <>{says[0] && <Text size="sm">{says[0]}</Text>}</>
  return (
    <>
      {says.map(
        (text, i) =>
          text && (
            <Text key={offered[i]?.ids[0]} size="sm">
              {[offered[i]?.name, text].join(colon(t))}
            </Text>
          ),
      )}
    </>
  )
}

const toggled = (ids: ReadonlySet<string>, id: string): ReadonlySet<string> =>
  new Set(ids.has(id) ? [...ids].filter((x) => x !== id) : [...ids, id])

/** What the user has said in a row, which is stored nowhere before an answer. */
interface RowState {
  values: LaterValues
  unticked: ReadonlySet<string>
  /** What the last answer left here. */
  left: string
}

const untouched: RowState = { values: {}, unticked: new Set(), left: '' }

/** Sets a discipline on those of `ticked` that it goes with, and says what is left out. */
function useAnswer(
  ticked: readonly Session[],
  known: LaterKnown,
  { state, onChange }: { state: RowState; onChange: (state: RowState) => void },
) {
  const t = useText()
  const { update } = useBook()
  const { cartridges, disciplines } = known.catalog
  const reason = useReason(cartridges)
  return (id: string | undefined) => {
    if (id === undefined) return
    const effect = laterEffect(ticked, id, state.values, known)
    const { set, out } = effect
    const name = findById(disciplines, id)?.name ?? id
    const left = out.length > 0 ? [name, outText(out, t, reason)].join(colon(t)) : ''
    if (set.length === 0) return onChange({ ...state, left })
    onChange({ ...untouched, left })
    update((f) => withSessions(f, set), {
      text: [t('later.set', { n: set.length }), out.length > 0 && t('later.not', { n: out.length })]
        .filter(Boolean)
        .join(' '),
      action: t('undo'),
      focus: focusTitle,
      stays: true,
      // with Undo the row is as it was before the answer
      flip: () => onChange({ ...state, left: '' }),
    })
  }
}

/** The sessions on the same faces at the same distances: what is missing, and up to three disciplines to tap. */
function Row(props: {
  row: LaterRow
  known: LaterKnown
  state: RowState
  onChange: (state: RowState) => void
}): ReactElement {
  const { row, known, state, onChange } = props
  const t = useText()
  const { display } = useSettings()
  const { catalog } = known
  const reason = useReason(catalog.cartridges)
  const { values, unticked, left } = state
  const { sessions } = row
  const ticked = useMemo(() => sessions.filter((s) => !unticked.has(s.id)), [sessions, unticked])
  // no answer is for one at several distances
  const free = useMemo(() => ticked.filter((s) => !isAtSeveral(s)), [ticked])
  const usual = useMemo(() => usualOf(free, known) ?? usualOf(sessions, known), [free, sessions, known])
  // a row has at least one
  if (!usual) throw new Error('A row without a session')
  const { session, against, offered, top, needs, isReady, effects } = useOffered({ ticked, free, usual }, values, known)
  const [oldest, newest] = [sessions.at(-1)?.date ?? '', sessions[0]?.date ?? '']
  const days = oldest === newest ? dayText(newest, display.language) : daysText(oldest, newest, display.language)
  const faces = row.faceIds.map((id) => findById(catalog.faces, id)?.name ?? id)
  const title = [faces.join(' + '), row.distances.map((m) => shown('range', display, m)).join(', ')]
    .filter(Boolean)
    .join(' · ')
  const answer = useAnswer(ticked, known, { state, onChange })
  return (
    <Paper withBorder p="sm" component="section" aria-label={title}>
      <Stack gap="xs">
        <Title order={2} size="h4" className="later-words">
          {unbroken(title)}
        </Title>
        <Fold
          head={
            <Text size="sm">
              {t('results.sessions', { n: sessions.length })}, {days}
            </Text>
          }
        >
          <Sessions
            sessions={sessions}
            unticked={unticked}
            onSwitch={(id) => onChange({ ...state, unticked: toggled(unticked, id), left: '' })}
            against={against}
            known={known}
          />
        </Fold>
        <Asked
          session={session}
          needs={needs}
          values={values}
          onChange={(next) => onChange({ ...state, values: next, left: '' })}
        />
        {isReady && (
          <DisciplineButtons
            session={session}
            title={t('setup.discipline')}
            offered={offered}
            top={top}
            onPick={answer}
          />
        )}
        <Effects offered={offered} effects={effects} />
        {ticked.length > 0 && free.length === 0 && (
          <Text size="sm">
            {outText(
              ticked.map((s) => ({ session: s, why: 'distances' })),
              t,
              reason,
            )}
          </Text>
        )}
        <Text size="sm" role="status" hidden={!left}>
          {left}
        </Text>
      </Stack>
    </Paper>
  )
}

function Rows({ file, catalog }: { file: ShotbookFile; catalog: FitCatalog }): ReactElement {
  const t = useText()
  const { faces, disciplines } = catalog
  const sessions = useMemo(() => withoutDiscipline(file, { faces, disciplines }), [file, faces, disciplines])
  const rows = useMemo(() => laterRows(sessions), [sessions])
  const bullets = useLaterBullets(sessions)
  const known = useMemo(() => ({ file, catalog, bullets }), [file, catalog, bullets])
  // here and not in the row, which is gone once an answer took all of its sessions
  const [states, setStates] = useState<Record<string, RowState>>({})
  if (rows.length === 0)
    return (
      <>
        <Text>{t('later.none')}</Text>
        <ButtonLink to="/stats" mt="md">
          {t('nav.stats')}
        </ButtonLink>
      </>
    )
  // what a photo speaks against is not offered a moment before
  if (!bullets) return <CatalogueLoading />
  return (
    <Stack gap="md" maw={680}>
      <Text size="sm">{t('later.text')}</Text>
      {rows.map((row) => (
        <Row
          key={row.key}
          row={row}
          known={known}
          state={states[row.key] ?? untouched}
          onChange={(state) => setStates((all) => ({ ...all, [row.key]: state }))}
        />
      ))}
    </Stack>
  )
}

export function AddLater(): ReactElement {
  const t = useText()
  const book = useBook()
  const { cartridges, faces, disciplines, rules } = useFitCatalog() ?? {}
  const catalog = useMemo(
    () => cartridges && faces && disciplines && rules && { cartridges, faces, disciplines, rules },
    [cartridges, faces, disciplines, rules],
  )
  return (
    <>
      <PageHead title={t('later.title')} back={<AnchorLink to="/stats">{t('nav.stats')}</AnchorLink>} />
      {catalog ? <Rows file={book.file} catalog={catalog} /> : <CatalogueLoading />}
      <UndoNotice undo={book} />
    </>
  )
}
