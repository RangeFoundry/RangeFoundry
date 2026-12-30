import { ActionIcon, Box, Button, Group, Paper, Stack, Text, TextInput, Title, VisuallyHidden } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { dayText } from '@rangefoundry/locale-format'
import { colon, type Display, GroupList, useText, VelocityStats } from '@rangefoundry/range-ui'
import {
  disciplineOf,
  distanceOf,
  findSession,
  inGroup,
  maxNameLength,
  offered,
  readName,
  type Session,
  type SetupKey,
  setupKeys,
  shownName,
  testOf,
  withField,
  withMisses,
  withSession,
} from '@rangefoundry/session-model'
import {
  awaitsScore,
  cartridgeOpen,
  groupTotal,
  isOffFace,
  type SessionResults,
  type SessionStats,
  sectionsOf,
  sessionResults,
  sessionStats,
} from '@rangefoundry/session-stats'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useAddGroup } from '../add-group.ts'
import { useBook } from '../book.tsx'
import { CartridgePicker } from '../CartridgePicker.tsx'
import { useCatalogueFailed, useFitCatalog } from '../catalog.ts'
import { focusTitle } from '../focus-title.ts'
import { LastOffer, useLastOffer } from '../LastOffer.tsx'
import { OpenValues, useBullets, useOpenValues } from '../OpenValues.tsx'
import { PhotoDrop } from '../PhotoDrop.tsx'
import { PhotoBar, PhotoWays, useStartPhoto } from '../PhotoWays.tsx'
import { usePrint } from '../print.tsx'
import { SessionActions } from '../SessionActions.tsx'
import { PlaceAndWeather, SharedSetup } from '../SessionDetails.tsx'
import { ExactDiscipline, SessionDiscipline } from '../SessionDiscipline.tsx'
import { SessionHits } from '../SessionHits.tsx'
import { SessionNote } from '../SessionNote.tsx'
import { SessionScore } from '../SessionScore.tsx'
import { SessionDistance, type SetupBarProps } from '../SetupBar.tsx'
import { ShotWith } from '../ShotWith.tsx'
import { useScoring } from '../scoring.ts'
import { moreExactly } from '../session-discipline.ts'
import { useSettings } from '../settings.tsx'
import { useGroupText, useOwnShot, withoutLoad } from '../setup-text.ts'
import { useSessionDistance } from '../stages.ts'
import { type Suggested, useSuggestions } from '../suggestions.ts'
import { TestResult } from '../TestResult.tsx'
import { UndoNotice } from '../UndoNotice.tsx'
import { AnchorLink, ButtonLink, PageHead, titleWrap } from '../ui.tsx'

export const Route = createFileRoute('/sessions/$sessionId/')({ component: SessionScreen })

/** The field for the name of a session, saved as it is typed; Escape brings the earlier name back. `onClose` tells whether a key closed it. */
function NameField(props: {
  name: string | undefined
  placeholder: string
  onSave: (name: string | undefined) => void
  onClose: (byKey: boolean) => void
}): ReactElement {
  const t = useText()
  const [before] = useState(props.name)
  const [draft, setDraft] = useState(before ?? '')
  const field = useRef<HTMLInputElement>(null)
  useEffect(() => field.current?.select(), [])
  return (
    <Box
      component="form"
      style={{ gridArea: '1 / 1', alignSelf: 'start' }}
      // a longer name of a file does not stop Enter
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        props.onClose(true)
      }}
    >
      <TextInput
        ref={field}
        aria-label={t('session.name')}
        placeholder={props.placeholder}
        autoComplete="off"
        maxLength={maxNameLength}
        value={draft}
        onChange={(e) => {
          setDraft(e.currentTarget.value)
          props.onSave(readName(e.currentTarget.value))
        }}
        onBlur={() => props.onClose(false)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          if (draft !== (before ?? '')) props.onSave(before)
          props.onClose(true)
        }}
      />
    </Box>
  )
}

/** The name of a session, or the ladder or test it is, with its date below, or the date alone; a tap opens a field to name it. */
function SessionTitle({
  session,
  test,
  place,
  onRename,
}: {
  session: Session
  test: string | undefined
  /** Stands beside the date where the row that has it is far below. */
  place: string | undefined
  onRename: (name: string | undefined) => void
}): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const [editing, setEditing] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const date = dayText(session.date, display.language)
  const name = shownName(session) ?? test
  const open = () => setEditing(true)
  return (
    <Box miw={0} flex="1 1 12rem" display="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
      {editing && (
        <NameField
          name={session.name}
          placeholder={date}
          onSave={onRename}
          onClose={(byKey) => {
            setEditing(false)
            // back to where the field was opened, unless a tap elsewhere closed it
            if (byKey) requestAnimationFrame(() => button.current?.focus())
          }}
        />
      )}
      {/* keeps its room under the field, or the button that a tap goes to would move away as the field closes */}
      <Box style={{ gridArea: '1 / 1', ...(editing && { visibility: 'hidden' }) }}>
        <Group gap={4} wrap="nowrap">
          <Title order={1} size="h2" tabIndex={-1} onClick={open} style={{ cursor: 'text', ...titleWrap }}>
            {name ?? date}
          </Title>
          <ActionIcon ref={button} variant="subtle" color="gray" aria-label={t('session.rename')} onClick={open}>
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3" strokeLinejoin="round" />
            </svg>
          </ActionIcon>
        </Group>
        {(name !== undefined || place) && (
          <Text c="dimmed" size="sm" style={{ overflowWrap: 'anywhere' }}>
            {[name !== undefined && date, place].filter(Boolean).join(' · ')}
          </Text>
        )}
      </Box>
    </Box>
  )
}

/** Whether a value has been `missing` since the page was opened, as long as it is asked for `here`. */
function useAsked(missing: boolean, here: boolean): boolean {
  const [was, setWas] = useState(missing && here)
  if (missing && here && !was) setWas(true)
  return here && (was || missing)
}

/** What is suggested but for the values of an earlier session. */
const withoutEarlier = ({ suggested, from }: Suggested): Suggested => ({
  suggested: offered(suggested, { leftOpen: setupKeys.filter((key) => from[key] === 'earlier') }),
  from,
})

/** What `session` is shot for and how far away, as long as that is not set: once it is, it stays here until the page is left. `without`: the values that are offered beside it; `isDeclined`: the user wants nothing of an earlier session. */
function Unset(props: { session: Session; without: readonly SetupKey[]; isDeclined: boolean }): ReactElement | null {
  const { session, without, isDeclined } = props
  const { update } = useBook()
  const { faces, disciplines } = useScoring()
  const inWords = useSessionDistance()(session)
  const isDiscipline = testOf(session) === undefined && !without.includes('disciplineId')
  const asksDiscipline = useAsked(disciplineOf(session) === undefined, isDiscipline)
  // one with several distances says them once the catalogue is there
  const isLoaded = faces !== undefined && disciplines !== undefined
  const asksDistance = useAsked(inWords === undefined && isLoaded, !without.includes('distance'))
  const said = useSuggestions()(session)
  const setup: Omit<SetupBarProps, 'group'> = {
    session,
    ...(isDeclined ? withoutEarlier(said) : said),
    change: (edit, kind) => update((f) => withSession(f, session.id, edit), kind?.done),
  }
  // where the distance is suggested its source needs the whole width
  const hasRoom = asksDiscipline && (distanceOf(session) !== undefined || setup.suggested.distance === undefined)
  if (!asksDiscipline && !asksDistance) return null
  return (
    // dense: what the discipline offers goes below both
    <Box
      display="grid"
      style={{
        gridTemplateColumns: hasRoom && asksDistance ? 'minmax(0, 2fr) minmax(7rem, 1fr)' : 'minmax(0, 1fr)',
        gridAutoFlow: 'dense',
        gap: hasRoom ? '0 4px' : 4,
      }}
    >
      {asksDiscipline && <SessionDiscipline {...setup} asButtons />}
      {asksDistance && <SessionDistance {...setup} />}
    </Box>
  )
}

/** The score of the session, and what is still open. */
function First({ session, results }: { session: Session; results: SessionResults | undefined }): ReactElement {
  const t = useText()
  const { update } = useBook()
  const isTest = testOf(session) !== undefined
  const catalog = useFitCatalog()
  const hasFailed = useCatalogueFailed()
  const bullets = useBullets(session)
  const { last, keys, isClosed, close } = useLastOffer(session, bullets)
  const exact = useMemo(() => (catalog ? moreExactly(session, catalog) : []), [session, catalog])
  const open = useOpenValues(session, bullets, keys)
  // nothing is asked for that is offered a moment later
  const isReady = hasFailed || (catalog !== undefined && bullets !== undefined)
  const nameOf = (id: string) => session.groups.find((g) => g.id === id)?.name || t('group.unnamed')
  const onMiss = (id: string) => {
    const n = (session.groups.find((g) => g.id === id)?.misses ?? 0) + 1
    flushSync(() =>
      update((f) => withSession(f, session.id, (s) => inGroup(s, id, (g) => withMisses(g, 1))), {
        text: [nameOf(id), t('shots.misses', { n })].join(colon(t)),
        action: t('undo'),
        focus: focusTitle,
      }),
    )
    // the button goes with the last shot that is missing
    if (document.activeElement === document.body) focusTitle()
  }
  return (
    <Stack className="session-first" gap="sm">
      {!isTest && results && results.results.length > 0 && (
        <SessionScore
          of={results}
          sessionId={session.id}
          onMiss={onMiss}
          assumed={
            open &&
            open.assumed.length > 0 && (
              <CartridgePicker
                place={{ session, group: open.assumed[0] }}
                value={undefined}
                action={t('score.chooseCartridge')}
                onChange={(id) => open.pick({ key: 'cartridgeId', groups: open.assumed }, id)}
              />
            )
          }
          groupName={session.groups.length > 1 ? nameOf : undefined}
        />
      )}
      {!isTest && <ExactDiscipline session={session} exact={exact} />}
      {last && <LastOffer session={session} last={last} onClose={close} />}
      {isReady && (
        <Unset session={session} isDeclined={isClosed} without={exact.length > 0 ? [...keys, 'disciplineId'] : keys} />
      )}
      {!isTest && open && <OpenValues session={session} open={open} />}
    </Stack>
  )
}

/** The groups under their stages, each with what it alone was shot with. */
function Groups(props: {
  session: Session
  stats: SessionStats
  results: SessionResults | undefined
  d: Display
}): ReactElement {
  const { session, stats, results = { results: [] }, d } = props
  const { file } = useBook()
  const scoring = useScoring()
  const [textOf, ownOf] = [useGroupText(), useOwnShot()]
  const href = (id: string) => `#/sessions/${encodeURIComponent(session.id)}/groups/${encodeURIComponent(id)}`
  if (testOf(session)) return <TestResult {...{ session, stats, href }} />
  return (
    <GroupList
      session={session}
      sections={sectionsOf(session.groups, results)}
      stats={stats.groups}
      display={d}
      href={href}
      ownText={(g) => ownOf(session, g)}
      setupText={(g) => textOf(session, ownOf(session, g) === undefined ? g : withoutLoad(g))}
      score={(g) => groupTotal(g, scoring)}
      cartridgeOpen={(g) => cartridgeOpen(file, session, g, scoring)}
      waits={(g) => awaitsScore(file, session, g, scoring)}
      offFace={(g) => isOffFace(g, scoring)}
      faces={scoring.faces}
    />
  )
}

function AddGroup({ session }: { session: Session }): ReactElement {
  const t = useText()
  return (
    <Button variant="default" onClick={useAddGroup(session)}>
      {t('session.addGroup')}
    </Button>
  )
}

/** The velocities of all groups together, once there is one. */
function AllVelocities(props: { session: Session; stats: SessionStats; d: Display }): ReactElement | null {
  const t = useText()
  if (!props.session.groups.some((g) => g.velocities?.length)) return null
  return (
    <Paper withBorder p="sm">
      <Title order={2} size="h4" mb="xs">
        {t('session.allVelocities')}
      </Title>
      <VelocityStats stats={props.stats} display={props.d} />
    </Paper>
  )
}

/** No session of this address, but an Undo that is still on offer. */
function NotFound(): ReactElement {
  const t = useText()
  const { notice, undo } = useBook()
  const navigate = useNavigate()
  const [undone, setUndone] = useState(false)
  // not when it brought back the session of this address: then this is gone
  useEffect(() => {
    if (undone) void navigate({ to: '/sessions', replace: true })
  }, [undone, navigate])
  const undoHere = () => {
    undo()
    setUndone(true)
  }
  return (
    <>
      <PageHead title={t('session.notFound')} />
      <Text mb="md">{t('session.notHere')}</Text>
      <ButtonLink to="/sessions">{t('sessions.go')}</ButtonLink>
      <UndoNotice undo={{ notice, undo: undoHere }} />
    </>
  )
}

/** What all groups of the session say together, and what they were shot with; a test has no rings, so no target either. */
const OfAll = (props: Parameters<typeof AllVelocities>[0]): ReactElement => (
  <Stack className="session-all" gap="md">
    <AllVelocities {...props} />
    {!testOf(props.session) && <SessionHits key={props.session.id} session={props.session} />}
    <ShotWith session={props.session} />
  </Stack>
)

function SessionScreen(): ReactElement {
  const t = useText()
  const { sessionId } = Route.useParams()
  const book = useBook()
  const { file, update } = book
  const { display } = useSettings()
  const scoring = useScoring()
  const { faces } = scoring
  const startPhoto = useStartPhoto(sessionId)
  // Mantine's `sm`, where the bottom bar goes
  const phone = useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })
  const session = findSession(file, sessionId)
  const print = usePrint(session && { session })
  const missing = useCatalogueFailed()
  if (!session) return <NotFound />
  const edit = (change: (s: Session) => Session) => update((f) => withSession(f, sessionId, change))
  const stats = sessionStats(session, undefined, faces)
  const { disciplines } = scoring
  const results = faces && disciplines ? sessionResults(file, session, scoring) : undefined
  const shared = disciplineOf(session)
  const of = testOf(session)
  const test = of && t(`sheet.${of}`)
  const withoutPhoto = <AddGroup session={session} />
  return (
    <>
      <PageHead
        title={shownName(session) ?? test ?? dayText(session.date, display.language)}
        heading={
          // on a phone the menu stays beside a long name
          <Group gap="sm" justify="space-between" flex={phone ? 1 : undefined} miw={0}>
            <SessionTitle
              key={session.id}
              session={session}
              test={test}
              place={phone ? session.place : undefined}
              onRename={(name) => edit((s) => withField(s, 'name', name))}
            />
            {phone && <SessionActions session={session} leave print={print.action} />}
          </Group>
        }
        back={<AnchorLink to="/sessions">{t('nav.sessions')}</AnchorLink>}
        actions={
          !phone && (
            <>
              <PhotoWays many onStart={startPhoto} />
              {withoutPhoto}
              <SessionActions session={session} leave print={print.action} />
            </>
          )
        }
      />
      <PhotoDrop many onPhotos={startPhoto} />
      <div className="session-grid">
        {/* a key: the offer of a discipline is for this session */}
        <First key={session.id} session={session} results={results} />
        <div className="session-shared">
          <SharedSetup
            key={session.id}
            session={session}
            change={(change, kind) => update((f) => withSession(f, sessionId, change), kind?.done)}
            leavesOut={results ? results.results.some((r) => r.disciplineId === shared) : !missing}
          />
        </div>
        <Stack className="session-groups" gap="sm">
          <VisuallyHidden>
            <Title order={2}>{t('session.groups')}</Title>
          </VisuallyHidden>
          <Groups session={session} stats={stats} results={results} d={display} />
          {phone && withoutPhoto}
        </Stack>
        <Stack className="session-rows" gap="xs">
          <SessionNote session={session} onChange={(text) => edit((s) => withField(s, 'notes', text))} />
          <PlaceAndWeather session={session} edit={edit} />
        </Stack>
        <OfAll session={session} stats={stats} d={display} />
      </div>
      {phone && <PhotoBar onStart={startPhoto} />}
      <UndoNotice undo={book} />
      {print.sheet}
    </>
  )
}
