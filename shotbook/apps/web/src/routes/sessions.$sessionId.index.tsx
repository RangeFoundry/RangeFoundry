import { ActionIcon, Box, Button, Group, Paper, SimpleGrid, Stack, Text, TextInput, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { dayText } from '@rangefoundry/locale-format'
import { colon, type Display, GroupList, useText, VelocityStats } from '@rangefoundry/range-ui'
import {
  distanceOf,
  findSession,
  inGroup,
  maxNameLength,
  readName,
  type Session,
  shownName,
  withField,
  withMisses,
  withSession,
} from '@rangefoundry/session-model'
import {
  awaitsScore,
  cartridgeOpen,
  groupTotal,
  isOffFace,
  resultKey,
  type SessionStats,
  sessionResults,
  sessionStats,
} from '@rangefoundry/session-stats'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { type ReactElement, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useAddGroup } from '../add-group.ts'
import { useBook } from '../book.tsx'
import { useTargetFaces } from '../catalog.ts'
import { focusTitle } from '../focus-title.ts'
import { GroupNav } from '../GroupNav.tsx'
import { OpenValues } from '../OpenValues.tsx'
import { PhotoDrop } from '../PhotoDrop.tsx'
import { PhotoBar, PhotoWays, useStartPhoto } from '../PhotoWays.tsx'
import { usePrint } from '../print.tsx'
import { SessionActions } from '../SessionActions.tsx'
import { NextSetup, PlaceAndWeather } from '../SessionDetails.tsx'
import { SessionNote } from '../SessionNote.tsx'
import { SessionScore } from '../SessionScore.tsx'
import { SessionDiscipline, SessionDistance, type SetupBarProps } from '../SetupBar.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { useGroupText } from '../setup-text.ts'
import { useSuggestions } from '../suggestions.ts'
import { UndoNotice } from '../UndoNotice.tsx'
import { AnchorLink, PageHead } from '../ui.tsx'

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

/** The name of a session with its date below, or the date alone; a tap opens a field to name it. */
function SessionTitle({
  session,
  onRename,
}: {
  session: Session
  onRename: (name: string | undefined) => void
}): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const [editing, setEditing] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const date = dayText(session.date, display.language)
  const name = shownName(session)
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
          <Title order={1} size="h2" tabIndex={-1} onClick={open} style={{ cursor: 'text', overflowWrap: 'anywhere' }}>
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
        {name !== undefined && <Text c="dimmed">{date}</Text>}
      </Box>
    </Box>
  )
}

/** What the session is shot for, and its score. */
function Result({ session }: { session: Session }): ReactElement {
  const t = useText()
  const { file, update } = useBook()
  const records = useScoring()
  const { faces, disciplines } = records
  const results = faces && disciplines ? sessionResults(file, session, records).results : []
  // that of a stage has the page of the whole beside it
  const own = results.flatMap((r) => (r.stageOf === undefined ? (resultKey(r) ?? []) : []))
  const setup: Omit<SetupBarProps, 'group'> = {
    session,
    ...useSuggestions()(session),
    change: (edit, kind) => update((f) => withSession(f, session.id, edit), kind?.done),
  }
  // where the distance is suggested its source needs the whole width
  const hasRoom = distanceOf(session) !== undefined || setup.suggested.distance === undefined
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
    // beside each other on a computer: six groups and the note stay in view
    <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm" style={{ alignItems: 'start' }}>
      <Box>
        {/* dense: what the discipline offers goes below both */}
        <Box
          display="grid"
          style={{
            gridTemplateColumns: hasRoom ? 'minmax(0, 2fr) minmax(7rem, 1fr)' : 'minmax(0, 1fr)',
            gridAutoFlow: 'dense',
            gap: hasRoom ? '0 4px' : 4,
          }}
        >
          <SessionDiscipline {...setup} />
          <SessionDistance {...setup} />
        </Box>
        {own.length > 0 && file.sessions.length > 1 && (
          <Text size="sm" className="link-line">
            <AnchorLink
              to="/sessions/results/{-$disciplineId}"
              params={{ disciplineId: own.length > 1 ? undefined : own[0] }}
            >
              {t('results.over')}
            </AnchorLink>
          </Text>
        )}
      </Box>
      <SessionScore session={session} onMiss={onMiss} groupName={session.groups.length > 1 ? nameOf : undefined} />
    </SimpleGrid>
  )
}

/** The groups, each with what it was shot with as far as that is set. */
function Groups({ session, stats, d }: { session: Session; stats: SessionStats; d: Display }): ReactElement {
  const { file } = useBook()
  const scoring = useScoring()
  const textOf = useGroupText()
  return (
    <GroupList
      session={session}
      stats={stats.groups}
      display={d}
      href={(id) => `#/sessions/${encodeURIComponent(session.id)}/groups/${encodeURIComponent(id)}`}
      setupText={(g) => textOf(session, g)}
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
      <PageHead title={t('session.notFound')} back={<AnchorLink to="/sessions">{t('nav.sessions')}</AnchorLink>} />
      <Text>{t('session.notHere')}</Text>
      <UndoNotice undo={{ notice, undo: undoHere }} />
    </>
  )
}

function SessionScreen(): ReactElement {
  const t = useText()
  const { sessionId } = Route.useParams()
  const book = useBook()
  const { file, update } = book
  const { display } = useSettings()
  const faces = useTargetFaces()
  const startPhoto = useStartPhoto(sessionId)
  // Mantine's `sm`, where the bottom bar goes
  const phone = useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })
  const session = findSession(file, sessionId)
  const print = usePrint(session && { session })
  if (!session) return <NotFound />
  const edit = (change: (s: Session) => Session) => update((f) => withSession(f, sessionId, change))
  const stats = sessionStats(session, undefined, faces)
  const withoutPhoto = <AddGroup session={session} />
  return (
    <>
      <PageHead
        title={shownName(session) ?? dayText(session.date, display.language)}
        heading={
          // on a phone the menu stays beside a long name
          <Group gap="sm" justify="space-between" flex={phone ? 1 : undefined} miw={0}>
            <SessionTitle
              key={session.id}
              session={session}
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
        <GroupNav session={session} />
        <Stack className="session-groups" gap="sm">
          {/* a key: the offer of a discipline is for this session */}
          <Result key={session.id} session={session} />
          <OpenValues key={`open ${session.id}`} session={session} />
          <Title order={2} size="h4">
            {t('session.groups')}
          </Title>
          <Groups session={session} stats={stats} d={display} />
          {phone && withoutPhoto}
        </Stack>
        <Stack className="session-rows" gap="xs">
          <SessionNote session={session} onChange={(text) => edit((s) => withField(s, 'notes', text))} />
          <PlaceAndWeather session={session} edit={edit} />
          <NextSetup session={session} edit={edit} />
        </Stack>
        <AllVelocities session={session} stats={stats} d={display} />
      </div>
      {phone && <PhotoBar onStart={startPhoto} />}
      <UndoNotice undo={book} />
      {print.sheet}
    </>
  )
}
