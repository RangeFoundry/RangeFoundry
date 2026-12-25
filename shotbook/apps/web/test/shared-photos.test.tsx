import { MantineProvider } from '@mantine/core'
import { createSharing, type SharedPhoto } from '@rangefoundry/photo-sharing'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SettingsProvider } from '../src/settings.tsx'
import { SharedPhotos } from '../src/share/SharedPhotos.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const photo = { secret: 's', at: 0, shots: 3, isPublic: false } as const

/** The list of a build with sharing on or switched off, with one photo never sent, one that may have arrived and one sent. */
async function showList(off: boolean) {
  const held = new Map<string, SharedPhoto>([
    ['never', { ...photo, id: 'never', state: 'waiting', open: 0 }],
    ['maybe', { ...photo, id: 'maybe', state: 'waiting', open: 1 }],
    ['sent', { ...photo, id: 'sent', state: 'sent', open: 1 }],
  ])
  const sharing = createSharing({
    url: 'https://intake.example',
    off,
    token: async () => 'token',
    online: () => true,
    store: {
      all: async () => [...held.values()],
      add: async (p) => void held.set(p.id, p),
      change: async (id, edit) => {
        const old = held.get(id)
        const next = old && edit(old)
        if (next) held.set(id, next)
        else held.delete(id)
        return next
      },
    },
  })
  const texts = await loadTranslate('en')
  render(
    <MantineProvider env="test">
      <SettingsProvider texts={texts}>
        <SharedPhotos sharing={sharing} />
      </SettingsProvider>
    </MantineProvider>,
  )
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(3))
}

const buttons = (name: RegExp) => screen.queryAllByRole('button', { name })

it('offers to send the photos that wait', async () => {
  await showList(false)
  expect(buttons(/^Send: /)).toHaveLength(2)
  expect(screen.queryByText(/^Sharing is off/)).toBeNull()
})

it('switched off says so, offers no way to send, and still deletes and removes', async () => {
  const server = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }))
  vi.stubGlobal('fetch', server)
  await showList(true)
  expect(screen.getByText(/^Sharing is off at the moment\./)).toBeTruthy()
  expect(screen.queryByText(/send it again|share it again/i)).toBeNull()
  expect(buttons(/^Send: /)).toHaveLength(0)
  expect(buttons(/^Delete: /)).toHaveLength(1)
  for (const left of [2, 1]) {
    const [remove] = buttons(/^Remove: /)
    if (remove) fireEvent.click(remove)
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(left))
  }
  // only the one that may have arrived needs the server
  expect(server.mock.calls.map(([, init]) => init?.method)).toEqual(['DELETE'])
})
