import { fireEvent, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { onKeys, UndoButtons, undoKeys } from '../src/index.ts'
import { render } from './render.tsx'

it('undoes and redoes by button and by key, but leaves the keys to a text field and an open sheet', () => {
  const history = { undo: vi.fn<() => void>(), canUndo: true, redo: vi.fn<() => void>(), canRedo: false }
  render(
    <>
      <UndoButtons history={history} />
      <input aria-label="name" />
      <div role="dialog" aria-label="sheet" />
    </>,
  )
  window.addEventListener('keydown', onKeys(undoKeys(history)))
  const undo = screen.getByRole('button', { name: 'Undo' })
  fireEvent.click(undo)
  fireEvent.keyDown(undo, { key: 'z', ctrlKey: true })
  expect(history.undo).toHaveBeenCalledTimes(2)
  fireEvent.keyDown(window, { key: 'y', ctrlKey: true })
  expect(history.redo).toHaveBeenCalledOnce()
  fireEvent.keyDown(screen.getByLabelText('name'), { key: 'z', ctrlKey: true })
  fireEvent.keyDown(screen.getByLabelText('sheet'), { key: 'z', ctrlKey: true })
  expect(history.undo).toHaveBeenCalledTimes(2)
})

it('keeps the focus, and with it the keys, when the last step is undone; and says each step', () => {
  const history = { undo: vi.fn<() => void>(), canUndo: true, redo: vi.fn<() => void>(), canRedo: true }
  const { rerender } = render(<UndoButtons history={history} />)
  const undo = screen.getByRole('button', { name: 'Undo' })
  undo.focus()
  rerender(<UndoButtons history={{ ...history, canUndo: false, said: { way: 'undo', n: 1 } }} />)
  expect(undo).toHaveProperty('disabled', false)
  expect(document.activeElement).toBe(undo)
  expect(screen.getByRole('status').textContent).toBe('Undone.')
  const first = screen.getByText('Undone.')
  rerender(<UndoButtons history={{ ...history, said: { way: 'undo', n: 2 } }} />)
  // a new element, so the same words are said again
  expect(screen.getByText('Undone.')).not.toBe(first)
})

it('shows Redo once there was something to bring again, and from then on', () => {
  const history = { undo: vi.fn<() => void>(), canUndo: true, redo: vi.fn<() => void>(), canRedo: false }
  const { rerender } = render(<UndoButtons history={history} />)
  expect(screen.queryByRole('button', { name: 'Redo' })).toBeNull()
  rerender(<UndoButtons history={{ ...history, canRedo: true }} />)
  const redo = screen.getByRole('button', { name: 'Redo' })
  rerender(<UndoButtons history={history} />)
  expect(redo.getAttribute('aria-disabled')).toBe('true')
  fireEvent.click(redo)
  expect(history.redo).not.toHaveBeenCalled()
})

it('says what a step takes back in its description and its tooltip, and keeps its name', async () => {
  const history = { undo: vi.fn<() => void>(), canUndo: true, redo: vi.fn<() => void>(), canRedo: false }
  render(<UndoButtons history={{ ...history, undoes: 'move shot' }} />)
  const undo = screen.getByRole('button', { name: 'Undo' })
  expect(undo.getAttribute('aria-description')).toBe('move shot')
  fireEvent.pointerEnter(undo, { pointerType: 'mouse' })
  const tip = screen.getByRole('tooltip')
  expect(tip.textContent).toBe('Undo: move shot (Ctrl+Z)')
  // the mouse goes onto it, and a key without the focus closes it
  fireEvent.pointerLeave(undo, { relatedTarget: tip })
  expect(screen.queryByRole('tooltip')).not.toBeNull()
  fireEvent.keyDown(document.body, { key: 'Escape' })
  await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
})
