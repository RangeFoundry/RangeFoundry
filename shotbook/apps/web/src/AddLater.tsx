/** Adds the discipline of many sessions at once, one row for each face and distance, with one tap and one Undo. */
import { Checkbox, Group, Paper, Stack, Text, Title } from '@mantine/core'
import { daysText, dayText } from '@rangefoundry/locale-format'
import { type FitCatalog, findById } from '@rangefoundry/range-catalog'
import { colon, Fold, shown, unbroken, useText } from '@rangefoundry/range-ui'
import { type Session, type ShotbookFile, shotsFired, shownName } from '@rangefoundry/session-model'
import { isMeasured } from '@rangefoundry/session-stats'
import { addEnglish, enLater, enProgress, type Translate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { type ReactElement, useEffect, useEffectEvent, useMemo, useState } from 'react'
import {
  type LaterBullets,
  type LaterEffect,
  type LaterKnown,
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
import { AnchorLink, ButtonLink, PageHead } from './ui.tsx'

addEnglish(enLater)
addEnglish(enProgress)

/** What the kept photos of `sessions` say of the bullets, once all are read. */
function useLaterBullets(sessions: readonly Session[] | undefined): LaterBullets | undefined {
  const [bullets, setBullets] = useState<LaterBullets>()
  const read = useEffectEvent(
    async (): Promise<LaterBullets> =>
      new Map(
        await Promise.all(
          (sessions ?? []).map(async (s) => {
            const asked = s.groups.filter((g) => g.cartridgeId === undefined && g.shots.some(isMeasured))
            return [s.id, asked.length > 0 ? await bulletsOf(s.id, asked) : new Map<string, number>()] as const
          }),
        ),
      ),
  )
  const isReady = sessions !== undefined
  // an answer takes sessions away, and its Undo brings back those already read
  useEffect(() => {
    let isWanted = isReady
    if (isWanted)
      void read().then(
        (found) => isWanted && setBullets(found),
        (e: unknown) => {
          console.error(e)
          if (isWanted) setBullets(new Map())
        },
      )
    return () => {
      isWanted = false
    }
  }, [isReady])
  return bullets
}

/** What an answer leaves out and changes, "2 sessions do not go with it · the rings change in 3 sessions"; empty where neither. */
const effectText = ({ out, changed }: LaterEffect, t: Translate): string =>
  [out.length > 0 && t('later.not', { n: out.length }), changed > 0 && t('later.rings', { n: changed })]
    .filter(Boolean)
    .join(' · ')

/** What to offer for `ticked`, the sessions of a row that the answer is for, which mostly look like `usual`. */
function useOffered(ticked: readonly Session[], usual: Session, values: LaterValues, known: LaterKnown) {
  const { file, catalog, bullets } = known
  const session = useMemo(() => withLater(file, usual, values), [file, usual, values])
  const stars = useStarredDisciplines().favourites
  const said = useSaidByTargets(session, { bullets: bullets?.get(usual.id), stars })
  const { suggestion: alone, buttons, top } = said ?? {}
  const named = alone === undefined ? undefined : findById(catalog.disciplines, alone)
  const offered = buttons ?? (named ? [{ name: named.name, ids: [named.id] }] : [])
  const first = alone ?? top?.ids[0]
  const needs = useMemo(
    () => laterNeeds({ sessions: ticked, usual, first }, values, known),
    [ticked, usual, values, known, first],
  )
  const isReady = ticked.length > 0 && needs.every((key) => values[key] !== undefined)
  // of the classes of a programme each does the same
  const ids = isReady ? offered.map((o) => o.ids[0]).join(' ') : ''
  const effects = useMemo(
    () => (ids ? ids.split(' ').map((id) => laterEffect(ticked, id, values, known)) : []),
    [ids, ticked, values, known],
  )
  return {
    session,
    // one that goes with none of the sessions would do nothing
    offered: offered.filter((_, i) => effects[i]?.set.length !== 0),
    top,
    needs,
    isReady,
    effects: effects.filter(({ set }) => set.length > 0),
  }
}

/** The sessions of a row, each to leave out, with the way to it and the `notWith` that it does not go with. */
function Sessions(props: {
  sessions: readonly Session[]
  unticked: ReadonlySet<string>
  onSwitch: (id: string) => void
  notWith: (session: Session) => string[]
}): ReactElement {
  const { sessions, unticked, onSwitch, notWith } = props
  const t = useText()
  const { language } = useSettings().display
  return (
    <Stack component="ul" gap={4} p={0} m={0} style={{ listStyle: 'none' }}>
      {sessions.map((s) => {
        const day = dayText(s.date, language)
        const name = [day, shownName(s)].filter(Boolean).join(' · ')
        const names = notWith(s)
        const n = s.groups.reduce((sum, g) => sum + shotsFired(g), 0)
        return (
          <Group key={s.id} component="li" gap="sm" wrap="nowrap">
            <Checkbox size="md" aria-label={name} checked={!unticked.has(s.id)} onChange={() => onSwitch(s.id)} />
            <div style={{ minWidth: 0 }}>
              <Text size="sm" className="link-line" style={{ overflowWrap: 'anywhere' }}>
                <AnchorLink to="/sessions/$sessionId" params={{ sessionId: s.id }}>
                  {name}
                </AnchorLink>{' '}
                · {t('count.shots', { n })}
              </Text>
              {names.length > 0 && <Text size="sm">{t('setup.notWith', { names: names.join(', ') })}</Text>}
            </div>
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

/** The sessions on the same faces at the same distances: what is missing, and up to three disciplines to tap. */
function Row({ row, known }: { row: LaterRow; known: LaterKnown }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const { update } = useBook()
  const { catalog } = known
  const [values, setValues] = useState<LaterValues>({})
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set())
  /** What the last answer left here. */
  const [left, setLeft] = useState('')
  const { sessions } = row
  const ticked = useMemo(() => sessions.filter((s) => !unticked.has(s.id)), [sessions, unticked])
  const usual = useMemo(() => usualOf(ticked, known) ?? usualOf(sessions, known), [ticked, sessions, known])
  // a row has at least one
  if (!usual) throw new Error('A row without a session')
  const { session, offered, top, needs, isReady, effects } = useOffered(ticked, usual, values, known)
  const [oldest, newest] = [sessions.at(-1)?.date ?? '', sessions[0]?.date ?? '']
  const days = oldest === newest ? dayText(newest, display.language) : daysText(oldest, newest, display.language)
  const faces = row.faceIds.map((id) => findById(catalog.faces, id)?.name ?? id)
  const title = [faces.join(' + '), row.distances.map((m) => shown('range', display, m)).join(', ')]
    .filter(Boolean)
    .join(' · ')
  const nameOf = (id: string) => findById(catalog.disciplines, id)?.name ?? id
  const answer = (id: string | undefined) => {
    if (id === undefined) return
    const effect = laterEffect(ticked, id, values, known)
    const { set, out, changed } = effect
    setLeft(out.length > 0 ? [nameOf(id), t('later.not', { n: out.length })].join(colon(t)) : '')
    if (set.length === 0) return
    setValues({})
    update((f) => withSessions(f, set), {
      text: [t('later.set', { n: set.length }), effectText({ set, out, changed }, t)].filter(Boolean).join(' '),
      action: t('undo'),
      focus: focusTitle,
    })
  }
  return (
    <Paper withBorder p="sm" component="section" aria-label={title}>
      <Stack gap="xs">
        <Title order={2} size="h4" style={{ overflowWrap: 'anywhere' }}>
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
            onSwitch={(id) =>
              setUnticked((ids) => new Set(ids.has(id) ? [...ids].filter((x) => x !== id) : [...ids, id]))
            }
            notWith={(s) => offered.flatMap(({ name }, i) => (effects[i]?.out.includes(s) ? [name] : []))}
          />
        </Fold>
        <Asked session={session} needs={needs} values={values} onChange={setValues} />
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
        <Row key={row.key} row={row} known={known} />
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
