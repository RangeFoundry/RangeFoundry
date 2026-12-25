// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import config from '../vite.config.ts'

afterEach(() => void vi.unstubAllEnvs())

const build = (env: Record<string, string>) => {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
  return () => config({ mode: 'production', command: 'build' })
}
const sharing = { VITE_INTAKE_URL: 'https://intake.example', VITE_BOT_CHECK_KEY: 'key' }
const imprint = {
  VITE_IMPRINT_NAME: 'Erika Beispiel',
  VITE_IMPRINT_ADDRESS: 'Musterweg 12, 12345 Musterstadt',
  VITE_IMPRINT_EMAIL: 'erika@example.org',
}

it('builds without sharing and imprint, with an imprint alone and with both', () => {
  expect(build({})).not.toThrow()
  expect(build(imprint)).not.toThrow()
  expect(build(sharing)).not.toThrow()
})

it.each(Object.keys(imprint))('stops a build that shares photos without %s', (name) => {
  expect(build({ ...sharing, ...imprint, [name]: ' ' })).toThrow(`need ${name} (`)
  expect(build({ VITE_SHARING_OFF: '1' })).toThrow(name)
})

it('stops a build that shares photos without any of them', () => {
  expect(build(sharing)).toThrow('need VITE_IMPRINT_NAME, VITE_IMPRINT_ADDRESS, VITE_IMPRINT_EMAIL (')
})

it.each(['nobody', 'erika@example', 'erika@@example.org', 'Erika <erika@example.org>', 'a@b.org, c@d.org'])(
  'stops a build with the email %s',
  (email) => {
    expect(build({ ...imprint, VITE_IMPRINT_EMAIL: email })).toThrow('VITE_IMPRINT_EMAIL is no email address')
  },
)

it('stops a build with a space around a value', () => {
  expect(build({ ...imprint, VITE_IMPRINT_NAME: 'Erika Beispiel ' })).toThrow('VITE_IMPRINT_NAME: no space')
})

it('stops a build with a part of the imprint', () => {
  expect(build({ VITE_IMPRINT_PHONE: '1' })).toThrow('VITE_IMPRINT_NAME, VITE_IMPRINT_ADDRESS, VITE_IMPRINT_EMAIL')
})
