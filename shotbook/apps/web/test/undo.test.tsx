import { MantineProvider } from '@mantine/core'
import { useUndoKeys } from '@rangefoundry/range-ui'
import type { AutosaveStore } from '@rangefoundry/session-file'
import {
  historyLimit,
  inGroup,
  newGroup,
  newSession,
  type Session,
  withField,
  withGroupSetup,
  withSession,
  withVelocities,
} from '@rangefoundry/session-model'
import { loadTranslate } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { BookProvider, useBook } from '../src/book.tsx'
import { PlaceAndWeather } from '../src/SessionDetails.tsx'
import { withUnsaved } from '../src/save-unsaved.ts'
import { SettingsProvider } from '../src/settings.tsx'
import { type MarkSteps, useUndo } from '../src/undo.tsx'
import { unsavedIn } from '../src/unsaved.ts'

// the sheet of place and weather asks before a way out
vi.mock('@tanstack/react-router', async (original) => ({
  ...(await original<object>()),
  useRouter: () => ({ history: {} }),
}))

const start: Session = {
  ...newSession('s'),
  groups: [
    { ...newGroup('g', 'Group 1'), shots: [1, 2, 3].map((x) => ({ x: si(x), y: si(0) })) },
    newGroup('h', 'Group 2'),
  ],
}

const shotAt = (x: number) => ({ x: si<'length'>(x), y: si<'length'>(0) })

// each hook listens to the window
afterEach(cleanup)

/** The undo of a session in a book, on the screen of its first group until `goTo` another, and the x of that group's shots. */
async function undoOn(marks?: MarkSteps) {
  const store: AutosaveStore = {
    load: () => Promise.resolve(undefined),
    save: () => Promise.resolve(),
    changedElsewhere: () => Promise.resolve(false),
    kept: () => Promise.resolve(undefined),
    clear: () => Promise.resolve(),
  }
  const wrapper = ({ children }: { children: ReactNode }) => <BookProvider store={store}>{children}</BookProvider>
  const { result, rerender } = renderHook(
    ({ groupId, open }: { groupId: string; open?: MarkSteps | undefined }) => {
      const book = useBook()
      const session = book.file.sessions[0] ?? start
      const undo = useUndo(session, groupId, { marks: open })
      useUndoKeys(undo, true)
      return { book, session, undo, xs: session.groups[0]?.shots.map((s) => s.x) }
    },
    { wrapper, initialProps: { groupId: 'g', open: marks } },
  )
  await waitFor(() => expect(result.current.book.ready).toBe(true))
  act(() => result.current.book.update((f) => ({ ...f, sessions: [start] })))
  const keep = (...xs: number[]) =>
    act(() =>
      result.current.undo.change((s) =>
        inGroup(s, 'g', (g) => ({ ...g, shots: g.shots.filter((shot) => xs.includes(shot.x)) })),
      ),
    )
  const add = (groupId: string, ...values: number[]) =>
    act(() =>
      result.current.undo.change((s) =>
        inGroup(s, groupId, (g) =>
          withVelocities(g, [...(g.velocities ?? []), ...values.map((v) => ({ velocity: si<'velocity'>(v) }))]),
        ),
      ),
    )
  const elsewhere = (edit: (s: Session) => Session) =>
    act(() => result.current.book.update((f) => withSession(f, 's', edit)))
  const step = (way: 'undo' | 'redo') => act(() => result.current.undo[way]())
  const can = () => [result.current.undo.canUndo, result.current.undo.canRedo]
  const velocities = (i: number) => result.current.session.groups[i]?.velocities?.map((r) => r.velocity)
  return {
    result,
    keep,
    add,
    elsewhere,
    step,
    can,
    velocities,
    goTo: (groupId: string, open?: MarkSteps) => rerender({ groupId, open }),
  }
}

it('takes back a removal of several shots in one step, and Redo brings it again until the next change', async () => {
  const { result, keep } = await undoOn()
  keep(2)
  keep()
  act(() => result.current.undo.undo())
  expect(result.current.xs).toEqual([2])
  act(() => result.current.undo.undo())
  expect(result.current.xs).toEqual([1, 2, 3])
  expect([result.current.undo.canUndo, result.current.undo.canRedo]).toEqual([false, true])
  act(() => result.current.undo.redo())
  expect(result.current.xs).toEqual([2])
  act(() => result.current.undo.undo())
  keep(1, 2)
  expect(result.current.undo.canRedo).toBe(false)
  act(() => result.current.undo.undo())
  expect(result.current.xs).toEqual([1, 2, 3])
})

it('joins the presses of an arrow on one shot into one step', async () => {
  const { result } = await undoOn()
  const press = (i: number, x: number) =>
    act(() =>
      result.current.undo.change(
        (s) =>
          inGroup(s, 'g', (g) => ({ ...g, shots: g.shots.map((shot, j) => (j === i ? { ...shot, x: si(x) } : shot)) })),
        { field: `shot ${i}` },
      ),
    )
  for (const x of [5, 6, 7]) press(0, x)
  press(1, 9)
  act(() => result.current.undo.undo())
  expect(result.current.xs).toEqual([7, 2, 3])
  act(() => result.current.undo.undo())
  expect(result.current.xs).toEqual([1, 2, 3])
  expect(result.current.undo.said).toEqual({ way: 'undo', n: 2 })
  // a press after Redo, or after Undo, is a step of its own
  act(() => result.current.undo.redo())
  for (const x of [8, 9]) {
    press(0, x)
    act(() => result.current.undo.undo())
    expect(result.current.xs).toEqual([7, 2, 3])
  }
})

it('keeps no step for a text typed and taken out again, and the steps before it', async () => {
  const { result, keep, step, can } = await undoOn()
  keep(2)
  const type = (notes: string) =>
    act(() => result.current.undo.change((s) => withField(s, 'notes', notes), { field: 'notes' }))
  type('W')
  type('Wi')
  step('undo')
  expect([result.current.session.notes, result.current.xs, can()]).toEqual([undefined, [2], [true, true]])
  type('W')
  type('')
  expect([result.current.xs, can()]).toEqual([[2], [true, true]])
  step('undo')
  expect([result.current.xs, can()]).toEqual([
    [1, 2, 3],
    [false, true],
  ])
})

it('works by Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y, but not while the user types', async () => {
  const { result, keep } = await undoOn()
  keep(2)
  const field = document.body.appendChild(document.createElement('input'))
  fireEvent.keyDown(field, { key: 'z', ctrlKey: true })
  expect(result.current.xs).toEqual([2])
  field.remove()
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
  expect(result.current.xs).toEqual([1, 2, 3])
  fireEvent.keyDown(document.body, { key: 'Z', metaKey: true, shiftKey: true })
  expect(result.current.xs).toEqual([2])
  fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true })
  fireEvent.keyDown(document.body, { key: 'y', ctrlKey: true })
  expect(result.current.xs).toEqual([2])
})

it('takes back a list of velocities and brings it again as one step, and leaves the shots alone', async () => {
  const { result, keep, add, step, can, velocities } = await undoOn()
  keep(2)
  add('g', 800, 810)
  step('undo')
  expect([velocities(0), result.current.xs]).toEqual([undefined, [2]])
  step('undo')
  expect(result.current.xs).toEqual([1, 2, 3])
  step('redo')
  step('redo')
  expect([velocities(0), result.current.xs, can()]).toEqual([[800, 810], [2], [true, false]])
})

it('offers Undo and Redo only on the group of the change, also after leaving it', async () => {
  const { add, step, can, velocities, goTo } = await undoOn()
  add('g', 800)
  step('undo')
  goTo('h')
  expect(can()).toEqual([false, false])
  step('redo')
  expect(velocities(0)).toBeUndefined()
  goTo('g')
  expect(can()).toEqual([false, true])
  step('redo')
  goTo('h')
  add('h', 700)
  goTo('g')
  expect(can()).toEqual([false, false])
  goTo('h')
  step('undo')
  expect([velocities(0), velocities(1), can()]).toEqual([[800], undefined, [false, true]])
  goTo('g')
  // Redo of the other group would come next, and is not offered here
  expect(can()).toEqual([true, false])
  step('undo')
  goTo('h')
  // the change of the other group is gone, and what came after it with it
  expect(can()).toEqual([false, false])
})

it('neither brings a deleted group back nor deletes it again', async () => {
  const { result, add, elsewhere, step, can } = await undoOn()
  const ids = () => result.current.session.groups.map((g) => g.id)
  add('g', 800)
  elsewhere((s) => ({ ...s, groups: s.groups.filter((g) => g.id !== 'h') }))
  expect(can()).toEqual([false, false])
  add('g', 810)
  step('undo')
  expect([ids(), can()]).toEqual([['g'], [false, true]])
  // a group added since stays: Redo would drop it
  elsewhere((s) => ({ ...s, groups: [...s.groups, newGroup('i', 'Group 3')] }))
  expect(can()).toEqual([false, false])
  step('redo')
  expect(ids()).toEqual(['g', 'i'])
})

it('has no step for the making of a group or its session, and stops at the group as it was made', async () => {
  const { result, elsewhere, step, can } = await undoOn()
  const { book } = result.current
  const group = { ...newGroup('g', 'Group 1'), shots: [shotAt(1)] }
  /** Moves the shot of the group just made, and goes back further than there is a way. */
  const check = () => {
    const { sessions } = result.current.book.file
    expect([can(), result.current.undo.undoes]).toEqual([[false, false], undefined])
    act(() => result.current.undo.change((s) => inGroup(s, 'g', (g) => ({ ...g, shots: [shotAt(5)] }))))
    expect([can(), result.current.undo.undoes]).toEqual([[true, false], 'move shot'])
    step('undo')
    expect([result.current.book.file.sessions, can()]).toEqual([sessions, [false, true]])
    expect(result.current.undo.redoes).toBe('move shot')
    step('undo')
    expect(result.current.book.file.sessions).toEqual(sessions)
  }
  // by a photo, in a session made for it
  act(() =>
    book.update((f) => {
      const empty = { ...f, sessions: [] }
      return withUnsaved(empty, { ...unsavedIn(empty, 'camera', () => 'Group 1'), groupId: 'g' }, group)
    }),
  )
  check()
  // by Add group, after a change to another group
  act(() => book.update((f) => ({ ...f, sessions: [{ ...newSession('s'), groups: [newGroup('h', 'Group 2')] }] })))
  act(() => result.current.undo.change((s) => inGroup(s, 'h', (g) => ({ ...g, name: 'Cold' }))))
  elsewhere((s) => ({ ...s, groups: [...s.groups, group] }))
  check()
})

it('takes a photo back and brings it again with the change it came with', async () => {
  const { result, step, can } = await undoOn()
  const flip = vi.fn<() => void>()
  act(() => result.current.undo.change((s) => inGroup(s, 'g', (g) => ({ ...g, shots: [] })), { flip }))
  expect(flip).not.toHaveBeenCalled()
  expect(result.current.undo.undoes).toBe('Photo')
  step('undo')
  expect([flip.mock.calls.length, result.current.xs]).toEqual([1, [1, 2, 3]])
  expect(result.current.undo.redoes).toBe('Photo')
  step('redo')
  expect([flip.mock.calls.length, result.current.xs, can()]).toEqual([2, [], [true, false]])
})

it('steps through a removed photo, which changes no session, in its order among the changes', async () => {
  const { result, keep, step, can } = await undoOn()
  const flip = vi.fn<() => void>()
  const calls = () => [flip.mock.calls.length, result.current.xs?.length]
  const done = { text: 'Photo deleted.', action: 'Undo delete', focus: () => undefined }
  keep(1, 2)
  act(() => result.current.undo.changedOutside(done, flip))
  expect(result.current.undo.notice).toBe(done)
  keep(1)
  step('undo')
  expect(calls()).toEqual([0, 2])
  step('undo')
  expect(calls()).toEqual([1, 2])
  step('undo')
  expect([calls(), can()]).toEqual([
    [1, 3],
    [false, true],
  ])
  step('redo')
  expect(calls()).toEqual([1, 2])
  step('redo')
  expect(calls()).toEqual([2, 2])
  step('redo')
  expect([calls(), can()]).toEqual([
    [2, 1],
    [true, false],
  ])
})

it('takes back the last 100 changes, and brings them all again', async () => {
  const { result, step, can } = await undoOn()
  const move = (x: number) =>
    act(() => result.current.undo.change((s) => inGroup(s, 'g', (g) => ({ ...g, shots: [{ x: si(x), y: si(0) }] }))))
  for (let x = 1; x <= 205; x++) move(x)
  for (let i = 0; i < historyLimit; i++) step('undo')
  expect([result.current.xs, can()]).toEqual([[105], [false, true]])
  for (let i = 0; i < historyLimit; i++) step('redo')
  expect([result.current.xs, can()]).toEqual([[205], [true, false]])
})

it('keeps the typing in the same field of two groups two steps', async () => {
  const { result, step, can, goTo } = await undoOn()
  const names = () => result.current.session.groups.map((g) => g.name)
  const type = (groupId: string, name: string) =>
    act(() => result.current.undo.change((s) => inGroup(s, groupId, (g) => ({ ...g, name })), { field: 'name' }))
  type('g', 'A')
  goTo('h')
  type('h', 'B')
  step('undo')
  expect([names(), can()]).toEqual([
    ['A', 'Group 2'],
    [false, true],
  ])
  goTo('g')
  step('undo')
  expect(names()).toEqual(['Group 1', 'Group 2'])
})

it('leaves no step, no notice and keeps Redo where a group is given the value it has', async () => {
  const { result, keep, step, can } = await undoOn()
  const done = { text: 'The distance is now 100 m.', action: 'Undo', focus: () => undefined }
  const choose = (m: number) =>
    act(() =>
      result.current.undo.change((s) => inGroup(s, 'g', (g) => withGroupSetup(g, { distance: si<'length'>(m) })), {
        done,
      }),
    )
  choose(100)
  expect([can(), result.current.undo.undoes, result.current.undo.notice]).toEqual([[true, false], 'Distance', done])
  keep(2)
  step('undo')
  choose(100)
  expect([can(), result.current.undo.undoes, result.current.undo.notice]).toEqual([[true, true], 'Distance', undefined])
  step('redo')
  expect(result.current.xs).toEqual([2])
})

it('names the session note that Undo takes back', async () => {
  const { result, step } = await undoOn()
  act(() => result.current.undo.change((s) => withField(s, 'notes', 'Gusty'), { field: 'notes' }))
  expect(result.current.undo.undoes).toBe('Session note')
  step('undo')
  expect([result.current.session.notes, result.current.undo.redoes]).toEqual([undefined, 'Session note'])
})

it('takes back the place and each part of the weather alone, by its name', async () => {
  const texts = await loadTranslate('en')
  const { result, step } = await undoOn()
  const shown = () => (
    <MantineProvider env="test">
      <SettingsProvider texts={texts}>
        <PlaceAndWeather session={result.current.session} edit={result.current.undo.change} />
      </SettingsProvider>
    </MantineProvider>
  )
  const { rerender } = render(shown())
  fireEvent.click(screen.getByRole('button', { name: /^Place and weather/ }))
  for (const value of ['Club', 'Club range']) {
    fireEvent.change(screen.getByRole('textbox', { name: 'Place' }), { target: { value } })
    rerender(shown())
  }
  fireEvent.change(screen.getByRole('textbox', { name: 'Temperature (°C)' }), { target: { value: '8' } })
  rerender(shown())
  fireEvent.click(screen.getByRole('radio', { name: 'Calm' }))
  const back: unknown[] = []
  for (let i = 0; i < 3; i++) {
    back.push(result.current.undo.undoes)
    step('undo')
    const { place, conditions } = result.current.session
    back.push([place, conditions?.temperature !== undefined])
  }
  expect(back).toEqual([
    'Wind',
    ['Club range', true],
    'Temperature',
    ['Club range', false],
    'Place',
    [undefined, false],
  ])
})

it('drops the history of a session past the limit, and keeps that of the oldest one Undo comes to', async () => {
  const { result, elsewhere, can } = await undoOn()
  const made: Session[] = []
  for (let x = 1; x <= historyLimit + 2; x++) {
    act(() => result.current.undo.change((s) => inGroup(s, 'g', (g) => ({ ...g, name: String(x) }))))
    made.push(result.current.session)
  }
  const [dropped, oldest] = made
  if (!dropped || !oldest) throw new Error('no session')
  elsewhere(() => dropped)
  expect(can()).toEqual([false, false])
  elsewhere(() => oldest)
  expect(can()).toEqual([true, false])
})

/** A step of the marks at `at`, ms. */
const mark = (at: number) => ({ at, marks: [], deleted: [], beside: [], misses: 0 })

it('goes through the marks of an open photo and the changes to the group in the order they were made', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(100)
  const edit = vi.fn<MarkSteps['edit']>()
  const { result, keep, step, can, goTo } = await undoOn({ past: [], future: [], edit })
  keep(2)
  // nothing is left to bring again on the other side
  expect(edit.mock.calls).toEqual([[{ do: 'moved-on' }]])
  goTo('g', { past: [mark(50), mark(200)], future: [], edit })
  expect(result.current.undo.undoes).toBe('mark')
  step('undo')
  expect([edit.mock.lastCall, result.current.xs]).toEqual([[{ do: 'undo' }], [2]])
  goTo('g', { past: [mark(50)], future: [mark(200)], edit })
  step('undo')
  expect([edit.mock.calls.length, result.current.xs, result.current.undo.undoes]).toEqual([2, [1, 2, 3], 'mark'])
  // forth again, the change of the group comes first
  step('redo')
  expect([edit.mock.calls.length, result.current.xs, result.current.undo.redoes]).toEqual([2, [2], 'mark'])
  step('redo')
  expect(edit).toHaveBeenLastCalledWith({ do: 'redo' })
  now.mockRestore()
  goTo('g')
  expect(can()).toEqual([true, false])
})

it('has nothing to bring again once the marks took a step, and the Undo of a notice takes back what it tells of', async () => {
  const edit = vi.fn<MarkSteps['edit']>()
  const { result, keep, step, can, goTo } = await undoOn()
  keep(2)
  step('undo')
  expect(can()).toEqual([false, true])
  act(() => result.current.undo.movedOn())
  goTo('g', { past: [], future: [], edit })
  expect(can()).toEqual([false, false])
  keep(1)
  goTo('g', { past: [mark(Date.now() + 1000)], future: [], edit })
  edit.mockClear()
  act(() => result.current.undo.undoNotice())
  expect([edit.mock.calls.length, result.current.xs]).toEqual([0, [1, 2, 3]])
})
