import '@mantine/core/styles.css'
import './app.css'
import { MantineProvider } from '@mantine/core'
import { closeAllWindows, closeTopWindow } from '@rangefoundry/range-ui'
import { english } from '@rangefoundry/shotbook-texts'
import { CatchBoundary, createHashHistory, createRouter, parseSearchWith, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BookProvider } from './book.tsx'
import { ErrorPage, LastResort } from './ErrorPage.tsx'
import { followKeyboard } from './keyboard.ts'
import { refuseDrops } from './refuse-drops.ts'
import { routeTree } from './routeTree.gen.ts'
import { loadTexts, SettingsProvider, storedLanguage } from './settings.tsx'
import { theme } from './theme.ts'

// An address typed into the open app has no index, by which the router tells Back from Forward: it gets the next one,
// before the router, whose listener comes after this one, reads it. Its own replaceState would count this as a move.
window.addEventListener('popstate', () => {
  if (window.history.state !== null) return
  // oxlint-disable-next-line no-underscore-dangle -- the router's own name
  const index = router.history.location.state.__TSR_index + 1
  History.prototype.replaceState.call(window.history, { __TSR_index: index, key: `typed-${index}` }, '')
})

// hash routes: the app is static files, so a reload on any screen works on any host
const router = createRouter({
  routeTree,
  history: createHashHistory(),
  scrollRestoration: true,
  defaultErrorComponent: ErrorPage,
  // a number stays as it was typed: a search for 1.10 is not one for 1.1
  parseSearch: parseSearchWith((text) => {
    const value: unknown = JSON.parse(text)
    return typeof value === 'number' && String(value) !== text ? text : value
  }),
})

// Back closes the top window and stays on the screen; Forward or a typed address closes them all on the way. The first
// blocker, so it comes before a screen's question about leaving.
router.history.block({
  blockerFn: ({ action }) => {
    if (action === 'BACK') return closeTopWindow()
    if (action === 'FORWARD' || action === 'GO') closeAllWindows()
    return false
  },
  enableBeforeUnload: false,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

refuseDrops()

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root')
// the first screen is drawn in the chosen language; in English when its texts do not load
const texts = await loadTexts(storedLanguage()).catch((e: unknown) => {
  console.error(e)
  return english
})
followKeyboard()
createRoot(root).render(
  <StrictMode>
    <CatchBoundary getResetKey={() => 0} errorComponent={LastResort}>
      <MantineProvider theme={theme} defaultColorScheme="auto">
        <SettingsProvider texts={texts}>
          <BookProvider>
            <RouterProvider router={router} />
          </BookProvider>
        </SettingsProvider>
      </MantineProvider>
    </CatchBoundary>
  </StrictMode>,
)
// the screen of a group, for a photo chosen after the connection went
router
  .loadRouteChunk(router.routesById['/sessions/$sessionId/groups/$groupId'])
  ?.catch((e: unknown) => console.error(e))
// apart from the first screen's code; without an address nothing can be deleted
if (import.meta.env.VITE_INTAKE_URL)
  import('./share/index.ts').then(
    ({ keepDeleting }) => keepDeleting(),
    (e: unknown) => console.error(e),
  )
