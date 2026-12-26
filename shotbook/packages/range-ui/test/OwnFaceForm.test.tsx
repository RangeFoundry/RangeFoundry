import { type OwnFace, ownFaceSchema } from '@rangefoundry/session-model'
import { si } from '@rangefoundry/units'
import { screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { type Display, OwnFaceForm } from '../src/index.ts'
import { metric, render, us } from './render.tsx'

const form = (display: Display = metric, face?: OwnFace) => {
  const onSave = vi.fn<(face: Omit<OwnFace, 'id' | 'retired'>) => void>()
  render(<OwnFaceForm display={display} face={face} onSave={onSave} />)
  return onSave
}
const field = (name: string) => screen.getByRole<HTMLInputElement>('textbox', { name })
const type = async (name: string, text: string) => {
  await userEvent.clear(field(name))
  await userEvent.type(field(name), text)
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

const club: OwnFace = {
  id: 'a',
  name: 'Club',
  rings: [
    { value: 9, diameter: si(0.0454) },
    { value: 10, diameter: si(0.0104), white: true },
  ],
  blackDiameter: si(0.0454),
}

it('fills in rings of equal steps, takes a correction of one, and saves the face in m', async () => {
  const onSave = form()
  await type('Name', ' Club ')
  await type('Diameter of the 10 (mm)', '50')
  await type('Diameter added by each ring (mm)', '40')
  // Enter fills in the rings
  await type('Lowest ring', '8{Enter}')
  expect(onSave).not.toHaveBeenCalled()
  expect(field('Diameter of ring 8 (mm)').value).toBe('130')
  await type('Diameter of ring 9 (mm)', '92.5')
  await type('Diameter of the black (mm)', '100')
  // ring 8 lies outside the black
  expect(screen.getAllByRole('checkbox').map((box) => box.getAttribute('aria-label'))).toEqual([
    'Ring 10 is white',
    'Ring 9 is white',
  ])
  await userEvent.click(screen.getByRole('checkbox', { name: 'Ring 10 is white' }))
  await type('Inner ten or inner ring, if any (mm)', '25')
  await press('Save target')
  expect(onSave).toHaveBeenCalledExactlyOnceWith({
    name: 'Club',
    rings: [
      { value: 8, diameter: 0.13 },
      { value: 9, diameter: 0.0925 },
      { value: 10, diameter: 0.05, white: true },
    ],
    innerTen: 0.025,
    blackDiameter: 0.1,
  })
})

it.each([
  ['Diameter of ring 9 (mm)', '10', 'Must be larger than ring 10'],
  ['Diameter of ring 9 (mm)', '0', 'Enter a number above 0.'],
  ['Diameter of ring 9 (mm)', '-5', 'Enter a number above 0.'],
  ['Diameter of ring 9 (mm)', 'x', 'Enter a number.'],
  ['Inner ten or inner ring, if any (mm)', '10.4', 'Must be smaller than ring 10'],
  ['Diameter of ring 9 (mm)', '10000.1', 'Enter a number up to 10000.'],
  ['Diameter of ring 10 (mm)', `0.${'0'.repeat(322)}5`, 'Enter a number above 0.'],
  ['Ring in row 1', '9'.repeat(400), 'Enter a number.'],
  // to type 400 signs takes 2 s on a desk computer, more on a shared runner
])('says what is wrong when %s is %s, and does not save it', { timeout: 30_000 }, async (name, text, error) => {
  const onSave = form(metric, club)
  await type(name, text)
  expect(screen.getByText(error)).toBeTruthy()
  await press('Save target')
  expect(onSave).not.toHaveBeenCalled()
})

it('asks for the other side of a sheet', async () => {
  const onSave = form(metric, club)
  await type('Sheet width, if known (mm)', '170')
  await press('Save target')
  expect(screen.getByText('Missing')).toBeTruthy()
  await type('Sheet height, if known (mm)', '180')
  await press('Save target')
  expect(onSave.mock.lastCall?.[0].paper).toEqual({ width: 0.17, height: 0.18 })
})

it('refuses a sheet smaller than the black, and says what one smaller than the rings means', async () => {
  const onSave = form(metric, { ...club, blackDiameter: si(0.02) })
  await type('Sheet width, if known (mm)', '17')
  await type('Sheet height, if known (mm)', '50')
  expect(screen.getByText('Must not be smaller than the black')).toBeTruthy()
  await press('Save target')
  expect(onSave).not.toHaveBeenCalled()
  await type('Sheet width, if known (mm)', '30')
  const hint = 'Smaller than ring 9: hits beside the sheet do not count.'
  expect(screen.getByText(hint)).toBeTruthy()
  await press('Save target')
  expect(onSave).toHaveBeenCalledOnce()
})

it('asks to check a black much larger than the rings', async () => {
  form(metric, club)
  const hint = 'More than twice as large as ring 9. Please check.'
  expect(screen.queryByText(hint)).toBeNull()
  await type('Diameter of the black (mm)', '454')
  expect(screen.getByText(hint)).toBeTruthy()
})

it.each<[string, Display, [name: string, text: string][]]>([
  [
    'the largest sizes',
    metric,
    [
      ['Diameter of ring 9 (mm)', '10000'],
      ['Diameter of the black (mm)', '10000'],
      ['Sheet width, if known (mm)', '10000'],
      ['Sheet height, if known (mm)', '10000'],
    ],
  ],
  [
    'the largest in inches',
    us,
    [
      ['Diameter of ring 9 (in)', '393'],
      ['Diameter of the black (in)', '393.7007'],
    ],
  ],
  [
    'tiny sizes a hair apart',
    metric,
    [
      ['Diameter of ring 10 (mm)', '0.0000001'],
      ['Diameter of ring 9 (mm)', '0.00000010000001'],
      ['Inner ten or inner ring, if any (mm)', '0.00000009999999'],
      ['Diameter of the black (mm)', '0.0000001'],
      ['Ring in row 2', '0.5'],
      ['Ring in row 1', '0.50000001'],
    ],
  ],
  [
    'a sheet as large as the black',
    metric,
    [
      ['Sheet width, if known (mm)', '45.4'],
      ['Sheet height, if known (mm)', '45.4'],
    ],
  ],
])('saves only what the file takes: %s', async (_, display, fields) => {
  const onSave = form(display, club)
  for (const [name, text] of fields) await type(name, text)
  await press('Save target')
  expect(onSave).toHaveBeenCalledOnce()
  // through the text of a file
  const saved = JSON.parse(JSON.stringify({ id: 'x', ...onSave.mock.lastCall?.[0] }))
  expect(ownFaceSchema.safeParse(saved).error).toBeUndefined()
})

it('refuses a ring outside of no lower value', async () => {
  const onSave = form(metric, club)
  await type('Ring in row 2', '10')
  expect(screen.getByText('Must be under 10')).toBeTruthy()
  await press('Save target')
  expect(onSave).not.toHaveBeenCalled()
})

it('marks what is missing only once the user saves', async () => {
  const onSave = form()
  expect(screen.queryByText('Missing')).toBeNull()
  await press('Save target')
  expect(screen.getAllByText('Missing')).toHaveLength(2)
  expect(screen.getByRole('alert').textContent).toBe('Add at least one ring.')
  await vi.waitFor(() => expect(document.activeElement).toBe(field('Name')))
  await press('Add a ring')
  await press('Add a ring')
  expect(screen.getAllByRole<HTMLInputElement>('textbox', { name: /^Ring in row \d$/ }).map((f) => f.value)).toEqual([
    '10',
    '9',
  ])
  await press('Remove ring 9')
  expect(screen.getAllByRole('textbox', { name: /^Ring in row \d$/ })).toHaveLength(1)
  expect(onSave).not.toHaveBeenCalled()
})

it('leaves the sizes nobody touched as they are, also in another unit', async () => {
  const onSave = form(us, club)
  expect(field('Diameter of ring 10 (in)').value).toBe('0.4094')
  await type('Name', 'Club 2')
  await press('Save target')
  const { id: _, ...sizes } = club
  expect(onSave).toHaveBeenCalledExactlyOnceWith({ ...sizes, name: 'Club 2' })
})
