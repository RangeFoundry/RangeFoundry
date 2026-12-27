import { defineConfig } from '@playwright/test'

// PORT: a port of your own choice for the app, the next one for the app that can share
const { CI, PORT, PROBE, APP_PORT, SHARE_PORT } = process.env
const ci = CI !== undefined
// 0: any free port. The servers say which, and the workers, which read this file again, find it in APP_PORT and SHARE_PORT.
const port = PORT ?? (ci ? '4173' : '0')
const sharePort = port === '0' ? '0' : String(Number(port) + 1)
/** The app built with an upload address, which nothing answers: the tests put a server in its place. */
export const shareUrl = `http://localhost:${SHARE_PORT ?? sharePort}/`
export const intakeUrl = 'http://localhost:9'
/** Nobody: the imprint of the app that can share. */
export const imprint = {
  VITE_IMPRINT_NAME: 'Erika Beispiel',
  VITE_IMPRINT_ADDRESS: 'Musterweg 12, 12345 Musterstadt',
  VITE_IMPRINT_PHONE: '+49 30 23125 000',
  VITE_IMPRINT_EMAIL: 'erika@example.org',
  VITE_IMPRINT_BUSINESS_ID: 'DE000000000-00001',
}
// one folder for each run, named by its process; the workers get the name from here
process.env.RUN_FOLDER ??= `test-results/${process.pid}`
const runFolder = process.env.RUN_FOLDER
// outside of it, for --last-failed in the next run
process.env.PLAYWRIGHT_LAST_RUN_OUTPUT_FILE ??= 'test-results/.last-run.json'
const shareApp = `${runFolder}/share-app`
// --bypass-lock: other builds and previews of this checkout may run at the same time
const preview = 'pnpm exec vite preview --strictPort --bypass-lock'

/** Smoke and accessibility runs on a phone (390 × 844, touch) and a desktop, against the built app. */
export default defineConfig({
  testDir: 'e2e',
  // probes run only when asked for, and alone
  ...(PROBE && { testMatch: '**/*.probe.ts' }),
  outputDir: runFolder,
  globalSetup: './e2e/clear-runs.ts',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // a shared runner is much slower than a desk computer
  timeout: ci ? 120_000 : 30_000,
  expect: { timeout: ci ? 20_000 : 5_000 },
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://localhost:${APP_PORT ?? port}/`, trace: 'retain-on-failure', browserName: 'chromium' },
  // each is ready once it says its port itself: an answer at an address could come from the server of another run
  webServer: [
    { command: `${preview} --port ${port}`, wait: { stdout: /http:\/\/localhost:(?<app_port>\d+)\// } },
    {
      command: `pnpm exec vite build --outDir ${shareApp} --bypass-lock && ${preview} --outDir ${shareApp} --port ${sharePort}`,
      env: { VITE_INTAKE_URL: intakeUrl, VITE_BOT_CHECK_KEY: 'test-key', ...imprint },
      wait: { stdout: /http:\/\/localhost:(?<share_port>\d+)\// },
    },
  ],
  projects: [
    {
      name: 'phone',
      grepInvert: /@webkit/,
      use: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
    },
    { name: 'desktop', grepInvert: /@webkit/, use: { viewport: { width: 1280, height: 800 } } },
    // the engine of every browser on an iPhone; it stores files in its own way
    {
      name: 'webkit',
      grep: /(share|photo-page)\.spec\.ts|@webkit/,
      use: { browserName: 'webkit', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
})
