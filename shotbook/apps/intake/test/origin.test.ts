import { expect, it } from 'vitest'
import worker from '../src/index.ts'

type Env = Parameters<typeof worker.fetch>[1]

// called directly: the local runtime drops an empty header before the Worker sees it
const ask = (origin: string) =>
  worker.fetch(
    new Request('https://intake.example/photos/x', { method: 'OPTIONS', headers: { Origin: origin } }),
    { ALLOWED_ORIGINS: 'https://a.example  https://b.example ' } as Env,
    {} as ExecutionContext,
  )

it('refuses an empty origin when the configuration has a space too many', async () => {
  expect((await ask('https://b.example')).status).toBe(204)
  expect((await ask('')).status).toBe(403)
})
