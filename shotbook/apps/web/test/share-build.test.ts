import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

it.each([
  ['no address', '', '', { offers: false, connected: false }],
  ['an address', 'https://intake.example', '', { offers: true, connected: true }],
  ['sharing switched off', 'https://intake.example', '1', { offers: false, connected: true }],
])('a build with %s', async (_, url, off, expected) => {
  vi.stubEnv('VITE_INTAKE_URL', url)
  vi.stubEnv('VITE_BOT_CHECK_KEY', url && 'key')
  vi.stubEnv('VITE_SHARING_OFF', off)
  const { offersSharing, sharing } = await import('../src/share/index.ts')
  expect({ offers: offersSharing, connected: sharing.connected }).toEqual(expected)
})
