import type { Reading, Shot } from '@rangefoundry/session-model'
import { act, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { EntryEditor, ShotForm } from '../src/index.ts'
import { metric, mm, ms, render, us } from './render.tsx'

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const tick = (name: string) => userEvent.click(screen.getByRole('checkbox', { name }))
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name)

describe('ShotForm', () => {
  it('adds the shot in SI, on Enter too, and is empty for the next, at X', async () => {
    const onAdd = vi.fn<(shot: Shot) => void>()
    render(<ShotForm display={metric} onAdd={onAdd} />)
    await userEvent.type(field('X (mm)'), '12.5')
    await userEvent.type(field('Y (mm)'), '4')
    await press('Change the sign of Y')
    await tick('Cold bore')
    await press('Add shot')
    expect(onAdd).toHaveBeenLastCalledWith({ x: 0.0125, y: -0.004, coldBore: true })
    expect(document.activeElement).toBe(field('X (mm)'))
    await userEvent.keyboard('1{Tab}2{Enter}')
    expect(onAdd).toHaveBeenLastCalledWith({ x: 0.001, y: 0.002 })
    expect(onAdd).toHaveBeenCalledTimes(2)
  })

  it('goes on with the digits after the sign of an empty field, and leaves the focus where a value stands', async () => {
    render(<ShotForm display={metric} onAdd={() => {}} />)
    await press('Change the sign of Y')
    await userEvent.keyboard('7')
    expect(field('Y (mm)').value).toBe('-7')
    await press('Change the sign of Y')
    expect(field('Y (mm)').value).toBe('7')
  })

  it('says what is missing once it is asked to add, not before', async () => {
    const onAdd = vi.fn<(shot: Shot) => void>()
    render(<ShotForm display={metric} onAdd={onAdd} />)
    await userEvent.type(field('X (mm)'), '1')
    expect(screen.queryByText('Missing')).toBeNull()
    await press('Add shot')
    expect(screen.getByText('Missing')).toBeTruthy()
    expect(document.activeElement).toBe(field('Y (mm)'))
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('takes a double click on Add shot as one', async () => {
    const onAdd = vi.fn<(shot: Shot) => void>()
    render(<ShotForm display={metric} onAdd={onAdd} />)
    await userEvent.type(field('X (mm)'), '1')
    await userEvent.type(field('Y (mm)'), '2')
    await userEvent.dblClick(screen.getByRole('button', { name: 'Add shot' }))
    expect(onAdd).toHaveBeenCalledOnce()
    expect(screen.queryByText('Missing')).toBeNull()
  })

  it('takes no coordinate beyond any sheet, and says how far it may go', async () => {
    const onAdd = vi.fn<(shot: Shot) => void>()
    render(<ShotForm display={metric} onAdd={onAdd} />)
    await userEvent.type(field('X (mm)'), '10001')
    await userEvent.type(field('Y (mm)'), '2{Enter}')
    expect(screen.getByText('Enter a number from −10000 to 10000.')).toBeTruthy()
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('reads inches, and asks which number an ambiguous one is', async () => {
    const onAdd = vi.fn<(shot: Shot) => void>()
    render(<ShotForm display={us} onAdd={onAdd} />)
    await userEvent.type(field('X (in)'), '1')
    await userEvent.type(field('Y (in)'), '2,850')
    expect(screen.getByText('Type 2850 or 2.850.')).toBeTruthy()
    await userEvent.keyboard('{Enter}')
    expect(onAdd).not.toHaveBeenCalled()
    await userEvent.clear(field('Y (in)'))
    await userEvent.type(field('Y (in)'), '0.5{Enter}')
    expect(onAdd.mock.lastCall?.[0].x).toBeCloseTo(0.0254, 12)
    expect(onAdd.mock.lastCall?.[0].y).toBeCloseTo(0.0127, 12)
  })

  it('tells what closing would add: nothing while empty, the whole shot, and that a half one is not ready', async () => {
    const onDraft = vi.fn<(shot: Shot | undefined, ready: boolean) => void>()
    render(<ShotForm display={metric} onAdd={() => {}} onDraft={onDraft} />)
    expect(onDraft).toHaveBeenLastCalledWith(undefined, true)
    await userEvent.type(field('X (mm)'), '1')
    expect(onDraft).toHaveBeenLastCalledWith(undefined, false)
    await userEvent.type(field('Y (mm)'), '2')
    expect(onDraft).toHaveBeenLastCalledWith({ x: 0.001, y: 0.002 }, true)
  })
})

describe('EntryEditor', () => {
  // a photo gives more digits than are shown
  const hole: Shot = { x: mm(12.345678), y: mm(-3.000049), holeDiameter: mm(7.8) }

  it('gives a hole flags, and keeps what was not touched to the last digit', async () => {
    const onSave = vi.fn<(shot: Shot) => void>()
    render(<EntryEditor entry={hole} display={metric} onSave={onSave} onDelete={() => {}} />)
    expect(field('X (mm)').value).toBe('12.346')
    await tick('Flyer: shown, not counted')
    await press('Done')
    expect(onSave).toHaveBeenLastCalledWith({ ...hole, excluded: true })
    await tick('Flyer: shown, not counted')
    await press('Done')
    expect(onSave.mock.lastCall?.[0]).toBe(hole)
  })

  it('replaces a saved value by the first digit, and turns its sign', async () => {
    const onSave = vi.fn<(shot: Shot) => void>()
    render(<EntryEditor entry={hole} display={metric} onSave={onSave} onDelete={() => {}} />)
    act(() => field('X (mm)').focus())
    await userEvent.keyboard('4.5')
    await press('Change the sign of X')
    await press('Done')
    expect(onSave).toHaveBeenCalledWith({ ...hole, x: mm(-4.5) })
  })

  it('takes a pasted − off with ± too', async () => {
    const onSave = vi.fn<(shot: Shot) => void>()
    render(<EntryEditor entry={{ ...hole, x: mm(-4) }} display={metric} onSave={onSave} onDelete={() => {}} />)
    await userEvent.clear(field('X (mm)'))
    await userEvent.type(field('X (mm)'), '−5')
    await press('Change the sign of X')
    await press('Done')
    expect(onSave.mock.lastCall?.[0].x).toBeCloseTo(0.005, 12)
  })

  it('corrects a typed value, and clears flags without leaving false behind', async () => {
    const onSave = vi.fn<(shot: Shot) => void>()
    const entry: Shot = { ...hole, coldBore: true, excluded: true }
    render(<EntryEditor entry={entry} display={metric} onSave={onSave} onDelete={() => {}} />)
    await userEvent.clear(field('X (mm)'))
    expect(screen.getByRole('button', { name: 'Done' }).hasAttribute('disabled')).toBe(true)
    await userEvent.type(field('X (mm)'), '-4')
    await tick('Cold bore')
    await tick('Flyer: shown, not counted')
    await userEvent.type(field('Y (mm)'), '{Enter}')
    expect(onSave).toHaveBeenCalledWith({ x: -0.004, y: hole.y, holeDiameter: hole.holeDiameter })
  })

  it('corrects a velocity of the list, which cannot be empty or 0, and deletes', async () => {
    const onSave = vi.fn<(reading: Reading) => void>()
    const onDelete = vi.fn<() => void>()
    render(<EntryEditor entry={{ velocity: ms(1810) }} display={metric} onSave={onSave} onDelete={onDelete} />)
    expect(screen.queryByLabelText('X (mm)')).toBeNull()
    await userEvent.clear(field('Velocity (m/s)'))
    expect(screen.getByText('Missing')).toBeTruthy()
    await userEvent.type(field('Velocity (m/s)'), '0{Enter}')
    expect(screen.getByText('Must be over 0')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
    await userEvent.clear(field('Velocity (m/s)'))
    await userEvent.type(field('Velocity (m/s)'), '810{Enter}')
    expect(onSave).toHaveBeenCalledWith({ velocity: 810 })
    await press('Delete')
    expect(onDelete).toHaveBeenCalledOnce()
  })

  it('tells what closing would save: the entry itself without a change, and no unreadable field', async () => {
    const onDraft = vi.fn<(shot: Shot, ready: boolean) => void>()
    render(<EntryEditor entry={hole} display={metric} onSave={() => {}} onDelete={() => {}} onDraft={onDraft} />)
    expect(onDraft.mock.lastCall?.[0]).toBe(hole)
    await tick('Flyer: shown, not counted')
    expect(onDraft).toHaveBeenLastCalledWith({ ...hole, excluded: true }, true)
    await userEvent.type(field('X (mm)'), 'x')
    expect(onDraft).toHaveBeenLastCalledWith({ ...hole, excluded: true }, false)
  })
})
