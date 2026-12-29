import { AppShell, Box, Button, Center, Group, Loader, Paper, Text, useComputedColorScheme } from '@mantine/core'
import { useText } from '@rangefoundry/range-ui'
import { createRootRoute, Link, Outlet, useLocation } from '@tanstack/react-router'
import { type ReactElement, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { useBlankSessions } from '../blank-session.ts'
import { useBook } from '../book.tsx'
import { CatalogueNotice } from '../CatalogueState.tsx'
import { ErrorPage } from '../ErrorPage.tsx'
import { InstallButton } from '../InstallButton.tsx'
import { LegalLinks } from '../LegalLinks.tsx'
import { latePart } from '../late.ts'
import { useLow } from '../layout.ts'
import { LaunchedFile } from '../OpenFile.tsx'
import { startOffline } from '../offline.ts'
import { SaveNotices, SaveStatus } from '../SaveNotices.tsx'
import { ThemeSwitch } from '../Theme.tsx'
import { ButtonLink, Icon, PageHead } from '../ui.tsx'

export const Route = createRootRoute({
  component: Root,
  notFoundComponent: NotFound,
  // in place of the frame, whose links are gone with it
  errorComponent: (props) => (
    <ErrorPage {...props}>
      <LegalLinks />
    </ErrorPage>
  ),
})

const places = [
  {
    to: '/sessions',
    label: 'nav.sessions',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 11.5v1',
  },
  { to: '/stats', label: 'nav.stats', icon: 'M4 20V10M10 20V4M16 20v-7M22 20H2' },
  { to: '/library', label: 'nav.library', icon: 'M5 4v16M9 4v16M13 5l4 15M19 20H3' },
  {
    to: '/settings',
    label: 'nav.settings',
    icon: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M16 4v4M10 10v4M18 16v4',
  },
  {
    to: '/guide',
    label: 'nav.guide',
    icon: 'M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5c2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5M12 6.5v13',
  },
] as const

/** The place that had the focus when its bar went, as the phone was turned. */
let left: string | undefined

function Nav({ vertical }: { vertical: boolean }): ReactElement {
  const t = useText()
  const list = useRef<HTMLDivElement>(null)
  const isCompare = useLocation({ select: (l) => l.pathname === '/compare' })
  useLayoutEffect(() => {
    const bar = list.current
    const link = [...(bar?.querySelectorAll('a') ?? [])].find((a) => a.hash === left)
    link?.focus()
    // a bar that does not show takes no focus
    if (link && document.activeElement === link) left = undefined
    return () => {
      const on = document.activeElement
      left = on instanceof HTMLAnchorElement && bar?.contains(on) ? on.hash : undefined
    }
  }, [])
  return (
    <Group
      ref={list}
      component="ul"
      gap={vertical ? 'xs' : 0}
      wrap="nowrap"
      justify="space-around"
      p={vertical ? 'xs' : 0}
      m={0}
      style={{ listStyle: 'none', flexDirection: vertical ? 'column' : 'row', alignItems: 'stretch' }}
    >
      {places.map((p) => (
        <li key={p.to} style={{ flex: vertical ? 'none' : 'auto' }}>
          {/* Compare is a part of the statistics, with an address of its own */}
          <Link
            to={p.to}
            className="nav-link"
            {...(isCompare && p.to === '/stats' && { 'data-status': 'active', 'aria-current': 'page' })}
          >
            <Icon d={p.icon} />
            {t(p.label)}
          </Link>
        </li>
      ))}
    </Group>
  )
}

/** A small notice when this start runs a new version of the app. */
function UpdateNotice(): ReactElement | null {
  const t = useText()
  const [updated, setUpdated] = useState(false)
  useEffect(() => {
    let live = true
    startOffline().then(
      (u) => live && setUpdated(u),
      // the app works without offline use
      (e: unknown) => console.error(e),
    )
    return () => {
      live = false
    }
  }, [])
  if (!updated) return null
  return (
    <Paper className="notice update-notice" withBorder mb="md" role="status">
      <Group justify="space-between" gap="xs">
        <Text size="sm">{t('app.updated')}</Text>
        <Button variant="subtle" onClick={() => setUpdated(false)}>
          {t('close')}
        </Button>
      </Group>
    </Paper>
  )
}

/** The colour of the system bars follows the theme set in the app; until then index.html gives the system's. */
function useBarColour(): void {
  const scheme = useComputedColorScheme()
  useEffect(() => {
    // the header's, as in index.html
    const colour = scheme === 'dark' ? '#242424' : '#ffffff'
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.setAttribute('content', colour)
  }, [scheme])
}

function NotFound(): ReactElement {
  const t = useText()
  return (
    <>
      <PageHead title={t('app.notFound')} />
      <Text mb="md">{t('app.notFound.text')}</Text>
      <ButtonLink to="/sessions">{t('sessions.go')}</ButtonLink>
    </>
  )
}

const useQuestion = latePart(() => import('../OpenQuestion.tsx'))

/** The questions of an opened file: they load with the first one, and stay while the answered one fades out. */
function FileQuestion(): ReactElement | undefined {
  const { asking, answer, sayNotAsked } = useBook()
  const part = useQuestion(asking !== undefined)
  const failed = part === 'failed'
  // the read file is dropped, and the next one tries again
  const drop = useEffectEvent(() => {
    answer()
    sayNotAsked()
  })
  useEffect(() => {
    if (failed) drop()
  }, [failed])
  return failed ? undefined : part && <part.OpenQuestion />
}

/** The logo for a light header and for a dark one; the one that does not show is not loaded. */
const Logo = () =>
  [
    ['light', 'dark'],
    ['dark', 'light'],
  ].map(([on, not]) => (
    <img
      key={on}
      loading="lazy"
      src={`./brand/shotbook-${on}.svg`}
      alt=""
      height={30}
      width={77}
      className={`mantine-${not}-hidden`}
    />
  ))

function Root(): ReactElement {
  const t = useText()
  const main = useRef<HTMLElement>(null)
  const { ready, notStored } = useBook()
  // a phone held sideways has no height to spare for a bar of its own, nor the width for a rail
  const low = useLow()
  useBarColour()
  useBlankSessions()
  return (
    <AppShell
      // in calc(), as Mantine turns px into rem: the bars take no more of a phone where the text is large
      header={{ height: 'var(--header)' }}
      navbar={{ width: 120, breakpoint: 'sm', collapsed: { mobile: true, desktop: low } }}
      footer={{ height: { base: low ? 0 : 'var(--places)', sm: 0 } }}
      padding="md"
    >
      {/* a button: a link to an anchor would be a route here */}
      <Button className="skip-to-content" onClick={() => main.current?.focus()}>
        {t('app.skip')}
      </Button>
      <AppShell.Header>
        <Group h="100%" pl="md" pr={6} gap="xs" justify="space-between" wrap="nowrap">
          <Link
            to="/sessions"
            activeOptions={{ exact: true }}
            aria-label={t('app.home')}
            style={{ display: 'flex', minHeight: 44, alignItems: 'center' }}
          >
            <Logo />
          </Link>
          {low && (
            <Box component="nav" aria-label={t('nav.places')} flex={1}>
              <Nav vertical={false} />
            </Box>
          )}
          <Group gap={0} wrap="nowrap" miw={0}>
            <SaveStatus />
            {/* on a phone the warning needs the room; Settings has both too */}
            <InstallButton crowded={notStored !== undefined} />
            <ThemeSwitch crowded={notStored !== undefined} />
          </Group>
        </Group>
      </AppShell.Header>
      {!low && (
        <AppShell.Navbar aria-label={t('nav.places')} visibleFrom="sm">
          <Nav vertical />
        </AppShell.Navbar>
      )}
      <AppShell.Main ref={main} tabIndex={-1}>
        <Box maw={1100} mx="auto">
          <div className="notices">
            <UpdateNotice />
            {ready && <SaveNotices />}
            {ready && <LaunchedFile />}
            <CatalogueNotice />
            <FileQuestion />
          </div>
          {ready ? (
            <Outlet />
          ) : (
            <Center h={200}>
              <Loader aria-label={t('loading')} />
            </Center>
          )}
        </Box>
        <LegalLinks className="legal-foot" />
        {/* for the bar of a screen, over the bottom one */}
        <div className="action-bar-room" />
      </AppShell.Main>
      {!low && (
        <AppShell.Footer hiddenFrom="sm">
          <Box component="nav" aria-label={t('nav.places')} p="calc(2px)">
            <Nav vertical={false} />
          </Box>
        </AppShell.Footer>
      )}
    </AppShell>
  )
}
