import { english } from '@rangefoundry/shotbook-texts'
import { si } from '@rangefoundry/units'
import { fireEvent, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { ConditionField, conditionText, type Display, NoteField, Stepper, TemperatureField } from '../src/index.ts'
import { metric, render } from './render.tsx'

const german: Display = { ...metric, language: 'de' }

/** Empties the temperature field, 7 °C at first, and puts `text` in by `how`. */
async function enter(text: string, display: Display, how: 'paste' | 'input') {
  const onChange = vi.fn<(kelvin: number | undefined) => void>()
  render(<TemperatureField value={si(280.15)} onChange={onChange} display={display} />)
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Temperature (°C)' })
  await userEvent.clear(field)
  // a phone's keyboard can put in a whole text without a paste
  if (how === 'input') fireEvent.change(field, { target: { value: text } })
  else await userEvent.paste(text)
  const kelvin = onChange.mock.lastCall?.[0]
  return { field, celsius: kelvin === undefined ? undefined : Number((kelvin - 273.15).toFixed(6)) }
}

for (const how of ['paste', 'input'] as const) {
  it.each([
    ['1.5', german, 1.5],
    ['1,5', german, 1.5],
    ['10.5', german, 10.5],
    // the mark of the language is its decimal mark
    ['1,234', german, 1.234],
    ['1.5', metric, 1.5],
    ['1,5', metric, 1.5],
    ['10.5', metric, 10.5],
  ] as const)(`reads %s with either decimal mark (${how})`, async (text, display, value) => {
    const { field, celsius } = await enter(text, display, how)
    expect([field.value, celsius]).toEqual([text, value])
    expect(field.getAttribute('aria-invalid')).not.toBe('true')
  })

  it.each([
    ['1,234', metric, 'Type 1234 or 1.234.'],
    ['1.234', german, 'Type 1234 or 1,234.'],
    ['25 m', german, 'Enter a number.'],
  ] as const)(`asks about %s and keeps the value from before (${how})`, async (text, display, why) => {
    const { celsius } = await enter(text, display, how)
    expect(screen.getByText(why)).toBeTruthy()
    expect(celsius).toBe(7)
  })
}

it('steps from what is typed, with the mark of the language, and stops at the ends', async () => {
  const onChange = vi.fn<(kelvin: number | undefined) => void>()
  render(<TemperatureField value={undefined} onChange={onChange} display={german} />)
  const field = screen.getByRole<HTMLInputElement>('textbox', { name: 'Temperature (°C)' })
  await userEvent.type(field, '58.5')
  await userEvent.click(screen.getByRole('button', { name: 'More: Temperature (°C)' }))
  expect(field.value).toBe('59,5')
  await userEvent.type(field, '{ArrowUp}{ArrowUp}')
  expect(field.value).toBe('60')
  await userEvent.type(field, '{ArrowDown}')
  expect(field.value).toBe('59')
})

const closeTo = (x: number): unknown => expect.closeTo(x, 9)
const less = () => userEvent.click(screen.getByRole('button', { name: /^Less/ }))
const more = () => userEvent.click(screen.getByRole('button', { name: /^More/ }))

it.each([
  ['0.2', 0.1, more, '0.3'],
  ['0.3', 0.1, less, '0.2'],
])('steps from %s by %s without the noise of binary numbers', async (value, step, tap, next) => {
  const onChange = vi.fn<(text: string) => void>()
  render(
    <Stepper
      label="Length"
      display={metric}
      value={value}
      onChange={onChange}
      step={step}
      min={0}
      max={100}
      startValue={1}
      digits={1}
    />,
  )
  await tap()
  expect(onChange).toHaveBeenLastCalledWith(next)
})

it.each([
  [1000, less, '60', [60]],
  [1000, more, '1000', []],
  [-100, more, '-60', [-60]],
  [-60.5, more, '-60', [-60]],
  [-100, less, '-100', []],
])('from a stored %s °C one tap goes to the limit on its way, or nowhere', async (stored, tap, text, saved) => {
  const onChange = vi.fn<(kelvin: number | undefined) => void>()
  render(<TemperatureField value={si(stored + 273.15)} onChange={onChange} display={metric} />)
  expect(onChange).not.toHaveBeenCalled()
  await tap()
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe(text)
  expect(onChange.mock.calls).toEqual(saved.map((c) => [closeTo(c + 273.15)]))
})

it.each(['1000', '-61'])('refuses %s °C as typed and keeps the value from before', async (text) => {
  const { celsius } = await enter(text, metric, 'paste')
  expect(screen.getByText('Enter a number from −60 to 60.')).toBeTruthy()
  expect(celsius).toBe(7)
})

it('starts a temperature at 15 °C with the first tap, in K outside', async () => {
  const onChange = vi.fn<(kelvin: number | undefined) => void>()
  render(<TemperatureField value={undefined} onChange={onChange} display={metric} />)
  await userEvent.click(screen.getByRole('button', { name: 'More: Temperature (°C)' }))
  expect(onChange.mock.lastCall?.[0]).toBeCloseTo(288.15, 9)
})

it('keeps the wind text of an older session as the note, and adds a choice to it', async () => {
  const onChange = vi.fn<(text: string) => void>()
  render(<ConditionField kind="wind" value="gusts at the berm" onChange={onChange} />)
  expect(screen.getByDisplayValue('gusts at the berm')).toBeTruthy()
  await userEvent.click(screen.getByRole('radio', { name: 'Strong' }))
  expect(onChange).toHaveBeenLastCalledWith('strong; gusts at the berm')
})

it('says the wind and the light in words, and a note of an older file as it was typed', () => {
  expect(conditionText('wind', 'strong from NE; gusts at the berm', english)).toBe('Strong, NE, gusts at the berm')
  expect(conditionText('light', 'overcast', english)).toBe('Overcast')
  expect(conditionText('wind', 'from the left', english)).toBe('from the left')
  expect(conditionText('light', undefined, english)).toBe('')
})

it('adds a short note with one tap, takes it out with another, and offers the own notes first', async () => {
  const onChange = vi.fn<(text: string) => void>()
  const earlier = ['Gusts at the berm', 'warm barrel']
  const field = (value: string) => <NoteField value={value} onChange={onChange} earlier={earlier} />
  const { rerender } = render(field('Calm day'))
  const names = screen.getAllByRole('checkbox').map((c) => c.parentElement?.textContent)
  expect(names).toEqual([...earlier, 'New scope', 'Barrel cleaned', 'Shot from a rest'])
  await userEvent.click(screen.getByRole('checkbox', { name: 'New scope' }))
  expect(onChange).toHaveBeenLastCalledWith('Calm day; New scope')
  rerender(field('Calm day; New scope'))
  await userEvent.click(screen.getByRole('checkbox', { name: 'New scope', checked: true }))
  expect(onChange).toHaveBeenLastCalledWith('Calm day')
})
