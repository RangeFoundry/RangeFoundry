import { defineConfig } from '@playwright/test'

const ci = process.env.CI !== undefined
// PORT: for a run beside another one on this machine
const port = process.env.PORT ?? '4173'
const url = `http://localhost:${port}/`
const sharePort = Number(port) + 1
/** The app built with an upload address, which nothing answers: the tests put a server in its place. */
export const shareUrl = `http://localhost:${sharePort}/`
export const intakeUrl = 'http://localhost:9'
/** Nobody: the imprint of the app that can share. */
export const imprint = {
  VITE_IMPRINT_NAME: 'Erika Beispiel',
  VITE_IMPRINT_ADDRESS: 'Musterweg 12, 12345 Musterstadt',
  VITE_IMPRINT_PHONE: '+49 30 23125 000',
  VITE_IMPRINT_EMAIL: 'erika@example.org',
  VITE_IMPRINT_BUSINESS_ID: 'DE000000000-00001',
}
const shareApp = 'node_modules/.cache/share-app'

/** Smoke and accessibility runs on a phone (390 × 844, touch) and a desktop, against the built app. */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  // a shared runner is much slower than a desk computer
  timeout: ci ? 120_000 : 30_000,
  expect: { timeout: ci ? 20_000 : 5_000 },
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url, trace: 'retain-on-failure', browserName: 'chromium' },
  // two previews of one project at a time are meant: --bypass-lock
  webServer: [
    { command: `pnpm exec vite preview --port ${port} --strictPort`, url, reuseExistingServer: !ci },
    {
      command: `pnpm exec vite build --outDir ${shareApp} && pnpm exec vite preview --outDir ${shareApp} --port ${sharePort} --strictPort --bypass-lock`,
      env: { VITE_INTAKE_URL: intakeUrl, VITE_BOT_CHECK_KEY: 'test-key', ...imprint },
      url: shareUrl,
      reuseExistingServer: !ci,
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
