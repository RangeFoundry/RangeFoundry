import { fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { type EditMode, ModeSwitch, modeKeys, onKeys } from '../src/index.ts'
import { render } from './render.tsx'

const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

it('tells each tap on a tool, also on the one that is on, so that the screen can turn it off', async () => {
  const onChange = vi.fn<(mode: EditMode) => void>()
  render(<ModeSwitch value="move" onChange={onChange} aim />)
  expect(['Add', 'Move', 'Delete', 'Set aim'].map(pressed)).toEqual(['false', 'true', 'false', 'false'])
  await userEvent.click(screen.getByRole('button', { name: 'Move' }))
  expect(onChange).toHaveBeenCalledExactlyOnceWith('move')
})

it('has a key for each tool, and Escape for none; on a button a letter does nothing, as speech input may send one', () => {
  const [onChange, off] = [vi.fn<(mode: EditMode) => void>(), vi.fn<() => void>()]
  render(
    <div role="presentation" onKeyDown={onKeys(modeKeys(onChange, off))}>
      tools
      <button type="button">Undo</button>
    </div>,
  )
  for (const key of ['a', 'm', 'd', 'Escape']) fireEvent.keyDown(screen.getByText('tools'), { key })
  expect(onChange.mock.calls.flat()).toEqual(['add', 'move', 'delete'])
  expect(off).toHaveBeenCalledOnce()
  for (const key of ['d', 'Escape']) fireEvent.keyDown(screen.getByRole('button'), { key })
  expect(onChange).toHaveBeenCalledTimes(3)
  expect(off).toHaveBeenCalledTimes(2)
})
