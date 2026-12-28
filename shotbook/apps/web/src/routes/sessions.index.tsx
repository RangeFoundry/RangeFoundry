import { Anchor, Button, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { findById } from '@rangefoundry/range-catalog'
import { SessionList, useText } from '@rangefoundry/range-ui'
import { isEmptyFile, type Session, today } from '@rangefoundry/session-model'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import {
  type ComponentProps,
  lazy,
  memo,
  type ReactElement,
  Suspense,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Action } from '../ActionMenu.tsx'
import { blankSession } from '../blank-session.ts'
import { useBook } from '../book.tsx'
import { useCartridges, useDisciplines, useSessionResults } from '../catalog.ts'
import { useInstall } from '../InstallButton.tsx'
import { isHomeScreenApp } from '../install-way.ts'
import { type Late, latePart } from '../late.ts'
import { PhotoBar, PhotoField, PhotoWays, useStartPhoto } from '../PhotoWays.tsx'
import { useScoring } from '../scoring.ts'
import { useSettings } from '../settings.tsx'
import { UndoNotice } from '../UndoNotice.tsx'
import { canPrint, MenuButton, NotLoaded, PageHead, PrintButton, printPage } from '../ui.tsx'
import { useOpenUnsaved } from '../unsaved.ts'

export const Route = createFileRoute('/sessions/')({ component: Sessions })

type ListActions = Late<typeof import('../list-actions.ts')>

/** The actions of the cards, the sheet of the menu and the table of shots. */
const useListActions = latePart(() => import('../list-actions.ts'))

/** Only a long list has a search. */
const useSearch = latePart(() => import('../session-search.ts'))

/** Loaded after the first screen too; until then a drop does nothing. */
const PhotoDrop = lazy(() =>
  import('../PhotoDrop.tsx').then(
    (m) => ({ default: m.PhotoDrop }),
    (e: unknown) => {
      console.error(e)
      return { default: () => <></> }
    },
  ),
)

/** From this many sessions on, the list has a search and month headings. */
const many = 8

/** The search over `sessions`, once there are many: a query, and the sessions it finds. */
function useSessionSearch(sessions: readonly Session[]) {
  const t = useText()
  const { file } = useBook()
  const cartridges = useCartridges()
  const disciplines = useDisciplines()
  const [query, setQuery] = useState('')
  const [seen, setSeen] = useState(sessions)
  const isLong = sessions.length >= many
  const search = useSearch(isLong)
  const failed = search === 'failed'
  const find = useMemo(
    () => (search && search !== 'failed' ? search.sessionFinder(file, t.language, cartridges, disciplines) : undefined),
    [search, file, cartridges, disciplines, t],
  )
  if (sessions !== seen) {
    setSeen(sessions)
    const before = new Set(seen.map((s) => s.id))
    const hits = new Set(find?.(query) ?? sessions)
    // a query hides no session that just came, such as by Undo, and none is left where its field is gone
    if (!isLong || sessions.some((s) => !before.has(s.id) && !hits.has(s))) setQuery('')
  }
  const typed = useDeferredValue(isLong ? query : '')
  // all of them until the search is there
  const found = useMemo(() => find?.(typed) ?? sessions, [find, typed, sessions])
  return { isLong, failed, query, setQuery, found, counted: find !== undefined && typed.trim() !== '' }
}

/** The address of a session: of its group, where it has only one. */
const hrefOf = ({ id, groups: [only, ...more] }: Session) =>
  [`#/sessions/${encodeURIComponent(id)}`, ...(only && more.length === 0 ? [encodeURIComponent(only.id)] : [])].join(
    '/groups/',
  )

/** The cards. A letter in the search draws none of them anew: with hundreds of them it would lag. */
const Cards = memo(function Cards(props: {
  sessions: readonly Session[]
  found: readonly Session[]
  months: boolean
  parts: ListActions
}): ReactElement {
  const { sessions, found, months, parts } = props
  const { file } = useBook()
  const { display } = useSettings()
  const { faces, disciplines, cartridges } = useScoring()
  const sessionResults = useSessionResults()
  // the same functions while a search is typed, else each card is drawn anew
  const card = useMemo(() => {
    const records = { faces, disciplines, cartridges }
    return {
      display,
      faces,
      href: hrefOf,
      cartridgeName: (id: string) => findById(cartridges ?? [], id)?.name,
      disciplineName: (id: string) => findById(disciplines ?? [], id)?.name,
      faceName: (id: string) => findById(faces ?? [], id)?.name,
      results: (s: Session) => {
        if (faces && sessionResults) return sessionResults(file, s, records)
        return s.groups.some((g) => g.faceId) ? null : undefined
      },
      actions: (s: Session) => parts && parts !== 'failed' && <parts.SessionActions session={s} />,
    }
  }, [file, display, faces, disciplines, cartridges, sessionResults, parts])
  // each part of the catalogue that loads draws all cards anew: between what the user does, and once for several parts
  const late = useDeferredValue(card)
  return <SessionList sessions={sessions} found={found} months={months} {...late} />
})

/** Whether the results say something of `sessions`: of a discipline, of the size of 5 shots with one cartridge, or of hits on one target in two sessions. */
function hasResults(sessions: readonly Session[]): boolean {
  const groups = sessions.flatMap((s) => s.groups.map((g) => ({ ...g, session: s })))
  if (groups.some((g) => g.disciplineId)) return true
  const sized = groups.filter((g) => g.cartridgeId && g.distance && g.shots.length > 1)
  const shots = Map.groupBy(sized, (g) => `${g.cartridgeId} ${g.distance}`)
  if ([...shots.values()].some((of) => of.reduce((n, g) => n + g.shots.length, 0) >= 5)) return true
  const targets = Map.groupBy(
    groups.filter((g) => g.faceId && g.shots.length > 0),
    (g) => `${g.faceId} ${g.distance}`,
  )
  return [...targets.values()].some((of) => of.some((g) => g.session !== of[0]?.session))
}

/** The way to the results over time. */
function ResultsCard(): ReactElement {
  const t = useText()
  return (
    <Paper
      withBorder
      radius="md"
      component="a"
      className="session-card"
      href="#/sessions/results"
      p="sm"
      my="md"
      display="block"
      td="none"
      c="inherit"
    >
      <Text fw={700}>{t('results.title')} ›</Text>
      <Text size="sm" c="dimmed">
        {t('results.row')}
      </Text>
    </Paper>
  )
}

/** Under the title, when the actions did not load. */
function ActionsFailed({ parts }: { parts: ListActions }): ReactElement | false {
  const t = useText()
  return parts === 'failed' && <NotLoaded sayKept>{t('sessions.actionsNotLoaded')}</NotLoaded>
}

/** Over the sessions: the offer to install, and the reminder to save a file. */
function ListCards({ parts }: { parts: ListActions }): ReactElement | null {
  return parts && parts !== 'failed' ? (
    <>
      <parts.InstallCard />
      <parts.SaveReminder />
    </>
  ) : null
}

/** The sessions with a search over them once there are many. */
function List({ parts }: { parts: ListActions }): ReactElement {
  const t = useText()
  const { sessions } = useBook().file
  const { isLong, failed, query, setQuery, found, counted } = useSessionSearch(sessions)
  const field = useRef<HTMLInputElement>(null)
  // the search may come after the user went on to a card: hidden with it, the focus would be lost
  useLayoutEffect(() => {
    if (document.activeElement?.closest('main [hidden]')) field.current?.focus()
  })
  const count =
    found.length === 0 ? t('picker.nothingFound') : t('sessions.found', { n: found.length, all: sessions.length })
  return (
    <>
      <PrintButton of={{ sessions: found, query: counted ? query : '' }} />
      <ListCards parts={parts} />
      {hasResults(sessions) && <ResultsCard />}
      {isLong && failed && <NotLoaded sayKept>{t('sessions.searchNotLoaded')}</NotLoaded>}
      {isLong && !failed && (
        <>
          <TextInput
            ref={field}
            type="search"
            aria-label={t('sessions.search')}
            placeholder={t('sessions.search')}
            autoComplete="off"
            mb="md"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
          />
          {/* there before its text, else a screen reader does not say it */}
          <Text role="status" size="sm" mb={counted ? 'sm' : 0}>
            {counted && count}
          </Text>
        </>
      )}
      <Cards sessions={sessions} found={found} months={isLong} parts={parts} />
    </>
  )
}

/** Makes a session and goes to its first group. */
function useNewSession(): () => void {
  const t = useText()
  const { update } = useBook()
  const navigate = useNavigate()
  // the second tap of a double one comes before the next screen
  const created = useRef(false)
  return () => {
    if (created.current) return
    created.current = true
    const session = blankSession(t('group.defaultName', { n: 1 }))
    update((f) => ({ ...f, sessions: [...f.sessions, session] }))
    // over too when the user goes back before that screen is there
    void navigate({
      to: '/sessions/$sessionId/groups/$groupId',
      params: { sessionId: session.id, groupId: session.groups[0]?.id ?? '' },
    }).finally(() => {
      created.current = false
    })
  }
}

/** What can be done with the file; the table of shots waits for `parts` and the catalogue. */
function useFileActions(parts: ListActions): Action[] {
  const t = useText()
  const { file, open, save } = useBook()
  const { display } = useSettings()
  const { cartridges, faces, disciplines } = useScoring()
  const csv =
    parts && parts !== 'failed' && cartridges && faces && disciplines
      ? () =>
          parts.downloadShots(file.sessions, `shotbook-${today()}.csv`, display, {
            file,
            cartridges,
            faces,
            disciplines,
          })
      : undefined
  return [
    { label: t('file.open'), run: () => void open() },
    { label: t('file.save'), run: () => void save() },
    { label: t('file.csv'), run: () => csv?.(), disabled: !csv },
    ...(canPrint() ? [{ label: t('print'), run: () => void printPage() }] : []),
  ]
}

/** On a phone: the title, and the other actions in a menu. */
function PhoneHead({ parts, actions }: { parts: ListActions; actions: Action[] }): ReactElement {
  const t = useText()
  const title = t('nav.sessions')
  const [opened, setOpened] = useState(false)
  return (
    <Group wrap="nowrap" justify="space-between" flex={1}>
      <Title order={1} size="h2" tabIndex={-1}>
        {title}
      </Title>
      {parts !== 'failed' && (
        <MenuButton aria-label={t('session.actions', { session: title })} onClick={() => setOpened(true)} />
      )}
      {/* a tap before it is there opens it once it is */}
      {parts && parts !== 'failed' && (
        <parts.ActionSheet title={title} actions={actions} opened={opened} onClose={() => setOpened(false)} />
      )}
    </Group>
  )
}

/** On an iPhone or iPad before the first session: the app on the Home Screen starts empty, so it is best put there first. */
function HomeScreenFirst(): ReactElement | null {
  const t = useText()
  const { way, start, steps } = useInstall()
  if (way !== 'share-menu') return null
  return (
    <div>
      <Text size="sm" c="dimmed">
        {t('install.first')}
      </Text>
      <div className="link-line">
        <Anchor component="button" type="button" size="sm" onClick={start}>
          {t('install.how')}
        </Anchor>
      </div>
      {steps}
    </div>
  )
}

/** A drawn target to try the app with; its picture loads on the tap. */
function TryExample(): ReactElement {
  const t = useText()
  const open = useOpenUnsaved()
  const [state, setState] = useState<'loading' | 'failed'>()
  const here = useRef(false)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  const start = async () => {
    setState('loading')
    try {
      const own = await (await import('../example.ts')).exampleGroup(t)
      // the user may have gone on meanwhile
      if (here.current) open(own)
    } catch (e) {
      console.error(e)
      setState('failed')
    }
  }
  return (
    <div>
      <Button
        className="words-wrap"
        variant="subtle"
        fullWidth
        loading={state === 'loading'}
        onClick={() => void start()}
      >
        {t('example.try')}
      </Button>
      <Text size="sm" c="var(--mantine-color-error)" ta="center" role="status">
        {state === 'failed' && t('example.notLoaded')}
      </Text>
    </div>
  )
}

/** Without a session: where to start, and what the app does. */
function FirstStart(props: {
  onStart: ComponentProps<typeof PhotoField>['onStart']
  create: () => void
}): ReactElement {
  const t = useText()
  const { file, open, save } = useBook()
  return (
    <Stack maw={480} mb="md">
      <PhotoField title={t('sessions.photo')} many onStart={props.onStart} />
      <TryExample />
      <Text>{t('sessions.first')}</Text>
      <Text size="sm" c="dimmed">
        {t('sessions.photoStays')}
      </Text>
      <HomeScreenFirst />
      <Group gap="xs">
        <Button variant="default" onClick={() => void open()}>
          {t('file.open')}
        </Button>
        {/* target faces or weapons of the user's own */}
        {!isEmptyFile(file) && (
          <Button variant="default" onClick={() => void save()}>
            {t('file.save')}
          </Button>
        )}
        <Button variant="default" onClick={props.create}>
          {t('sessions.withoutPhoto')}
        </Button>
      </Group>
    </Stack>
  )
}

/** In the Home Screen app of an iPhone or iPad while it is empty: where sessions made in the browser are, and how to get them. */
function CarryOverHint(): ReactElement | null {
  const t = useText()
  const { file, loadProblems } = useBook()
  if (!isHomeScreenApp() || file.sessions.length > 0 || loadProblems) return null
  return (
    <Paper withBorder p="sm" mb="md" role="note" aria-label={t('install.carryOver.label')}>
      <Text size="sm" fw={700}>
        {t('install.carryOver.title')}
      </Text>
      <Text size="sm">{t('install.carryOver')}</Text>
    </Paper>
  )
}

function Sessions(): ReactElement {
  const t = useText()
  const book = useBook()
  const isEmpty = book.file.sessions.length === 0
  const parts = useListActions(!isEmpty)
  const fileActions = useFileActions(parts)
  const create = useNewSession()
  const startPhoto = useStartPhoto()
  const phone = useMediaQuery('(max-width: 47.99em)', false, { getInitialValueInEffect: false })
  const withoutPhoto: Action = { label: t('sessions.withoutPhoto'), run: create }
  const actions = phone ? [withoutPhoto, ...fileActions] : fileActions
  return (
    <>
      <PageHead
        title={t('nav.sessions')}
        heading={!isEmpty && phone && <PhoneHead parts={parts} actions={actions} />}
        actions={
          !isEmpty &&
          !phone && (
            <>
              <PhotoWays many onStart={startPhoto} />
              <Button variant="default" onClick={create}>
                {withoutPhoto.label}
              </Button>
            </>
          )
        }
      />
      {!isEmpty && <ActionsFailed parts={parts} />}
      <Suspense fallback={null}>
        <PhotoDrop many onPhotos={startPhoto} />
      </Suspense>
      {/* not before the stored sessions are read */}
      {isEmpty && book.ready && <FirstStart onStart={startPhoto} create={create} />}
      {/* on a phone when the menu did not load: a file can always be saved */}
      {!isEmpty && (!phone || parts === 'failed') && (
        <Group gap="xs" mb="md">
          {actions.map((a) => (
            <Button key={a.label} variant="default" onClick={a.run} disabled={a.disabled ?? false}>
              {a.label}
            </Button>
          ))}
        </Group>
      )}
      <CarryOverHint />
      {!isEmpty && <List key={book.list} parts={parts} />}
      {!isEmpty && phone && <PhotoBar onStart={startPhoto} />}
      <UndoNotice undo={book} />
    </>
  )
}
