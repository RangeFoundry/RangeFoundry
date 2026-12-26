import { act, fireEvent, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { closeAllWindows, closeTopWindow, Sheet, useWindow } from '../src/index.ts'
import { render } from './render.tsx'

it('closes the top sheet only, and tells when none is open', () => {
  expect(closeTopWindow()).toBe(false)
  const [below, above] = [vi.fn<() => void>(), vi.fn<() => void>()]
  const sheets = (top: boolean) => (
    <>
      <Sheet title="Below" opened onClose={below}>
        a
      </Sheet>
      <Sheet title="Above" opened={top} onClose={above}>
        b
      </Sheet>
    </>
  )
  const { rerender, unmount } = render(sheets(true))
  expect(closeTopWindow()).toBe(true)
  expect([below, above].map((f) => f.mock.calls.length)).toEqual([0, 1])
  rerender(sheets(false))
  expect(closeTopWindow()).toBe(true)
  expect([below, above].map((f) => f.mock.calls.length)).toEqual([1, 1])
  rerender(sheets(true))
  closeAllWindows()
  expect([below, above].map((f) => f.mock.calls.length)).toEqual([2, 2])
  unmount()
  expect(closeTopWindow()).toBe(false)
})

/** Where the sheet `name` lies over the page. */
const zIndexOf = (name: string) =>
  Number(
    screen
      .getByRole('dialog', { name, hidden: true })
      .closest<HTMLElement>('.mantine-Drawer-root')
      ?.style.getPropertyValue('--mb-z-index'),
  )

it('draws the sheet opened last over the others, also where it comes first in the page', async () => {
  const onClose = vi.fn<() => void>()
  const sheets = (question: boolean) => (
    <>
      <Sheet title="Question" opened={question} onClose={onClose}>
        a
      </Sheet>
      <Sheet title="Setup" opened onClose={onClose}>
        b
      </Sheet>
    </>
  )
  const { rerender } = render(sheets(false))
  rerender(sheets(true))
  await settled()
  expect(zIndexOf('Question')).toBeGreaterThan(zIndexOf('Setup'))
})

it('leaves Back to the sheet under a window that waits for an answer', () => {
  const [below, waiting] = [vi.fn<() => void>(), vi.fn<() => void>()]
  function Waiting() {
    useWindow(true, waiting, true)
    return null
  }
  render(
    <>
      <Sheet title="Below" opened onClose={below}>
        a
      </Sheet>
      <Waiting />
    </>,
  )
  expect(closeTopWindow()).toBe(true)
  expect([below, waiting].map((f) => f.mock.calls.length)).toEqual([1, 0])
})

const settled = () => act(() => new Promise((resolve) => setTimeout(resolve)))

it('Escape closes one sheet at a time', async () => {
  const [below, above] = [vi.fn<() => void>(), vi.fn<() => void>()]
  const sheets = (top: boolean) => (
    <>
      <Sheet title="Below" opened onClose={below}>
        a
      </Sheet>
      <Sheet title="Above" opened={top} onClose={above}>
        b
      </Sheet>
    </>
  )
  const { rerender } = render(sheets(true))
  await settled()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect([below, above].map((f) => f.mock.calls.length)).toEqual([0, 1])
  rerender(sheets(false))
  await settled()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect([below, above].map((f) => f.mock.calls.length)).toEqual([1, 1])
})

it('drops a second tap at the place of the one that opened it, and takes a later or another one', () => {
  const answer = vi.fn<() => void>()
  const sheet = (opened: boolean) => (
    <>
      <button type="button">Open</button>
      <Sheet title="Question" opened={opened} onClose={vi.fn<() => void>()}>
        <button type="button" onClick={answer}>
          Yes
        </button>
      </Sheet>
    </>
  )
  const { rerender } = render(sheet(false))
  const at = { detail: 1, clientX: 100, clientY: 600 }
  fireEvent.click(screen.getByRole('button', { name: 'Open' }), at)
  rerender(sheet(true))
  const yes = screen.getByRole('button', { name: 'Yes' })
  fireEvent.click(yes, { ...at, clientX: 110 })
  expect(answer).not.toHaveBeenCalled()
  fireEvent.click(yes, { ...at, clientY: 700 })
  expect(answer).toHaveBeenCalledTimes(1)
  // by keyboard
  fireEvent.click(yes, { detail: 0 })
  expect(answer).toHaveBeenCalledTimes(2)
})

it('drops a tap on a checkbox while the sheet slides in, without a tick the app does not know of', () => {
  // a phone, where the sheet slides
  innerWidth = 390
  const picked = vi.fn<() => void>()
  render(
    <Sheet title="Pick" opened onClose={vi.fn<() => void>()}>
      <input type="checkbox" onChange={picked} />
    </Sheet>,
  )
  const dialog = screen.getByRole('dialog')
  const box = screen.getByRole<HTMLInputElement>('checkbox')
  let sliding = true
  Object.assign(dialog, { getAnimations: () => (sliding ? ['transform'] : []) })
  fireEvent.click(box, { detail: 1 })
  expect([box.checked, picked.mock.calls.length]).toEqual([false, 0])
  sliding = false
  fireEvent.click(box, { detail: 1 })
  expect([box.checked, picked.mock.calls.length]).toEqual([true, 1])
})

it('keeps the second tap of the one that closed a sheet off the page, also where each tap counts as a first one', () => {
  const pressed = vi.fn<() => void>()
  const page = (opened: boolean) => (
    <>
      <button type="button" onClick={pressed}>
        Settings
      </button>
      <Sheet title="Edit" opened={opened} onClose={vi.fn<() => void>()}>
        <button type="button">Save</button>
      </Sheet>
    </>
  )
  const { rerender } = render(page(true))
  const at = { detail: 1, clientX: 100, clientY: 600 }
  fireEvent.click(screen.getByRole('button', { name: 'Save' }), at)
  rerender(page(false))
  const under = screen.getByText('Settings')
  fireEvent.click(under, { ...at, clientX: 105 })
  expect(pressed).not.toHaveBeenCalled()
  fireEvent.click(under, { ...at, clientX: 200 })
  expect(pressed).toHaveBeenCalledTimes(1)
})

it('takes a tap where it was opened, right after a key closed the sheet', () => {
  const pressed = vi.fn<() => void>()
  const page = (opened: boolean) => (
    <>
      <button type="button" onClick={pressed}>
        Open
      </button>
      <Sheet title="Edit" opened={opened} onClose={vi.fn<() => void>()}>
        a
      </Sheet>
    </>
  )
  const { rerender } = render(page(false))
  const at = { detail: 1, clientX: 300, clientY: 600 }
  fireEvent.click(screen.getByRole('button', { name: 'Open' }), at)
  rerender(page(true))
  rerender(page(false))
  fireEvent.click(screen.getByText('Open'), at)
  expect(pressed).toHaveBeenCalledTimes(2)
})
