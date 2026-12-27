import { indexedDbAutosave } from '@rangefoundry/session-file'
import { emptyShotbookFile, type ShotbookFile } from '@rangefoundry/session-model'
import { CatchBoundary } from '@tanstack/react-router'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { BookProvider, useBook } from '../src/book.tsx'
import { LastResort } from '../src/ErrorPage.tsx'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Broken(): never {
  throw new Error('no settings')
}

const showBroken = () =>
  render(
    <CatchBoundary getResetKey={() => 0} errorComponent={LastResort}>
      <Broken />
    </CatchBoundary>,
  )

const kept = 'Your sessions are still on this device.'
const session = { id: 'a', date: '2026-11-14', groups: [] }

/** Opens a file, and breaks once its save has begun. */
function Opening(): null {
  const { ready, savingSince, update } = useBook()
  useEffect(() => {
    if (ready) update((f) => ({ ...f, sessions: [session] }))
  }, [ready, update])
  if (savingSince !== undefined) throw new Error('broken')
  return null
}

it('says that no sessions are stored, and offers them once a save that was under way has ended', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const { promise: end, resolve: ended } = Promise.withResolvers<undefined>()
  const store = indexedDbAutosave()
  const slow = {
    ...store,
    save: async (file: ShotbookFile) => {
      await end
      await store.save(file)
    },
  }
  render(
    <CatchBoundary getResetKey={() => 0} errorComponent={LastResort}>
      <BookProvider store={slow}>
        <Opening />
      </BookProvider>
    </CatchBoundary>,
  )
  await screen.findByText('No sessions are stored on this device.')
  expect(screen.getByRole('alert').textContent).toContain('Shotbook does not work right now')
  expect(screen.queryByRole('button', { name: 'Save to a file' })).toBeNull()
  ended(undefined)
  await screen.findByText(kept)
  expect(screen.getByRole('button', { name: 'Save to a file' })).toBeDefined()
})

it('says that no sessions are stored when the stored copy has none', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const store = indexedDbAutosave()
  await store.load()
  await store.save(emptyShotbookFile())
  showBroken()
  await screen.findByText('No sessions are stored on this device.')
  expect(screen.queryByText(kept)).toBeNull()
})

it('speaks German where the browser does', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('de-AT')
  showBroken()
  await screen.findByText('Auf diesem Gerät sind keine Sitzungen gespeichert.')
  expect(screen.getByRole('heading', { name: 'Shotbook funktioniert gerade nicht' })).toBeDefined()
  expect(screen.getByRole('button', { name: 'App neu laden' })).toBeDefined()
})

it('says so when the browser does not give the stored copy', async () => {
  const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(indexedDB, 'open').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError')
  })
  showBroken()
  await waitFor(() => expect(logged).toHaveBeenCalledWith(expect.any(DOMException)))
  expect(screen.getByText('It is not known whether your sessions are still on this device.')).toBeDefined()
})
